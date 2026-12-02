import { Casa } from './CasaBase';
import type {
  ColumnStyle,
  DoorType,
  ExtraKey,
  HouseOverrides,
  HousePlotId,
  HousePlotMeta,
  TemplateBaseConfig,
  WindowTint,
} from '../types';

export const WALL_PALETTE: { hex: number; name: string }[] = [
  { hex: 0xf4ecd8, name: 'Crema' },
  { hex: 0xffd5de, name: 'Rosa' },
  { hex: 0xc5e4ff, name: 'Celeste' },
  { hex: 0xcff2cc, name: 'Menta' },
  { hex: 0xffe296, name: 'Sol' },
  { hex: 0xe6e0f8, name: 'Lavanda' },
];

export const ROOF_PALETTE: { hex: number; name: string }[] = [
  { hex: 0xe05742, name: 'Terracota' },
  { hex: 0x3b82f6, name: 'Azul' },
  { hex: 0x2e9e5b, name: 'Bosque' },
  { hex: 0x7c4dff, name: 'Violeta' },
  { hex: 0x394252, name: 'Pizarra' },
];

export const DOOR_META: Record<DoorType, { label: string; emoji: string; method: string }> = {
  normal: { label: 'Normal', emoji: '🚪', method: 'puertaNormal' },
  garaje: { label: 'Garaje', emoji: '🚗', method: 'puertaGaraje' },
  arco: { label: 'Arco', emoji: '🟣', method: 'puertaArco' },
  vidrio: { label: 'Vidrio', emoji: '🪟', method: 'puertaVidrio' },
};

export const COLUMN_META: Record<ColumnStyle, { label: string; emoji: string }> = {
  concreto: { label: 'Concreto', emoji: '🏛️' },
  madera: { label: 'Madera', emoji: '🪵' },
  piedra: { label: 'Piedra', emoji: '🪨' },
};

export const WINDOW_META: Record<WindowTint, { label: string; emoji: string }> = {
  celeste: { label: 'Celeste', emoji: '💠' },
  calido: { label: 'Cálido', emoji: '☀️' },
  espejo: { label: 'Espejo', emoji: '🪞' },
};

export const EXTRA_META: Record<ExtraKey, { label: string; emoji: string }> = {
  chimenea: { label: 'Chimenea', emoji: '🔥' },
  tragaluz: { label: 'Tragaluz', emoji: '✨' },
  solar: { label: 'Paneles solares', emoji: '☀️' },
  arbol: { label: 'Árboles', emoji: '🌲' },
  porche: { label: 'Porche y jardín', emoji: '🪴' },
};

export const DEFAULT_BASE_CONFIG: TemplateBaseConfig = {
  colorParedes: WALL_PALETTE[0].hex,
  colorTecho: ROOF_PALETTE[0].hex,
  estiloColumnas: 'concreto',
  tonoVentanas: 'celeste',
};

/**
 * 4 houses arranged around a panoramic U-shaped low-poly courtyard so all 4
 * subclasses are visible simultaneously from the entrance plaza and every
 * single house can be entered in first person.
 */
