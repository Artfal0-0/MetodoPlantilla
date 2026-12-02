import * as THREE from 'three';
import type {
  BuiltPart,
  ColliderBox,
  ColumnStyle,
  DoorController,
  DoorType,
  ExtraKey,
  StepDefinition,
  StepKey,
  TemplateBaseConfig,
  WindowTint,
} from '../types';

export const Y0 = 0.32;
export const WH = 3.18;
export const TOP = Y0 + WH; // 3.50
export const RH = 2.05;
export const HALF_W = 3.7; // outer wall center X = ±3.7
export const HALF_D = 2.7; // outer wall center Z = ±2.7
export const WALL_T = 0.24;
export const ROOF_ANGLE = Math.atan(RH / HALF_W);

export const TEMPLATE_STEPS: StepDefinition[] = [
  {
    key: 'cimientos',
    label: 'cimientos()',
    variable: false,
    message:
      '1. Cimientos (fijo): la base de hormigón y el piso de madera interior son idénticos en TODAS las casas.',
  },
  {
    key: 'columnas',
    label: 'columnas()',
    variable: false,
    message:
      '2. Columnas (fijo): se levanta la estructura portante y las vigas superiores. Es el esqueleto común de la plantilla.',
  },
  {
    key: 'paredTrasera',
    label: 'paredTrasera()',
    variable: false,
    message:
      '3. Pared trasera (fijo): la plantilla levanta los muros alrededor de las columnas sin repetir código.',
  },
  {
    key: 'paredIzquierda',
    label: 'paredIzquierda()',
    variable: false,
    message:
      '4. Pared izquierda (fijo): incluye vanos reales de ventana. Paso compartido por todas las subclases.',
  },
  {
    key: 'paredDerecha',
    label: 'paredDerecha()',
    variable: false,
    message:
      '5. Pared derecha (fijo): cierra el lateral derecho manteniendo la misma geometría base.',
  },
  {
    key: 'paredFrontal',
    label: 'paredFrontal()',
    variable: false,
    message:
      '6. Pared frontal (fijo): deja el acceso abierto para entrar a la casa en primera persona.',
  },
  {
    key: 'ventanas',
    label: 'ventanas()',
    variable: false,
    message:
      '7. Ventanas (fijo): coloca marcos low-poly y vidrios translúcidos en todos los vanos.',
  },
  {
    key: 'puerta',
    label: 'puerta()',
    variable: true,
    message:
      '⚡ 8. Puerta (paso variable): cada diseño sobrescribe qué puerta instalar. ¡Acércate o pulsa E para entrar!',
  },
  {
    key: 'techo',
    label: 'techo()',
    variable: false,
    message:
      '9. Techo (fijo): cubre la estructura con vigas interiores visibles si miras hacia arriba desde adentro.',
  },
  {
    key: 'extra',
    label: 'extra()',
    variable: true,
    isHook: true,
    message:
      '⚡ 10. Hook extra(): gancho opcional que cada subclase decide si implementa o deja vacío.',
  },
];

const WINDOW_TINTS: Record<WindowTint, { color: number; emissive: number; opacity: number }> = {
  celeste: { color: 0x9be7ff, emissive: 0x4cc9f0, opacity: 0.42 },
  calido: { color: 0xffe49e, emissive: 0xffb84d, opacity: 0.48 },
  espejo: { color: 0xd0e4f7, emissive: 0x7cb9e8, opacity: 0.56 },
};

function flatMat(
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
    ...extra,
  });
}

function lpBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

/**
 * Abstract Template Method Base Class (`Casa`).
 * Defines the fixed sequential skeleton (`TEMPLATE_STEPS`) and provides
 * default implementations + overridable hooks for subclasses.
 */
export abstract class Casa {
  protected readonly baseConfig: TemplateBaseConfig;
  protected readonly wallMat: THREE.MeshStandardMaterial;
  protected readonly roofMat: THREE.MeshStandardMaterial;

  constructor(baseConfig: TemplateBaseConfig) {
    this.baseConfig = baseConfig;
    // Initialize with base config directly (avoid calling overridable methods inside base constructor)
    this.wallMat = flatMat(baseConfig.colorParedes, { roughness: 0.84 });
    this.roofMat = flatMat(baseConfig.colorTecho, { roughness: 0.68 });
  }

  /* ===== Hooks (overridable by subclasses) ===== */

  colorParedes(): number {
    return this.baseConfig.colorParedes;
  }

  colorTecho(): number {
    return this.baseConfig.colorTecho;
  }

  tipoPuerta(): DoorType {
    return 'normal';
  }

  extrasActivos(): ExtraKey[] {
    return [];
  }

  estiloColumnas(): ColumnStyle {
    return this.baseConfig.estiloColumnas;
  }

  tonoVentanas(): WindowTint {
    return this.baseConfig.tonoVentanas;
  }

  /** Template Method dispatcher: always executes steps in the exact order defined by Casa */
  public construirPaso(key: StepKey): BuiltPart | null {
    switch (key) {
      case 'cimientos':
        return this.cimientos();
      case 'columnas':
        return this.columnas();
      case 'paredTrasera':
        return this.paredTrasera();
      case 'paredIzquierda':
        return this.paredIzquierda();
      case 'paredDerecha':
        return this.paredDerecha();
      case 'paredFrontal':
        return this.paredFrontal();
      case 'ventanas':
        return this.ventanas();
      case 'puerta':
        return this.puerta();
      case 'techo':
        return this.techo();
      case 'extra':
        return this.extra();
    }
  }

