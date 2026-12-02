import * as THREE from 'three';

export type StepKey =
  | 'cimientos'
  | 'columnas'
  | 'paredTrasera'
  | 'paredIzquierda'
  | 'paredDerecha'
  | 'paredFrontal'
  | 'ventanas'
  | 'puerta'
  | 'techo'
  | 'extra';

export interface StepDefinition {
  key: StepKey;
  label: string;
  variable: boolean;
  isHook?: boolean;
  message: string;
}

export type DoorType = 'normal' | 'garaje' | 'arco' | 'vidrio';
export type ColumnStyle = 'concreto' | 'madera' | 'piedra';
export type WindowTint = 'celeste' | 'calido' | 'espejo';
export type ExtraKey = 'chimenea' | 'tragaluz' | 'solar' | 'arbol' | 'porche';
export type HousePlotId = 'casa1' | 'casa2' | 'casa3' | 'casa4';
export type CameraMode = 'fps' | 'orbit';

export interface TemplateBaseConfig {
  colorParedes: number;
  colorTecho: number;
  estiloColumnas: ColumnStyle;
  tonoVentanas: WindowTint;
}

export interface HouseOverrides {
  /** null means inherit from Casa base template */
  colorParedes: number | null;
  /** null means inherit from Casa base template */
  colorTecho: number | null;
  /** null means inherit puertaNormal() from Casa base template */
  puerta: DoorType | null;
  extras: Set<ExtraKey>;
}

export interface HousePlotMeta {
  id: HousePlotId;
  shortLabel: string;
  name: string;
  emoji: string;
  className: string;
  parentClassName: string;
  tagline: string;
  /** World plot center X */
  x: number;
  /** World plot center Z */
  z: number;
  /** Plot Y rotation in radians (exact multiples of PI/2) */
  rotY: number;
  defaultOverrides: () => HouseOverrides;
}

export interface ColliderBox {
  id: string;
  slotKey: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  active: boolean;
}

export interface WalkableSurface {
  slotKey: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

export interface DoorController {
  houseId?: HousePlotId;
  type: DoorType;
  position: THREE.Vector3;
  isOpen: boolean;
  openAmount: number;
  colliderId: string;
  update: (dt: number) => void;
  setOpen: (open: boolean) => void;
}

export interface BuiltPart {
  group: THREE.Group;
  colliders: ColliderBox[];
  surfaces?: WalkableSurface[];
  doorController?: DoorController;
  smokeGroup?: THREE.Group;
  wallMaterials?: THREE.MeshStandardMaterial[];
  roofMaterials?: THREE.MeshStandardMaterial[];
  animateFrom?: 'top' | 'rise';
}