export const HOUSE_PLOTS: HousePlotMeta[] = [
  {
    id: 'casa1',
    shortLabel: 'Casa 1',
    name: 'Clásica',
    emoji: '🏡',
    className: 'CasaClasica',
    parentClassName: 'Casa',
    tagline: 'Hereda toda la plantilla tal cual',
    x: -7.5,
    z: -10.5,
    rotY: 0, // Faces +Z (south, toward viewer)
    defaultOverrides: () => ({
      colorParedes: null,
      colorTecho: null,
      puerta: null,
      extras: new Set<ExtraKey>(),
    }),
  },
  {
    id: 'casa2',
    shortLabel: 'Casa 2',
    name: 'Tragaluz',
    emoji: '🔥',
    className: 'CasaTragaluz',
    parentClassName: 'Casa',
    tagline: 'Sobrescribe el hook extra() con chimenea y tragaluz',
    x: 7.5,
    z: -10.5,
    rotY: 0, // Faces +Z (south, toward viewer)
    defaultOverrides: () => ({
      colorParedes: null,
      colorTecho: null,
      puerta: null,
      extras: new Set<ExtraKey>(['chimenea', 'tragaluz']),
    }),
  },
  {
    id: 'casa3',
    shortLabel: 'Casa 3',
    name: 'Garaje',
    emoji: '🚗',
    className: 'CasaGaraje',
    parentClassName: 'Casa',
    tagline: 'Sobrescribe puerta() con portón amplio de garaje',
    x: -13.5,
    z: 4.5,
    rotY: Math.PI / 2, // Faces +X (east, toward central plaza)
    defaultOverrides: () => ({
      colorParedes: null,
      colorTecho: 0x3b82f6,
      puerta: 'garaje',
      extras: new Set<ExtraKey>(),
    }),
  },
  {
    id: 'casa4',
    shortLabel: 'Casa 4',
    name: 'Eco Moderna',
    emoji: '🌿',
    className: 'CasaEcologica',
    parentClassName: 'Casa',
    tagline: 'Puerta de vidrio, techo bosque, paneles solares y jardín',
    x: 13.5,
    z: 4.5,
    rotY: -Math.PI / 2, // Faces -X (west, toward central plaza)
    defaultOverrides: () => ({
      colorParedes: 0xcff2cc,
      colorTecho: 0x2e9e5b,
      puerta: 'vidrio',
      extras: new Set<ExtraKey>(['solar', 'arbol', 'porche']),
    }),
  },
];

/* ===== Concrete Subclasses Demonstrating the Template Method Pattern ===== */

class CasaConfigurable extends Casa {
  protected readonly overrides: HouseOverrides;

  constructor(baseConfig: TemplateBaseConfig, overrides: HouseOverrides) {
    super(baseConfig);
    this.overrides = overrides;
    this.wallMat.color.setHex(this.colorParedes());
    this.roofMat.color.setHex(this.colorTecho());
  }

  override colorParedes(): number {
    return this.overrides?.colorParedes ?? super.colorParedes();
  }

  override colorTecho(): number {
    return this.overrides?.colorTecho ?? super.colorTecho();
  }

  override tipoPuerta(): DoorType {
    return this.overrides?.puerta ?? super.tipoPuerta();
  }

  override extrasActivos(): ExtraKey[] {
    return this.overrides ? Array.from(this.overrides.extras) : [];
  }
}

export class CasaClasica extends CasaConfigurable {}
export class CasaTragaluz extends CasaConfigurable {}
export class CasaGaraje extends CasaConfigurable {}
export class CasaEcologica extends CasaConfigurable {}

export function createHouseInstance(
  plotId: HousePlotId,
  baseConfig: TemplateBaseConfig,
  overrides: HouseOverrides
): Casa {
  switch (plotId) {
    case 'casa1':
      return new CasaClasica(baseConfig, overrides);
    case 'casa2':
      return new CasaTragaluz(baseConfig, overrides);
    case 'casa3':
      return new CasaGaraje(baseConfig, overrides);
    case 'casa4':
      return new CasaEcologica(baseConfig, overrides);
  }
}

export function hexString(c: number): string {
  return '#' + c.toString(16).padStart(6, '0');
}

export function generateSubclassCode(
  meta: HousePlotMeta,
  overrides: HouseOverrides
): string {
  const lines: string[] = [];

  if (overrides.colorParedes !== null) {
    lines.push(`  colorParedes() { return "${hexString(overrides.colorParedes)}"; }`);
  }
  if (overrides.colorTecho !== null) {
    lines.push(`  colorTecho() { return "${hexString(overrides.colorTecho)}"; }`);
  }
  if (overrides.puerta !== null) {
    lines.push(`  puerta() { return this.${DOOR_META[overrides.puerta].method}(); }`);
  }
  if (overrides.extras.size > 0) {
    const calls = Array.from(overrides.extras)
      .map((k) => `${k}()`)
      .join('; ');
    lines.push(`  extra() { ${calls}; }`);
  }

  const body = lines.length
    ? lines.join('\n')
    : '  // Sin cambios: hereda el 100% de la plantilla Casa';

  return `// ${meta.shortLabel} (${meta.name})\nclass ${meta.className} extends ${meta.parentClassName} {\n${body}\n}`;
}