  /* ===== Fixed Template Steps ===== */

  protected cimientos(): BuiltPart {
    const g = new THREE.Group();
    const concrete = flatMat(0x9ea8b2, { roughness: 0.92 });
    const concreteDark = flatMat(0x828c96, { roughness: 0.95 });
    const woodFloor = flatMat(0xc9965b, { roughness: 0.8 });
    const woodPlankAlt = flatMat(0xbd894e, { roughness: 0.82 });

    // Main concrete slab
    g.add(lpBox(8.6, 0.3, 6.6, concrete, 0, 0.15, 0));
    // Subtle chamfered stone edge trim
    g.add(lpBox(8.8, 0.12, 6.8, concreteDark, 0, 0.06, 0));

    // Interior low-poly wood plank floor
    const plankCount = 9;
    const plankD = 5.3 / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const pz = -2.65 + (i + 0.5) * plankD;
      g.add(
        lpBox(
          7.3,
          0.04,
          plankD - 0.02,
          i % 2 === 0 ? woodFloor : woodPlankAlt,
          0,
          0.31,
          pz,
          false
        )
      );
    }

    // Cozy low-poly interior woven rug so entering the house feels warm & grounded
    const rugBase = flatMat(0xd96b52, { roughness: 0.95 });
    const rugTrim = flatMat(0xf4e4c1, { roughness: 0.95 });
    g.add(lpBox(2.9, 0.02, 2.0, rugTrim, 0, 0.335, -0.2, false));
    g.add(lpBox(2.5, 0.024, 1.6, rugBase, 0, 0.338, -0.2, false));

    // Front entry step so walking in feels smooth
    g.add(lpBox(3.4, 0.16, 0.9, concrete, 0, 0.08, 3.75));

