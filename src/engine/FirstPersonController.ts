import * as THREE from 'three';
import type { CameraMode, DoorController, HousePlotMeta } from '../types';
import { CollisionSystem } from './CollisionSystem';

const EYE_HEIGHT = 1.68;
const PLAYER_RADIUS = 0.36;
const WALK_SPEED = 6.2;
const TURN_SPEED = 2.05;
const JUMP_SPEED = 6.9;
const GRAVITY = -19.5;

export interface PlayerStatus {
  nearDoor: boolean;
  doorOpen: boolean;
  insidePlot: HousePlotMeta | null;
}

export class FirstPersonController {
  public mode: CameraMode = 'fps';
  // Spawns on the south plaza avenue with all 4 houses in panoramic view!
  public readonly position = new THREE.Vector3(0, 0, 18.2);
  private velocityY = 0;
  private isGrounded = true;
  private yaw = 0; // Looks straight north (-Z) across the 4-house courtyard
  private pitch = 0.04;
  private walkBobTime = 0;

  // Orbit camera framing the entire 4-house neighborhood
  private orbitTheta = 0.55;
  private orbitPhi = 1.02;
  private orbitRadius = 31;

  private readonly keys = new Set<string>();
  private isDragging = false;
  private lastX = 0;
  private lastY = 0;
  private autoOpenedDoors = new Set<string>();
  private manuallyToggledDoors = new Set<string>();

  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private readonly collisions: CollisionSystem;
  private readonly plots: HousePlotMeta[];
  private readonly getDoors: () => DoorController[];

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    collisions: CollisionSystem,
    plots: HousePlotMeta[],
    getDoors: () => DoorController[]
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.collisions = collisions;
    this.plots = plots;
    this.getDoors = getDoors;

