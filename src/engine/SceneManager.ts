import * as THREE from 'three';
import { CollisionSystem } from './CollisionSystem';
import type { HousePlotMeta } from '../types';

export const WORLD_SIZE = 48; // 48m x 48m square low-poly neighborhood plot
export const FENCE_HALF = 22.8; // Perimeter fence right along the edges of the square ground

interface CloudData {
  group: THREE.Group;
  speed: number;
  baseY: number;
  phase: number;
}

export class SceneManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly worldRoot: THREE.Group;
  private clouds: CloudData[] = [];
  private selectionRings = new Map<string, THREE.Mesh>();

  constructor(container: HTMLElement, collisions: CollisionSystem, plots: HousePlotMeta[]) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87cefa);
    this.scene.fog = new THREE.Fog(0xbce6ff, 58, 150);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 280);
    this.worldRoot = new THREE.Group();
    this.scene.add(this.worldRoot);

    this.buildSky();
    this.buildLights();
    this.buildLowPolyGround(plots);
    this.buildPerimeterFence(collisions);
    this.buildClouds();
    this.buildCornerDetails();

    window.addEventListener('resize', this.handleResize);
  }

  public createHousePlotRoot(plot: HousePlotMeta): THREE.Group {
    const root = new THREE.Group();
    root.position.set(plot.x, 0, plot.z);
    root.rotation.y = plot.rotY;
    this.worldRoot.add(root);
    return root;
  }

  public setSelectedPlotHighlight(selectedId: string): void {
    this.selectionRings.forEach((ring, id) => {
      const active = id === selectedId;
      ring.visible = active;
    });
  }

  private buildSky(): void {
    const skyGeo = new THREE.SphereGeometry(180, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3ba4f0) },
        midColor: { value: new THREE.Color(0x8fd6ff) },
        bottomColor: { value: new THREE.Color(0xdcf3ff) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.25, h));
          col = mix(col, topColor, smoothstep(0.25, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    const sunDisc = new THREE.Mesh(
      new THREE.IcosahedronGeometry(5.0, 1),
      new THREE.MeshBasicMaterial({ color: 0xfff5b8 })
    );
    sunDisc.position.set(52, 68, 42);
    this.scene.add(sunDisc);
  }

  private buildLights(): void {
    this.scene.add(new THREE.HemisphereLight(0xcbeeff, 0x6ba059, 0.88));

    const sun = new THREE.DirectionalLight(0xfff6e0, 1.32);
    sun.position.set(22, 34, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 95;
    sun.shadow.bias = -0.00045;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x9ed4ff, 0.36);
    fill.position.set(-20, 14, -18);
    this.scene.add(fill);
  }

  private buildLowPolyGround(plots: HousePlotMeta[]): void {
    const groundGroup = new THREE.Group();

    const segments = 22;
    const planeGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
    planeGeo.rotateX(-Math.PI / 2);

    const nonIndexed = planeGeo.toNonIndexed();
    const pos = nonIndexed.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const palette = [
      new THREE.Color(0x7ac75c),
      new THREE.Color(0x6ebd51),
      new THREE.Color(0x83cf65),
    ];

    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const hash = Math.abs(Math.floor(cx * 0.6) * 31 + Math.floor(cz * 0.6) * 17) % palette.length;
      const col = palette[hash];
      for (let v = 0; v < 3; v++) {
        colors[(i + v) * 3] = col.r;
        colors[(i + v) * 3 + 1] = col.g;
        colors[(i + v) * 3 + 2] = col.b;
      }
    }
    nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    nonIndexed.computeVertexNormals();

    const grassMesh = new THREE.Mesh(
      nonIndexed,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        flatShading: true,
      })
    );
    grassMesh.receiveShadow = true;
    groundGroup.add(grassMesh);

    // Earth plinth underneath the square low-poly base
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_SIZE + 0.5, 2.6, WORLD_SIZE + 0.5),
      new THREE.MeshStandardMaterial({ color: 0x8b6747, roughness: 0.95, flatShading: true })
    );
    plinth.position.y = -1.32;
    plinth.receiveShadow = true;
    groundGroup.add(plinth);

    // Central low-poly plaza and walkways connecting all 4 houses
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0xd7d1c3,
      roughness: 0.86,
      flatShading: true,
    });
    const plazaBorderMat = new THREE.MeshStandardMaterial({
      color: 0xbac4b2,
      roughness: 0.88,
      flatShading: true,
    });

    // Central octagonal/square stone courtyard
    const centerPlaza = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.04, 7.6), pathMat);
    centerPlaza.position.set(0, 0.02, 2.5);
    centerPlaza.receiveShadow = true;
    groundGroup.add(centerPlaza);

    // Main north-south avenue from spawn (z=18) into the central plaza & splitting to Casa 1 & 2
    const southWalk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.045, 13.0), pathMat);
    southWalk.position.set(0, 0.022, 12.2);
    southWalk.receiveShadow = true;
    groundGroup.add(southWalk);

    // East-west street connecting Casa 3 (left) & Casa 4 (right) through the central plaza
    const crossWalk = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.045, 2.8), pathMat);
    crossWalk.position.set(0, 0.022, 4.5);
    crossWalk.receiveShadow = true;
    groundGroup.add(crossWalk);

    // Upper crossbar connecting front doors of Casa 1 & Casa 2
    const northWalk = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.045, 2.4), pathMat);
    northWalk.position.set(0, 0.022, -4.6);
    northWalk.receiveShadow = true;
    groundGroup.add(northWalk);

    // Connector from central plaza north to the northWalk
    const midConnector = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.045, 6.2), pathMat);
    midConnector.position.set(0, 0.022, -1.2);
    midConnector.receiveShadow = true;
    groundGroup.add(midConnector);

    // Individual plot pads + glowing selection border around whichever house is selected in Individual menu
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffa73b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });

    for (const p of plots) {
      const plotGroup = new THREE.Group();
      plotGroup.position.set(p.x, 0, p.z);
      plotGroup.rotation.y = p.rotY;

      const pad = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.04, 8.2), plazaBorderMat);
      pad.position.set(0, 0.02, 0.1);
      pad.receiveShadow = true;
      plotGroup.add(pad);

      // Small entrance stepping strip to join the avenue
      const entryPad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.045, 2.2), pathMat);
      entryPad.position.set(0, 0.023, 4.9);
      entryPad.receiveShadow = true;
      plotGroup.add(entryPad);

      // Rectangular frame highlight for currently selected individual house
      const frameShape = new THREE.Shape();
      frameShape.moveTo(-5.25, -4.25);
      frameShape.lineTo(5.25, -4.25);
      frameShape.lineTo(5.25, 4.45);
      frameShape.lineTo(-5.25, 4.45);
      frameShape.closePath();

      const hole = new THREE.Path();
      hole.moveTo(-4.9, -3.9);
      hole.lineTo(4.9, -3.9);
      hole.lineTo(4.9, 4.1);
      hole.lineTo(-4.9, 4.1);
      hole.closePath();
      frameShape.holes.push(hole);

      const ringGeo = new THREE.ShapeGeometry(frameShape);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.06;
      ring.visible = false;
      plotGroup.add(ring);
      this.selectionRings.set(p.id, ring);

      groundGroup.add(plotGroup);
    }

    this.scene.add(groundGroup);
  }

  private buildPerimeterFence(collisions: CollisionSystem): void {
    const fenceGroup = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x9c6b43, roughness: 0.85, flatShading: true });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xb88454, roughness: 0.82, flatShading: true });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.78, flatShading: true });

    const half = FENCE_HALF;
    const postHeight = 1.4;
    const postGeo = new THREE.BoxGeometry(0.26, postHeight, 0.26);
    const capGeo = new THREE.ConeGeometry(0.2, 0.18, 4);
    capGeo.rotateY(Math.PI / 4);

    const addPost = (x: number, z: number) => {
      const p = new THREE.Mesh(postGeo, postMat);
      p.position.set(x, postHeight / 2, z);
      p.castShadow = true;
      p.receiveShadow = true;
      fenceGroup.add(p);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(x, postHeight + 0.09, z);
      cap.castShadow = true;
      fenceGroup.add(cap);
    };

    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = -half + (i / steps) * (half * 2);
      addPost(t, -half);
      addPost(t, half);
      if (i > 0 && i < steps) {
        addPost(-half, t);
        addPost(half, t);
      }
    }

    const span = half * 2;
    for (const ry of [0.48, 1.02]) {
      const railXGeo = new THREE.BoxGeometry(span, 0.13, 0.1);
      for (const z of [-half, half]) {
        const r = new THREE.Mesh(railXGeo, railMat);
        r.position.set(0, ry, z);
        r.castShadow = true;
        r.receiveShadow = true;
        fenceGroup.add(r);
      }
      const railZGeo = new THREE.BoxGeometry(0.1, 0.13, span);
      for (const x of [-half, half]) {
        const r = new THREE.Mesh(railZGeo, railMat);
        r.position.set(x, ry, 0);
        r.castShadow = true;
        r.receiveShadow = true;
        fenceGroup.add(r);
      }
    }

    this.scene.add(fenceGroup);

    const fenceHeight = 6.5;
    const thickness = 0.6;
    collisions.addColliders([
      {
        id: 'fence-north',
        slotKey: '__world__',
        minX: -half - thickness,
        maxX: half + thickness,
        minY: 0,
        maxY: fenceHeight,
        minZ: -half - thickness,
        maxZ: -half + 0.18,
        active: true,
      },
      {
        id: 'fence-south',
        slotKey: '__world__',
        minX: -half - thickness,
        maxX: half + thickness,
        minY: 0,
        maxY: fenceHeight,
        minZ: half - 0.18,
        maxZ: half + thickness,
        active: true,
      },
      {
        id: 'fence-west',
        slotKey: '__world__',
        minX: -half - thickness,
        maxX: -half + 0.18,
        minY: 0,
        maxY: fenceHeight,
        minZ: -half - thickness,
        maxZ: half + thickness,
        active: true,
      },
      {
        id: 'fence-east',
        slotKey: '__world__',
        minX: half - 0.18,
        maxX: half + thickness,
        minY: 0,
        maxY: fenceHeight,
        minZ: -half - thickness,
        maxZ: half + thickness,
        active: true,
      },
    ]);
  }

  private buildClouds(): void {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      flatShading: true,
    });

    const presets = [
      { x: -30, y: 23, z: -26, scale: 1.35, speed: 0.45 },
      { x: 22, y: 26, z: -30, scale: 1.5, speed: 0.35 },
      { x: -34, y: 21, z: 14, scale: 1.15, speed: 0.52 },
      { x: 32, y: 24, z: 18, scale: 1.25, speed: 0.4 },
      { x: 0, y: 28, z: -38, scale: 1.65, speed: 0.3 },
    ];

    presets.forEach((p, idx) => {
      const g = new THREE.Group();
      const puffs = [
        [0, 0, 0, 2.3],
        [-1.9, -0.3, 0.2, 1.55],
        [2.0, -0.25, -0.1, 1.7],
        [0.6, 0.65, 0.3, 1.45],
      ];
      for (const [px, py, pz, r] of puffs) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(1.2, 0.72, 0.95);
        g.add(m);
      }
      g.position.set(p.x, p.y, p.z);
      g.scale.setScalar(p.scale);
      this.scene.add(g);
      this.clouds.push({ group: g, speed: p.speed, baseY: p.y, phase: idx * 1.3 });
    });
  }

  private buildCornerDetails(): void {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.9, flatShading: true });
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x4ca64c, roughness: 0.88, flatShading: true });

    const corners: [number, number][] = [
      [-20.2, -20.2],
      [20.2, -20.0],
      [-20.4, 20.2],
      [20.3, 20.1],
    ];

    corners.forEach(([x, z], i) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + (i % 2) * 0.2, 0), rockMat);
      rock.position.set(x, 0.34, z);
      rock.rotation.set(i * 0.6, i * 1.1, 0.2);
      rock.scale.set(1.25, 0.65, 1.0);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);

      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), bushMat);
      bush.position.set(x + (x < 0 ? 1.3 : -1.3), 0.55, z + (z < 0 ? 0.8 : -0.8));
      bush.scale.set(1.1, 0.82, 1.0);
      bush.castShadow = true;
      bush.receiveShadow = true;
      this.scene.add(bush);
    });
  }

  update(dt: number, elapsed: number): void {
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 66) c.group.position.x = -66;
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.35 + c.phase) * 0.28;
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };
}