    return {
      group: g,
      colliders: [],
      surfaces: [
        { slotKey: 'cimientos', minX: -4.35, maxX: 4.35, minZ: -3.35, maxZ: 3.35, topY: Y0 },
        { slotKey: 'cimientos', minX: -1.75, maxX: 1.75, minZ: 3.25, maxZ: 4.25, topY: 0.16 },
      ],
      animateFrom: 'top',
    };
  }

  protected columnas(): BuiltPart {
    const g = new THREE.Group();
    const style = this.estiloColumnas();

    let colColor = 0xc5cdd6;
    let accentColor = 0x8e98a4;
    let beamColor = 0xaeb7c2;
    if (style === 'madera') {
      colColor = 0x8d5b34;
      accentColor = 0x6b4222;
      beamColor = 0x7c4e2b;
    } else if (style === 'piedra') {
      colColor = 0x9aa09a;
      accentColor = 0x767c76;
      beamColor = 0x8c928c;
    }

    const colMat = flatMat(colColor, { roughness: 0.85 });
    const accMat = flatMat(accentColor, { roughness: 0.9 });
    const beamMat = flatMat(beamColor, { roughness: 0.85 });

    const positions: [number, number][] = [
      [-HALF_W, -HALF_D],
      [HALF_W, -HALF_D],
      [-HALF_W, HALF_D],
      [HALF_W, HALF_D],
      [-HALF_W, 0],
      [HALF_W, 0],
    ];

    const colliders: ColliderBox[] = [];
    const colW = 0.42;

    positions.forEach(([cx, cz], idx) => {
      // Base plinth
      g.add(lpBox(colW + 0.12, 0.24, colW + 0.12, accMat, cx, Y0 + 0.12, cz));

      // Main shaft (faceted octagon for piedra, sturdy square for concreto/madera)
      if (style === 'piedra') {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, WH - 0.36, 6), colMat);
        cyl.position.set(cx, Y0 + WH / 2, cz);
        cyl.castShadow = true;
        cyl.receiveShadow = true;
        g.add(cyl);
      } else {
        g.add(lpBox(colW, WH - 0.24, colW, colMat, cx, Y0 + WH / 2, cz));
      }

      // Capital crown
      g.add(lpBox(colW + 0.14, 0.2, colW + 0.14, accMat, cx, TOP - 0.1, cz));

      colliders.push({
        id: `col-${idx}`,
        slotKey: 'columnas',
        minX: cx - 0.24,
        maxX: cx + 0.24,
        minY: Y0,
        maxY: TOP,
        minZ: cz - 0.24,
        maxZ: cz + 0.24,
        active: true,
      });
    });

    // Top perimeter tie-beams connecting all columns into a recognizable house frame
    g.add(lpBox(HALF_W * 2 + 0.2, 0.22, 0.28, beamMat, 0, TOP - 0.11, -HALF_D));
    g.add(lpBox(HALF_W * 2 + 0.2, 0.22, 0.28, beamMat, 0, TOP - 0.11, HALF_D));
    g.add(lpBox(0.28, 0.22, HALF_D * 2 + 0.2, beamMat, -HALF_W, TOP - 0.11, 0));
    g.add(lpBox(0.28, 0.22, HALF_D * 2 + 0.2, beamMat, HALF_W, TOP - 0.11, 0));

    return {
      group: g,
      colliders,
      animateFrom: 'rise',
    };
  }

  protected createGable(z: number): THREE.Mesh {
    const s = new THREE.Shape();
    s.moveTo(-HALF_W - 0.12, 0);
    s.lineTo(HALF_W + 0.12, 0);
    s.lineTo(0, RH);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, { depth: WALL_T, bevelEnabled: false });
    geo.translate(0, 0, -WALL_T / 2);
    const mesh = new THREE.Mesh(geo, this.wallMat);
    mesh.position.set(0, TOP, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  protected paredTrasera(): BuiltPart {
    const g = new THREE.Group();
    const z = -HALF_D;
    // Rear picture window cutout: x in [-1.1, 1.1], y in [Y0 + 1.05, Y0 + 2.3]
    const winW = 2.2;
    const winBottom = 1.05;
    const winTop = 2.3;
    const span = HALF_W * 2;
    const sideW = (span - winW) / 2;

    // Left & right solid wall piers
    g.add(lpBox(sideW, WH, WALL_T, this.wallMat, -HALF_W + sideW / 2, Y0 + WH / 2, z));
    g.add(lpBox(sideW, WH, WALL_T, this.wallMat, HALF_W - sideW / 2, Y0 + WH / 2, z));
    // Sill under window & lintel above window
    g.add(lpBox(winW, winBottom, WALL_T, this.wallMat, 0, Y0 + winBottom / 2, z));
    g.add(
      lpBox(winW, WH - winTop, WALL_T, this.wallMat, 0, Y0 + winTop + (WH - winTop) / 2, z)
    );
    // Gable triangle
    g.add(this.createGable(z));

    return {
      group: g,
      wallMaterials: [this.wallMat],
      colliders: [
        {
          id: 'wall-back',
          slotKey: 'paredTrasera',
          minX: -HALF_W - 0.15,
          maxX: HALF_W + 0.15,
          minY: Y0,
          maxY: TOP + RH,
          minZ: z - WALL_T / 2 - 0.04,
          maxZ: z + WALL_T / 2 + 0.04,
          active: true,
        },
      ],
      animateFrom: 'top',
    };
  }

  private buildSideWall(x: number, slotKey: StepKey): BuiltPart {
    const g = new THREE.Group();
    // Two real window cutouts along Z at z = -1.25 and z = +1.25 (width 1.1m each)
    const winBottom = 1.1;
    const winTop = 2.25;
    const zMin = -HALF_D;
    const zMax = HALF_D;

    // Solid segments along Z: [-2.7, -1.8], [-0.7, 0.7], [1.8, 2.7]
    const solidRanges: [number, number][] = [
      [zMin, -1.8],
      [-0.7, 0.7],
      [1.8, zMax],
    ];
    for (const [a, b] of solidRanges) {
      g.add(lpBox(WALL_T, WH, b - a, this.wallMat, x, Y0 + WH / 2, (a + b) / 2));
    }

    // Sill + header for each window gap: [-1.8, -0.7] and [0.7, 1.8]
    const winRanges: [number, number][] = [
      [-1.8, -0.7],
      [0.7, 1.8],
    ];
    for (const [a, b] of winRanges) {
      const cz = (a + b) / 2;
      const len = b - a;
      g.add(lpBox(WALL_T, winBottom, len, this.wallMat, x, Y0 + winBottom / 2, cz));
      g.add(
        lpBox(WALL_T, WH - winTop, len, this.wallMat, x, Y0 + winTop + (WH - winTop) / 2, cz)
      );
    }

    return {
      group: g,
      wallMaterials: [this.wallMat],
      colliders: [
        {
          id: `wall-${slotKey}`,
          slotKey,
          minX: x - WALL_T / 2 - 0.04,
          maxX: x + WALL_T / 2 + 0.04,
          minY: Y0,
          maxY: TOP,
          minZ: zMin - 0.1,
          maxZ: zMax + 0.1,
          active: true,
        },
      ],
      animateFrom: 'top',
    };
  }

  protected paredIzquierda(): BuiltPart {
    return this.buildSideWall(-HALF_W, 'paredIzquierda');
  }

  protected paredDerecha(): BuiltPart {
    return this.buildSideWall(HALF_W, 'paredDerecha');
  }

  protected paredFrontal(): BuiltPart {
    const g = new THREE.Group();
    const z = HALF_D;
    // Uniform doorway opening shared by ALL door types (truly fixed template step!)
    const doorW = 1.6;
    const doorH = 2.35;
    const doorHalf = doorW / 2;

    // Standard entrance with two front flanking window openings at x in [-2.85, -1.75] and [1.75, 2.85]
    const winBottom = 1.1;
    const winTop = 2.25;
    const solidX: [number, number][] = [
      [-HALF_W, -2.85],
      [-1.75, -doorHalf],
      [doorHalf, 1.75],
      [2.85, HALF_W],
    ];
    for (const [a, b] of solidX) {
      g.add(lpBox(b - a, WH, WALL_T, this.wallMat, (a + b) / 2, Y0 + WH / 2, z));
    }
    const winX: [number, number][] = [
      [-2.85, -1.75],
      [1.75, 2.85],
    ];
    for (const [a, b] of winX) {
      const cx = (a + b) / 2;
      const w = b - a;
      g.add(lpBox(w, winBottom, WALL_T, this.wallMat, cx, Y0 + winBottom / 2, z));
      g.add(
        lpBox(w, WH - winTop, WALL_T, this.wallMat, cx, Y0 + winTop + (WH - winTop) / 2, z)
      );
    }

    // Lintel header above the doorway
    g.add(
      lpBox(doorW, WH - doorH, WALL_T, this.wallMat, 0, Y0 + doorH + (WH - doorH) / 2, z)
    );

    // Clean door jamb frame around the opening
    const trimMat = flatMat(0xf5f5f5, { roughness: 0.75 });
    g.add(lpBox(0.1, doorH, WALL_T + 0.06, trimMat, -doorHalf + 0.05, Y0 + doorH / 2, z));
    g.add(lpBox(0.1, doorH, WALL_T + 0.06, trimMat, doorHalf - 0.05, Y0 + doorH / 2, z));
    g.add(lpBox(doorW + 0.14, 0.12, WALL_T + 0.08, trimMat, 0, Y0 + doorH + 0.04, z));

    // Front gable triangle
    g.add(this.createGable(z));

    // Warm interior ceiling light so walking inside feels inviting and bright
    const interiorLight = new THREE.PointLight(0xffe7b8, 1.35, 11, 1.4);
    interiorLight.position.set(0, TOP - 0.35, 0);
    g.add(interiorLight);

    // Small low-poly pendant lamp inside
    const lampCord = flatMat(0x3a3f4a);
    const lampShade = flatMat(0xfff1c9, { emissive: 0xffd27d, emissiveIntensity: 0.65 });
    g.add(lpBox(0.05, 0.55, 0.05, lampCord, 0, TOP + 0.4, 0, false));
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 6), lampShade);
    shade.position.set(0, TOP + 0.08, 0);
    g.add(shade);

    return {
      group: g,
      wallMaterials: [this.wallMat],
      colliders: [
        // Left of doorway
        {
          id: 'wall-front-left',
          slotKey: 'paredFrontal',
          minX: -HALF_W - 0.15,
          maxX: -doorHalf + 0.04,
          minY: Y0,
          maxY: TOP + RH,
          minZ: z - WALL_T / 2 - 0.04,
          maxZ: z + WALL_T / 2 + 0.04,
          active: true,
        },
        // Right of doorway
        {
          id: 'wall-front-right',
          slotKey: 'paredFrontal',
          minX: doorHalf - 0.04,
          maxX: HALF_W + 0.15,
          minY: Y0,
          maxY: TOP + RH,
          minZ: z - WALL_T / 2 - 0.04,
          maxZ: z + WALL_T / 2 + 0.04,
          active: true,
        },
      ],
      animateFrom: 'top',
    };
  }

  protected ventanas(): BuiltPart {
    const g = new THREE.Group();
    const frameMat = flatMat(0xf7f9fc, { roughness: 0.72 });
    const sillMat = flatMat(0xdce2e8, { roughness: 0.78 });
    const tint = WINDOW_TINTS[this.tonoVentanas()];
    const glassMat = new THREE.MeshStandardMaterial({
      color: tint.color,
      emissive: tint.emissive,
      emissiveIntensity: 0.22,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: tint.opacity,
      side: THREE.DoubleSide,
    });
    glassMat.userData.keep = true;

    const addWindow = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
      const vg = new THREE.Group();
      const fw = 0.09;
      const fd = WALL_T + 0.08;
      // Outer 4 frame bars
      vg.add(lpBox(w, fw, fd, frameMat, 0, h / 2 - fw / 2, 0));
      vg.add(lpBox(w, fw, fd, frameMat, 0, -h / 2 + fw / 2, 0));
      vg.add(lpBox(fw, h, fd, frameMat, -w / 2 + fw / 2, 0, 0));
      vg.add(lpBox(fw, h, fd, frameMat, w / 2 - fw / 2, 0, 0));
      // Cross mullions
      vg.add(lpBox(0.05, h - fw * 2, 0.09, frameMat, 0, 0, 0));
      vg.add(lpBox(w - fw * 2, 0.05, 0.09, frameMat, 0, 0, 0));
      // Exterior windowsill ledge
      vg.add(lpBox(w + 0.18, 0.08, fd + 0.16, sillMat, 0, -h / 2 - 0.02, 0.04));
      // Translucent glass pane
      const pane = new THREE.Mesh(new THREE.BoxGeometry(w - fw * 1.5, h - fw * 1.5, 0.03), glassMat);
      vg.add(pane);

      vg.position.set(x, y, z);
      vg.rotation.y = ry;
      g.add(vg);
    };

    // Rear picture window
    addWindow(2.2, 1.25, 0, Y0 + 1.675, -HALF_D, Math.PI);
    // Left wall 2 windows
    addWindow(1.1, 1.15, -HALF_W, Y0 + 1.675, -1.25, -Math.PI / 2);
    addWindow(1.1, 1.15, -HALF_W, Y0 + 1.675, 1.25, -Math.PI / 2);
    // Right wall 2 windows
    addWindow(1.1, 1.15, HALF_W, Y0 + 1.675, -1.25, Math.PI / 2);
    addWindow(1.1, 1.15, HALF_W, Y0 + 1.675, 1.25, Math.PI / 2);

    // Front 2 flanking windows (always fixed across all houses)
    addWindow(1.1, 1.15, -2.3, Y0 + 1.675, HALF_D, 0);
    addWindow(1.1, 1.15, 2.3, Y0 + 1.675, HALF_D, 0);

    return {
      group: g,
      colliders: [],
      animateFrom: 'top',
    };
  }

  /* ===== Variable Step: Door (Interactive & Openable!) ===== */

  protected puerta(): BuiltPart {
    switch (this.tipoPuerta()) {
      case 'garaje':
        return this.puertaGaraje();
      case 'arco':
        return this.puertaArco();
      case 'vidrio':
        return this.puertaVidrio();
      case 'normal':
      default:
        return this.puertaNormal();
    }
  }

  protected puertaNormal(): BuiltPart {
    const g = new THREE.Group();
    const z = HALF_D;
    const doorW = 1.48;
    const doorH = 2.32;

    const pivot = new THREE.Group();
    pivot.position.set(-doorW / 2, Y0, z);

    const wood = flatMat(0xa95c26, { roughness: 0.78 });
    const panelMat = flatMat(0x8c491b, { roughness: 0.82 });
    const knobMat = flatMat(0xffd24c, { metalness: 0.45, roughness: 0.35 });

    // Door leaf offset from hinge pivot
    pivot.add(lpBox(doorW, doorH, 0.1, wood, doorW / 2, doorH / 2, 0));
    // Decorative recessed low-poly panels (front & back)
    pivot.add(lpBox(doorW * 0.65, 0.82, 0.13, panelMat, doorW / 2, 1.62, 0));
    pivot.add(lpBox(doorW * 0.65, 0.75, 0.13, panelMat, doorW / 2, 0.65, 0));
    // Brass knobs both sides
    const knobOut = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), knobMat);
    knobOut.position.set(doorW - 0.22, 1.08, 0.11);
    pivot.add(knobOut);
    const knobIn = knobOut.clone();
    knobIn.position.z = -0.11;
    pivot.add(knobIn);

    g.add(pivot);

    // Welcome mat outside
    g.add(lpBox(1.5, 0.03, 0.65, flatMat(0xc58b4e), 0, Y0 + 0.015, z + 0.52, false));

    const colliderId = 'door-collider';
    const controller: DoorController = {
      type: 'normal',
      position: new THREE.Vector3(0, Y0, z),
      isOpen: false,
      openAmount: 0,
      colliderId,
      setOpen(open: boolean) {
        this.isOpen = open;
      },
      update(dt: number) {
        const target = this.isOpen ? 1 : 0;
        this.openAmount += (target - this.openAmount) * Math.min(1, dt * 6.5);
        // Swing smoothly inward into the house
        pivot.rotation.y = this.openAmount * (Math.PI * 0.56);
      },
    };

    return {
      group: g,
      doorController: controller,
      colliders: [
        {
          id: colliderId,
          slotKey: 'puerta',
          minX: -0.82,
          maxX: 0.82,
          minY: Y0,
          maxY: Y0 + doorH,
          minZ: z - 0.14,
          maxZ: z + 0.14,
          active: true,
        },
      ],
      animateFrom: 'top',
    };
  }

  protected puertaGaraje(): BuiltPart {
    const g = new THREE.Group();
    const z = HALF_D;
    const doorW = 1.48;
    const doorH = 2.32;

    // Compact asphalt entrance mat/apron in front
    g.add(lpBox(2.1, 0.05, 2.4, flatMat(0x474f5c, { roughness: 0.92 }), 0, 0.035, z + 2.0, false));

    const leaf = new THREE.Group();
    leaf.position.set(0, Y0, z);

    const slats = 6;
    const slatH = doorH / slats;
    for (let i = 0; i < slats; i++) {
      const slatMat = flatMat(i % 2 === 0 ? 0xdbe3ec : 0xc6d1de, { roughness: 0.68 });
      leaf.add(lpBox(doorW, slatH - 0.035, 0.11, slatMat, 0, (i + 0.5) * slatH, 0));
    }
    // Two proportional garage top windows
    const gWin = flatMat(0x88d4f7, { emissive: 0x4cc9f0, emissiveIntensity: 0.25 });
    [-0.36, 0.36].forEach((wx) => {
      leaf.add(lpBox(0.5, 0.22, 0.13, gWin, wx, doorH - 0.24, 0));
    });
    // Handle bar
    leaf.add(lpBox(0.36, 0.06, 0.16, flatMat(0x3a404d), 0, 0.45, 0.04));

    g.add(leaf);

    const colliderId = 'door-collider';
    const controller: DoorController = {
      type: 'garaje',
      position: new THREE.Vector3(0, Y0, z),
      isOpen: false,
      openAmount: 0,
      colliderId,
      setOpen(open: boolean) {
        this.isOpen = open;
      },
      update(dt: number) {
        const target = this.isOpen ? 1 : 0;
        this.openAmount += (target - this.openAmount) * Math.min(1, dt * 5.0);
        // Roll/lift upward and tilt overhead inside the ceiling space
        leaf.position.y = Y0 + this.openAmount * 2.1;
        leaf.position.z = z - this.openAmount * 1.1;
        leaf.rotation.x = -this.openAmount * (Math.PI * 0.46);
      },
    };

    return {
      group: g,
      doorController: controller,
      colliders: [
        {
          id: colliderId,
          slotKey: 'puerta',
          minX: -0.82,
          maxX: 0.82,
          minY: Y0,
          maxY: Y0 + doorH,
          minZ: z - 0.14,
          maxZ: z + 0.14,
          active: true,
        },
      ],
      animateFrom: 'top',
    };
  }

  protected puertaArco(): BuiltPart {
    const g = new THREE.Group();
    const z = HALF_D;
    const doorW = 1.48;
    const doorH = 2.32;

    // Stone arch trim frame
    const stoneTrim = flatMat(0x9ea3ad, { roughness: 0.9 });
    g.add(lpBox(0.22, doorH, 0.34, stoneTrim, -doorW / 2 - 0.05, Y0 + doorH / 2, z));
    g.add(lpBox(0.22, doorH, 0.34, stoneTrim, doorW / 2 + 0.05, Y0 + doorH / 2, z));

    const pivot = new THREE.Group();
    pivot.position.set(-doorW / 2, Y0, z);

    const purpleWood = flatMat(0x7442b8, { roughness: 0.72 });
    const bandMat = flatMat(0x3a2e4a, { metalness: 0.35, roughness: 0.55 });
    const goldMat = flatMat(0xffcf40, { metalness: 0.5, roughness: 0.3 });

    // Lower rectangular part
    pivot.add(lpBox(doorW, doorH - 0.55, 0.11, purpleWood, doorW / 2, (doorH - 0.55) / 2, 0));
    // Faceted low-poly arch top
    const archGeo = new THREE.CylinderGeometry(doorW / 2, doorW / 2, 0.11, 10, 1, false, 0, Math.PI);
    archGeo.rotateZ(-Math.PI / 2);
    archGeo.rotateY(Math.PI / 2);
    const archMesh = new THREE.Mesh(archGeo, purpleWood);
    archMesh.position.set(doorW / 2, doorH - 0.55, 0);
    archMesh.castShadow = true;
    pivot.add(archMesh);

    // Decorative iron bands & ring
    pivot.add(lpBox(doorW * 0.9, 0.08, 0.14, bandMat, doorW / 2, 0.55, 0));
    pivot.add(lpBox(doorW * 0.9, 0.08, 0.14, bandMat, doorW / 2, 1.48, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 5, 8), goldMat);
    ring.position.set(doorW - 0.28, 1.05, 0.09);
    pivot.add(ring);

    g.add(pivot);

    const colliderId = 'door-collider';
    const controller: DoorController = {
      type: 'arco',
      position: new THREE.Vector3(0, Y0, z),
      isOpen: false,
      openAmount: 0,
      colliderId,
      setOpen(open: boolean) {
        this.isOpen = open;
      },
      update(dt: number) {
        const target = this.isOpen ? 1 : 0;
        this.openAmount += (target - this.openAmount) * Math.min(1, dt * 6.5);
        pivot.rotation.y = this.openAmount * (Math.PI * 0.56);
      },
    };

    return {
      group: g,
      doorController: controller,
      colliders: [
        {
          id: colliderId,
          slotKey: 'puerta',
          minX: -0.82,
          maxX: 0.82,
          minY: Y0,
          maxY: Y0 + doorH,
          minZ: z - 0.14,
          maxZ: z + 0.14,
          active: true,
        },
      ],
      animateFrom: 'top',
    };
  }

  protected puertaVidrio(): BuiltPart {
    const g = new THREE.Group();
    const z = HALF_D;
    const halfW = 0.74;
    const doorH = 2.32;

    const frameMat = flatMat(0x2e3744, { roughness: 0.5, metalness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xaef0ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.18,
      roughness: 0.15,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    glassMat.userData.keep = true;

    const makeLeaf = (side: -1 | 1) => {
      const piv = new THREE.Group();
      piv.position.set(side * halfW, Y0, z);
      const cx = -side * (halfW / 2);
      piv.add(lpBox(halfW, 0.1, 0.09, frameMat, cx, doorH - 0.05, 0));
      piv.add(lpBox(halfW, 0.16, 0.09, frameMat, cx, 0.08, 0));
      piv.add(lpBox(0.09, doorH, 0.09, frameMat, -side * 0.045, doorH / 2, 0));
      piv.add(lpBox(0.09, doorH, 0.09, frameMat, -side * (halfW - 0.045), doorH / 2, 0));
      piv.add(lpBox(halfW - 0.16, doorH - 0.24, 0.03, glassMat, cx, doorH / 2 + 0.03, 0, false));
      // Vertical modern handle
      piv.add(lpBox(0.04, 0.45, 0.15, flatMat(0xdce6f0, { metalness: 0.5 }), -side * (halfW - 0.14), 1.08, 0));
      return piv;
    };

    const leftLeaf = makeLeaf(-1);
    const rightLeaf = makeLeaf(1);
    g.add(leftLeaf, rightLeaf);

    const colliderId = 'door-collider';
    const controller: DoorController = {
      type: 'vidrio',
      position: new THREE.Vector3(0, Y0, z),
      isOpen: false,
      openAmount: 0,
      colliderId,
      setOpen(open: boolean) {
        this.isOpen = open;
      },
      update(dt: number) {
        const target = this.isOpen ? 1 : 0;
        this.openAmount += (target - this.openAmount) * Math.min(1, dt * 6.5);
        leftLeaf.rotation.y = this.openAmount * (Math.PI * 0.54);
        rightLeaf.rotation.y = -this.openAmount * (Math.PI * 0.54);
      },
    };

    return {
      group: g,
      doorController: controller,
      colliders: [
        {
          id: colliderId,
          slotKey: 'puerta',
          minX: -0.82,
          maxX: 0.82,
          minY: Y0,
          maxY: Y0 + doorH,
          minZ: z - 0.14,
          maxZ: z + 0.14,
          active: true,
        },
      ],
      animateFrom: 'top',
    };
  }

  /* ===== Roof ===== */

  protected techo(): BuiltPart {
    const g = new THREE.Group();
    const slopeLen = Math.hypot(HALF_W, RH) + 0.65;
    const roofDepth = HALF_D * 2 + 0.9;
    const midY = TOP + RH / 2 + 0.05;
    const midX = HALF_W / 2 + 0.12;

    // Two pitched roof slopes
    for (const s of [1, -1] as const) {
      const slope = lpBox(slopeLen, 0.2, roofDepth, this.roofMat, s * midX, midY, 0);
      slope.rotation.z = -s * ROOF_ANGLE;
      g.add(slope);
    }

    // Ridge beam cap
    const ridgeMat = flatMat(0x475060, { roughness: 0.78 });
    g.add(lpBox(0.36, 0.26, roofDepth + 0.08, ridgeMat, 0, TOP + RH + 0.12, 0));

    // Exposed interior wooden roof rafters (visible when standing inside looking up!)
    const rafterMat = flatMat(0x7a4e2a, { roughness: 0.85 });
    for (const rz of [-1.8, 0, 1.8]) {
      g.add(lpBox(HALF_W * 1.92, 0.14, 0.16, rafterMat, 0, TOP + 0.06, rz, false));
    }

    return {
      group: g,
      roofMaterials: [this.roofMat],
      colliders: [],
      animateFrom: 'top',
    };
  }

  /* ===== Hook: Optional Extras ===== */

  protected extra(): BuiltPart | null {
    const extras = this.extrasActivos();
    if (!extras.length) return null;

    const g = new THREE.Group();
    const colliders: ColliderBox[] = [];
    let smokeGroup: THREE.Group | undefined;

    for (const ex of extras) {
      if (ex === 'chimenea') {
        const res = this.buildChimenea();
        g.add(res.group);
        smokeGroup = res.smokeGroup;
      } else if (ex === 'tragaluz') {
        g.add(this.buildTragaluz());
      } else if (ex === 'solar') {
        g.add(this.buildSolar());
      } else if (ex === 'arbol') {
        const res = this.buildArbol();
        g.add(res.group);
        colliders.push(...res.colliders);
      } else if (ex === 'porche') {
        const res = this.buildPorche();
        g.add(res.group);
        colliders.push(...res.colliders);
      }
    }

    return {
      group: g,
      colliders,
      smokeGroup,
      animateFrom: 'top',
    };
  }

  private buildChimenea(): { group: THREE.Group; smokeGroup: THREE.Group } {
    const g = new THREE.Group();
    const brick = flatMat(0x9a4d3c, { roughness: 0.88 });
    const cap = flatMat(0x5b342b, { roughness: 0.85 });

    const cx = 2.1;
    const cz = -1.25;
    g.add(lpBox(0.72, 2.0, 0.72, brick, cx, 5.15, cz));
    g.add(lpBox(0.92, 0.18, 0.92, cap, cx, 6.2, cz));

    // Low-poly faceted smoke puffs
    const smokeGroup = new THREE.Group();
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({
          color: 0xf4f7fb,
          roughness: 1,
          flatShading: true,
          transparent: true,
          opacity: 0.65,
        })
      );
      smokeGroup.add(p);
      puffs.push(p);
    }
    smokeGroup.userData.puffs = puffs;
    smokeGroup.userData.origin = new THREE.Vector3(cx, 6.4, cz);
    g.add(smokeGroup);

    return { group: g, smokeGroup };
  }

  private buildTragaluz(): THREE.Group {
    const g = new THREE.Group();
    const frame = flatMat(0xf4f7fb, { roughness: 0.65 });
    const glowGlass = new THREE.MeshStandardMaterial({
      color: 0x7ce8ff,
      emissive: 0x38d9ff,
      emissiveIntensity: 0.72,
      roughness: 0.15,
      flatShading: true,
    });
    glowGlass.userData.keep = true;

    const skyGroup = new THREE.Group();
    // Exterior roof skylight + interior ceiling panel so it's visible from inside the house too!
    skyGroup.add(lpBox(1.45, 0.24, 1.55, frame, 0, 0, 0));
    skyGroup.add(lpBox(1.18, 0.3, 1.28, glowGlass, 0, 0, 0, false));
    skyGroup.position.set(-1.75, TOP + RH / 2 + 0.14, 0.45);
    skyGroup.rotation.z = ROOF_ANGLE;
    g.add(skyGroup);

    // Soft cyan sky glow light inside under the skylight
    const skyLight = new THREE.PointLight(0x88e6ff, 0.85, 6);
    skyLight.position.set(-1.4, TOP + 0.6, 0.45);
    g.add(skyLight);

    return g;
  }

  private buildSolar(): THREE.Group {
    const g = new THREE.Group();
    const panelMat = flatMat(0x14337a, { metalness: 0.55, roughness: 0.25 });
    const frameMat = flatMat(0xd5dee8, { metalness: 0.4, roughness: 0.4 });

    for (const pz of [-0.95, 0.85]) {
      const panel = new THREE.Group();
      panel.add(lpBox(2.45, 0.08, 1.35, frameMat, 0, 0, 0));
      panel.add(lpBox(2.28, 0.11, 1.18, panelMat, 0, 0.02, 0));
      panel.position.set(1.85, TOP + RH / 2 + 0.26, pz);
      panel.rotation.z = -ROOF_ANGLE;
      g.add(panel);
    }
    return g;
  }

  private buildArbol(): { group: THREE.Group; colliders: ColliderBox[] } {
    const g = new THREE.Group();
    const colliders: ColliderBox[] = [];
    const trunkMat = flatMat(0x6d4727, { roughness: 0.92 });
    const leaf1 = flatMat(0x2f9e52, { roughness: 0.85 });
    const leaf2 = flatMat(0x3eb862, { roughness: 0.84 });
    const leaf3 = flatMat(0x52cc72, { roughness: 0.82 });

    const trees: [number, number, number][] = [
      [-5.35, 1.4, 0.96],
      [-5.45, -2.2, 0.82],
      [5.4, -1.7, 0.88],
    ];

    trees.forEach(([tx, tz, sc], idx) => {
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.5, 6), trunkMat);
      trunk.position.y = 0.75;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      t.add(trunk);

      const layers: [number, number, number, THREE.Material][] = [
        [1.45, 2.0, 2.2, leaf1],
        [1.12, 1.7, 3.3, leaf2],
        [0.75, 1.35, 4.25, leaf3],
      ];
      for (const [r, h, y, m] of layers) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), m);
        cone.position.y = y;
        cone.castShadow = true;
        cone.receiveShadow = true;
        t.add(cone);
      }

      t.position.set(tx, 0, tz);
      t.scale.setScalar(sc);
      g.add(t);

      colliders.push({
        id: `tree-${idx}`,
        slotKey: 'extra',
        minX: tx - 0.45 * sc,
        maxX: tx + 0.45 * sc,
        minY: 0,
        maxY: 3.5,
        minZ: tz - 0.45 * sc,
        maxZ: tz + 0.45 * sc,
        active: true,
      });
    });

    return { group: g, colliders };
  }

  private buildPorche(): { group: THREE.Group; colliders: ColliderBox[] } {
    const g = new THREE.Group();
    const colliders: ColliderBox[] = [];
    const wood = flatMat(0x8c5a32, { roughness: 0.85 });
    const soil = flatMat(0x5a3e28, { roughness: 0.95 });
    const bush = flatMat(0x47b55b, { roughness: 0.85 });
    const flower1 = flatMat(0xff6b81);
    const flower2 = flatMat(0xffd166);
    const lanternMat = flatMat(0xfff1a8, { emissive: 0xffc94d, emissiveIntensity: 0.85 });
    lanternMat.userData.keep = true;

    // Two low-poly lantern posts & flower planter boxes cleanly flanking the entrance steps
    for (const side of [-1, 1] as const) {
      const px = side * 2.55;
      const pz = 3.85;
      // Planter box
      g.add(lpBox(1.5, 0.48, 0.72, wood, px, 0.24, pz));
      g.add(lpBox(1.34, 0.1, 0.56, soil, px, 0.46, pz, false));
      // Low-poly bushes & flowers
      for (let i = -1; i <= 1; i++) {
        const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), bush);
        sh.position.set(px + i * 0.4, 0.64, pz);
        sh.castShadow = true;
        g.add(sh);

        const fl = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.1, 0),
          i === 0 ? flower2 : flower1
        );
        fl.position.set(px + i * 0.4, 0.92, pz);
        g.add(fl);
      }

      // Entrance lantern post
      const lx = side * 2.05;
      const lz = 4.4;
      g.add(lpBox(0.16, 1.55, 0.16, wood, lx, 0.775, lz));
      g.add(lpBox(0.28, 0.3, 0.28, lanternMat, lx, 1.68, lz, false));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 4), flatMat(0x3a404d));
      cap.position.set(lx, 1.92, lz);
      cap.rotation.y = Math.PI / 4;
      g.add(cap);

      colliders.push({
        id: `porche-${side}`,
        slotKey: 'extra',
        minX: px - 0.8,
        maxX: px + 0.8,
        minY: 0,
        maxY: 1.5,
        minZ: pz - 0.45,
        maxZ: pz + 0.8,
        active: true,
      });
    }

    return { group: g, colliders };
  }
}
