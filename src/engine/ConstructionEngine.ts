import * as THREE from 'three';
import type {
  BuiltPart,
  ColliderBox,
  DoorController,
  HousePlotMeta,
  StepKey,
  WalkableSurface,
} from '../types';
import { CollisionSystem } from './CollisionSystem';

interface ActiveAnim {
  group: THREE.Group;
  t: number;
  dur: number;
  type: 'in-top' | 'in-rise' | 'out';
  variable: boolean;
}

interface ConfettiSystem {
  mesh: THREE.InstancedMesh;
  positions: THREE.Vector3[];
  velocities: THREE.Vector3[];
  rotations: THREE.Euler[];
  t: number;
}

function easeOutBounce(t: number): number {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) {
    t -= 1.5 / d;
    return n * t * t + 0.75;
  }
  if (t < 2.5 / d) {
    t -= 2.25 / d;
    return n * t * t + 0.9375;
  }
  t -= 2.625 / d;
  return n * t * t + 0.984375;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Exact 2D local-to-world point transformation matching Three.js rotation around +Y.
 */
function localToWorldXZ(
  lx: number,
  lz: number,
  plot: HousePlotMeta
): [number, number] {
  const cos = Math.cos(plot.rotY);
  const sin = Math.sin(plot.rotY);
  return [
    plot.x + lx * cos + lz * sin,
    plot.z - lx * sin + lz * cos,
  ];
}

function transformAABB(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  plot: HousePlotMeta
): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const corners = [
    localToWorldXZ(minX, minZ, plot),
    localToWorldXZ(minX, maxZ, plot),
    localToWorldXZ(maxX, minZ, plot),
    localToWorldXZ(maxX, maxZ, plot),
  ];
  let wMinX = Infinity;
  let wMaxX = -Infinity;
  let wMinZ = Infinity;
  let wMaxZ = -Infinity;
  for (const [wx, wz] of corners) {
    if (wx < wMinX) wMinX = wx;
    if (wx > wMaxX) wMaxX = wx;
    if (wz < wMinZ) wMinZ = wz;
    if (wz > wMaxZ) wMaxZ = wz;
  }
  return { minX: wMinX, maxX: wMaxX, minZ: wMinZ, maxZ: wMaxZ };
}

export class ConstructionEngine {
  private readonly root: THREE.Group;
  private readonly collisions: CollisionSystem;
  private readonly plot: HousePlotMeta;
  private readonly slots = new Map<string, BuiltPart>();
  private readonly anims: ActiveAnim[] = [];
  private readonly flashMats = new Set<THREE.MeshStandardMaterial>();
  private readonly smokeGroups = new Set<THREE.Group>();
  private confetti: ConfettiSystem | null = null;
  public activeDoor: DoorController | null = null;
  private dummy = new THREE.Object3D();

  constructor(root: THREE.Group, collisions: CollisionSystem, plot: HousePlotMeta) {
    this.root = root;
    this.collisions = collisions;
    this.plot = plot;
  }

  private scopedSlot(key: string): string {
    return `${this.plot.id}:${key}`;
  }

  public hasSlot(key: string): boolean {
    return this.slots.has(key);
  }