    this.bindEvents();
    this.syncCamera(0);
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
    this.syncCamera(0);
  }

  public resetPosition(): void {
    this.position.set(0, 0, 18.2);
    this.velocityY = 0;
    this.isGrounded = true;
    this.yaw = 0;
    this.pitch = 0.04;
    this.syncCamera(0);
  }

  /** Smoothly positions the player right in front of a chosen house plot's front door */
  public visitPlot(plot: HousePlotMeta): void {
    this.mode = 'fps';
    // Local front point is (0, +8.2) in front of the house, facing back toward local (0, 0)
    const dist = 7.8;
    const fx = plot.x + dist * Math.sin(plot.rotY);
    const fz = plot.z + dist * Math.cos(plot.rotY);
    this.position.set(fx, 0, fz);
    this.velocityY = 0;
    this.isGrounded = true;
    // Face directly toward the plot center
    const dx = plot.x - fx;
    const dz = plot.z - fz;
    this.yaw = Math.atan2(-dx, -dz);
    this.pitch = 0.06;
    this.syncCamera(0);
  }

  public toggleNearestDoor(): void {
    const doors = this.getDoors();
    let best: DoorController | null = null;
    let bestDist = Infinity;
    for (const d of doors) {
      const dist = Math.hypot(this.position.x - d.position.x, this.position.z - d.position.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    if (!best || bestDist > 6.5) return;
    this.manuallyToggledDoors.add(best.colliderId);
    best.setOpen(!best.isOpen);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      this.keys.add(e.code);

      if (e.code === 'Space' && this.mode === 'fps' && this.isGrounded) {
        this.velocityY = JUMP_SPEED;
        this.isGrounded = false;
      }

      if (e.code === 'KeyE' && !e.repeat) {
        this.toggleNearestDoor();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.isDragging = false;
    });

    this.domElement.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.isDragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.domElement.setPointerCapture(e.pointerId);
    });

    this.domElement.addEventListener('pointerup', (e) => {
      this.isDragging = false;
      if (this.domElement.hasPointerCapture(e.pointerId)) {
        this.domElement.releasePointerCapture(e.pointerId);
      }
    });

    this.domElement.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;

      if (this.mode === 'fps') {
        this.yaw -= dx * 0.0055;
        this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch - dy * 0.0045));
      } else {
        this.orbitTheta -= dx * 0.007;
        this.orbitPhi = Math.max(0.28, Math.min(1.48, this.orbitPhi - dy * 0.006));
      }
    });

    this.domElement.addEventListener(
      'wheel',
      (e) => {
        if (this.mode === 'orbit') {
          e.preventDefault();
          this.orbitRadius = Math.max(12, Math.min(54, this.orbitRadius + e.deltaY * 0.018));
        }
      },
      { passive: false }
    );
  }

  public update(dt: number): PlayerStatus {
    let moving = false;

    if (this.mode === 'fps') {
      const shift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

      if (!shift) {
        if (this.keys.has('ArrowLeft')) this.yaw += TURN_SPEED * dt;
        if (this.keys.has('ArrowRight')) this.yaw -= TURN_SPEED * dt;
      }

      const forwardInput =
        (this.keys.has('ArrowUp') || this.keys.has('KeyW') ? 1 : 0) -
        (this.keys.has('ArrowDown') || this.keys.has('KeyS') ? 1 : 0);

      const strafeInput =
        (this.keys.has('KeyD') || (shift && this.keys.has('ArrowRight')) ? 1 : 0) -
        (this.keys.has('KeyA') || (shift && this.keys.has('ArrowLeft')) ? 1 : 0);

      if (forwardInput !== 0 || strafeInput !== 0) {
        const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const move = new THREE.Vector3()
          .addScaledVector(forward, forwardInput)
          .addScaledVector(right, strafeInput);
        if (move.lengthSq() > 0) {
          move.normalize().multiplyScalar(WALK_SPEED * dt);
          this.position.x += move.x;
          this.position.z += move.z;
          moving = true;
        }
      }

      const floorY = this.collisions.getFloorHeight(this.position.x, this.position.z, this.position.y);
      this.velocityY += GRAVITY * dt;
      this.position.y += this.velocityY * dt;

      if (this.position.y <= floorY) {
        this.position.y = floorY;
        this.velocityY = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }

      this.collisions.resolveHorizontal(this.position, PLAYER_RADIUS, EYE_HEIGHT);

      if (moving && this.isGrounded) {
        this.walkBobTime += dt * 9.5;
      }
    } else {
      if (this.keys.has('ArrowLeft')) this.orbitTheta -= 1.2 * dt;
      if (this.keys.has('ArrowRight')) this.orbitTheta += 1.2 * dt;
      if (this.keys.has('ArrowUp')) this.orbitRadius = Math.max(12, this.orbitRadius - 12 * dt);
      if (this.keys.has('ArrowDown')) this.orbitRadius = Math.min(54, this.orbitRadius + 12 * dt);
    }

    // Check proximity against ALL 4 houses' doors
    let nearDoor = false;
    let doorOpen = false;
    for (const door of this.getDoors()) {
      const dist = Math.hypot(
        this.position.x - door.position.x,
        this.position.z - door.position.z
      );
      const isNear = dist < 2.85;
      if (isNear) {
        nearDoor = true;
        if (!this.autoOpenedDoors.has(door.colliderId)) {
          this.autoOpenedDoors.add(door.colliderId);
          this.manuallyToggledDoors.delete(door.colliderId);
          door.setOpen(true);
        }
        doorOpen = door.isOpen;
      } else if (this.autoOpenedDoors.has(door.colliderId)) {
        this.autoOpenedDoors.delete(door.colliderId);
        if (!this.manuallyToggledDoors.has(door.colliderId)) {
          door.setOpen(false);
        }
      }
    }

    this.syncCamera(moving && this.isGrounded ? Math.sin(this.walkBobTime) * 0.045 : 0);

    // Detect if player is inside any of the 4 houses (transform player into plot local coords)
    let insidePlot: HousePlotMeta | null = null;
    for (const plot of this.plots) {
      const dx = this.position.x - plot.x;
      const dz = this.position.z - plot.z;
      const cos = Math.cos(-plot.rotY);
      const sin = Math.sin(-plot.rotY);
      const lx = dx * cos + dz * sin;
      const lz = -dx * sin + dz * cos;
      if (Math.abs(lx) < 3.55 && Math.abs(lz) < 2.55) {
        insidePlot = plot;
        break;
      }
    }

    return { nearDoor, doorOpen, insidePlot };
  }

  private syncCamera(bobOffset: number): void {
    if (this.mode === 'fps') {
      this.camera.position.set(
        this.position.x,
        this.position.y + EYE_HEIGHT + bobOffset,
        this.position.z
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.camera.rotation.z = 0;
    } else {
      const x = Math.sin(this.orbitTheta) * Math.sin(this.orbitPhi) * this.orbitRadius;
      const y = 3.2 + Math.cos(this.orbitPhi) * this.orbitRadius;
      const z = Math.cos(this.orbitTheta) * Math.sin(this.orbitPhi) * this.orbitRadius;
      this.camera.position.set(x, Math.max(2.0, y), z);
      this.camera.lookAt(0, 2.0, -2.0);
    }
  }
}
