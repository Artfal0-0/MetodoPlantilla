import * as THREE from 'three';
import type { ColliderBox, WalkableSurface } from '../types';

export class CollisionSystem {
  private colliders: ColliderBox[] = [];
  private surfaces: WalkableSurface[] = [];
  private worldHalfSize: number;

  constructor(worldHalfSize = 15.3) {
    this.worldHalfSize = worldHalfSize;
  }

  addColliders(boxes: ColliderBox[]): void {
    this.colliders.push(...boxes);
  }

  removeBySlot(slotKey: string): void {
    this.colliders = this.colliders.filter((c) => c.slotKey !== slotKey);
    this.surfaces = this.surfaces.filter((s) => s.slotKey !== slotKey);
  }

  addSurfaces(surfaces: WalkableSurface[]): void {
    this.surfaces.push(...surfaces);
  }

  setColliderActive(colliderId: string, active: boolean): void {
    for (const c of this.colliders) {
      if (c.id === colliderId) {
        c.active = active;
      }
    }
  }

  /**
   * Computes highest walkable floor height under player's feet at (x, z),
   * allowing smooth step-up onto the foundation slab and stairs.
   */
  getFloorHeight(x: number, z: number, currentFeetY: number, maxStepUp = 0.45): number {
    let highest = 0;
    for (const s of this.surfaces) {
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        if (s.topY <= currentFeetY + maxStepUp && s.topY > highest) {
          highest = s.topY;
        }
      }
    }
    return highest;
  }

  /**
   * Resolves horizontal player cylinder against active AABB colliders + perimeter fence bounds.
   * Slides cleanly along walls and corners.
   */
  resolveHorizontal(
    pos: THREE.Vector3,
    radius: number,
    playerHeight: number
  ): void {
    const feetY = pos.y;
    const headY = pos.y + playerHeight;
    const stepAllowance = 0.36;

    // Resolve against active AABB colliders (two passes handle inner corners cleanly)
    for (let pass = 0; pass < 2; pass++) {
      for (const box of this.colliders) {
        if (!box.active) continue;
        // Ignore colliders completely above head or below step-up threshold
        if (box.minY >= headY - 0.05 || box.maxY <= feetY + stepAllowance) {
          continue;
        }

        const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Player center is inside the AABB: push out along shallowest axis
            const penLeft = Math.abs(pos.x - box.minX);
            const penRight = Math.abs(box.maxX - pos.x);
            const penBack = Math.abs(pos.z - box.minZ);
            const penFront = Math.abs(box.maxZ - pos.z);
            const minPen = Math.min(penLeft, penRight, penBack, penFront);
            if (minPen === penLeft) pos.x = box.minX - radius;
            else if (minPen === penRight) pos.x = box.maxX + radius;
            else if (minPen === penBack) pos.z = box.minZ - radius;
            else pos.z = box.maxZ + radius;
          }
        }
      }
    }

    // Hard safety clamp inside the square perimeter fence
    const limit = this.worldHalfSize - radius;
    pos.x = Math.max(-limit, Math.min(limit, pos.x));
    pos.z = Math.max(-limit, Math.min(limit, pos.z));
  }
}