  public place(
    key: string,
    part: BuiltPart | null,
    options: { delay?: number; variable?: boolean; instant?: boolean } = {}
  ): void {
    this.removeSlot(key);
    if (!part) return;

    const { delay = 0, variable = false, instant = false } = options;
    const slotTag = this.scopedSlot(key);

    this.root.add(part.group);
    this.slots.set(key, part);

    if (part.colliders.length) {
      const worldBoxes: ColliderBox[] = part.colliders.map((c) => {
        const bounds = transformAABB(c.minX, c.maxX, c.minZ, c.maxZ, this.plot);
        return {
          ...c,
          id: `${this.plot.id}:${c.id}`,
          slotKey: slotTag,
          minX: bounds.minX,
          maxX: bounds.maxX,
          minZ: bounds.minZ,
          maxZ: bounds.maxZ,
        };
      });
      this.collisions.addColliders(worldBoxes);
    }

    if (part.surfaces?.length) {
      const worldSurfaces: WalkableSurface[] = part.surfaces.map((s) => {
        const bounds = transformAABB(s.minX, s.maxX, s.minZ, s.maxZ, this.plot);
        return {
          slotKey: slotTag,
          minX: bounds.minX,
          maxX: bounds.maxX,
          minZ: bounds.minZ,
          maxZ: bounds.maxZ,
          topY: s.topY,
        };
      });
      this.collisions.addSurfaces(worldSurfaces);
    }

    if (part.doorController) {
      const [wx, wz] = localToWorldXZ(
        part.doorController.position.x,
        part.doorController.position.z,
        this.plot
      );
      part.doorController.houseId = this.plot.id;
      part.doorController.position.set(wx, part.doorController.position.y, wz);
      part.doorController.colliderId = `${this.plot.id}:${part.doorController.colliderId}`;
      this.activeDoor = part.doorController;
    }

    if (part.smokeGroup) {
      this.smokeGroups.add(part.smokeGroup);
    }

    if (instant) {
      part.group.position.y = 0;
      part.group.scale.y = 1;
      this.flashPart(part.group, variable);
      return;
    }

    if (part.animateFrom === 'rise') {
      part.group.scale.y = 0.01;
      this.anims.push({
        group: part.group,
        t: -delay,
        dur: 0.85,
        type: 'in-rise',
        variable,
      });
    } else {
      part.group.position.y = 16;
      this.anims.push({
        group: part.group,
        t: -delay,
        dur: 0.9,
        type: 'in-top',
        variable,
      });
    }
  }

  public removeSlot(key: string, instant = false): void {
    const part = this.slots.get(key);
    if (!part) return;
    this.slots.delete(key);
    this.collisions.removeBySlot(this.scopedSlot(key));

    if (part.doorController && this.activeDoor === part.doorController) {
      this.activeDoor = null;
    }
    if (part.smokeGroup) {
      this.smokeGroups.delete(part.smokeGroup);
    }

    for (let i = this.anims.length - 1; i >= 0; i--) {
      if (this.anims[i].group === part.group) {
        this.anims.splice(i, 1);
      }
    }

    if (instant) {
      this.root.remove(part.group);
    } else {
      this.anims.push({
        group: part.group,
        t: 0,
        dur: 0.42,
        type: 'out',
        variable: false,
      });
    }
  }

  public clearAll(instant = false): void {
    for (const key of Array.from(this.slots.keys())) {
      this.removeSlot(key, instant);
    }
  }

  public recolorWalls(hex: number, isOverride: boolean): void {
    const wallKeys: StepKey[] = ['paredTrasera', 'paredIzquierda', 'paredDerecha', 'paredFrontal'];
    for (const key of wallKeys) {
      const part = this.slots.get(key);
      if (part?.wallMaterials) {
        for (const mat of part.wallMaterials) {
          mat.color.setHex(hex);
          this.glowMaterial(mat, isOverride);
        }
      }
    }
  }

  public recolorRoof(hex: number, isOverride: boolean): void {
    const part = this.slots.get('techo');
    if (part?.roofMaterials) {
      for (const mat of part.roofMaterials) {
        mat.color.setHex(hex);
        this.glowMaterial(mat, isOverride);
      }
    }
  }

  private glowMaterial(mat: THREE.MeshStandardMaterial, variable: boolean): void {
    if (mat.userData.keep) return;
    mat.emissive.setHex(variable ? 0xff8a1f : 0x1fd1ff);
    mat.emissiveIntensity = 0.65;
    this.flashMats.add(mat);
  }

  private flashPart(group: THREE.Group, variable: boolean): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        this.glowMaterial(obj.material, variable);
      }
    });
  }

  public celebrate(): void {
    if (this.confetti) {
      this.root.remove(this.confetti.mesh);
      this.confetti.mesh.geometry.dispose();
      this.confetti = null;
    }

    const count = 45;
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.04);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.4, flatShading: true });
    const mesh = new THREE.InstancedMesh(geo, mat, count);

    const positions: THREE.Vector3[] = [];
    const velocities: THREE.Vector3[] = [];
    const rotations: THREE.Euler[] = [];
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      positions.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 3,
          5.4 + Math.random() * 1.2,
          (Math.random() - 0.5) * 2
        )
      );
      velocities.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 8,
          4 + Math.random() * 6,
          (Math.random() - 0.5) * 8
        )
      );
      rotations.push(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      color.setHSL(Math.random(), 0.92, 0.58);
      mesh.setColorAt(i, color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.root.add(mesh);

    this.confetti = { mesh, positions, velocities, rotations, t: 0 };
  }

  public update(dt: number, elapsed: number): void {
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      a.t += dt;
      if (a.t < 0) continue;

      const p = Math.min(a.t / a.dur, 1);
      if (a.type === 'in-top') {
        a.group.position.y = p < 1 ? (1 - easeOutBounce(p)) * 13 : 0;
        if (p >= 1) {
          this.anims.splice(i, 1);
          this.flashPart(a.group, a.variable);
        }
      } else if (a.type === 'in-rise') {
        a.group.scale.y = p < 1 ? Math.max(0.01, easeOutBack(p)) : 1;
        if (p >= 1) {
          this.anims.splice(i, 1);
          this.flashPart(a.group, a.variable);
        }
      } else {
        a.group.position.y = p * p * 12;
        a.group.rotation.y = p * 1.4;
        if (p >= 1) {
          this.root.remove(a.group);
          this.anims.splice(i, 1);
        }
      }
    }

    this.flashMats.forEach((m) => {
      m.emissiveIntensity -= dt * 1.4;
      if (m.emissiveIntensity <= 0) {
        m.emissiveIntensity = 0;
        this.flashMats.delete(m);
      }
    });

    if (this.activeDoor) {
      this.activeDoor.update(dt);
      this.collisions.setColliderActive(
        this.activeDoor.colliderId,
        this.activeDoor.openAmount < 0.38
      );
    }

    this.smokeGroups.forEach((sg) => {
      const puffs = sg.userData.puffs as THREE.Mesh[] | undefined;
      const origin = sg.userData.origin as THREE.Vector3 | undefined;
      if (!puffs || !origin) return;
      puffs.forEach((puff, idx) => {
        const u = (elapsed * 0.34 + idx / puffs.length) % 1;
        puff.position.set(
          origin.x + Math.sin(u * 6 + idx) * 0.25,
          origin.y + u * 2.8,
          origin.z + Math.cos(u * 5 + idx) * 0.15
        );
        puff.rotation.x = elapsed * 0.5 + idx;
        puff.rotation.y = elapsed * 0.7 + idx;
        puff.scale.setScalar(0.55 + u * 1.65);
        const mat = puff.material as THREE.MeshStandardMaterial;
        mat.opacity = (1 - u) * 0.65;
      });
    });

    if (this.confetti) {
      this.confetti.t += dt;
      const { mesh, positions, velocities, rotations, t } = this.confetti;
      const scale = Math.max(0, 1 - Math.max(0, t - 2.2) / 1.4);
      for (let i = 0; i < positions.length; i++) {
        velocities[i].y -= 12 * dt;
        positions[i].addScaledVector(velocities[i], dt);
        if (positions[i].y < 0.08) {
          positions[i].y = 0.08;
          velocities[i].multiplyScalar(0.5);
        }
        rotations[i].x += dt * 4;
        rotations[i].y += dt * 3;
        this.dummy.position.copy(positions[i]);
        this.dummy.rotation.copy(rotations[i]);
        this.dummy.scale.setScalar(scale);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (t > 3.6) {
        this.root.remove(mesh);
        mesh.geometry.dispose();
        this.confetti = null;
      }
    }
  }
}
