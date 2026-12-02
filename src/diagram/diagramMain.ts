import './diagramStyles.css';
import * as THREE from 'three';
import { TEMPLATE_STEPS } from '../pattern/CasaBase';
import { DEFAULT_BASE_CONFIG, HOUSE_PLOTS } from '../pattern/CasaSubclasses';
import type { HousePlotId } from '../types';
import type { DiagramSyncPayload, SerializedHousePlotState } from './diagramBridge';
import {
  createCardCanvas,
  drawBaseClassCard,
  drawChildClassCard,
  type LiveCardCanvas,
} from './umlCardTextures';

/* ===== Default Initial Snapshot (used before first SSE event arrives) ===== */
function createDefaultSnapshot(): DiagramSyncPayload {
  return {
    timestamp: Date.now(),
    eventLabel: 'Esperando eventos en tiempo real desde :5173...',
    eventScope: 'init',
    builtCount: 10,
    selectedPlotId: 'casa1',
    baseConfig: { ...DEFAULT_BASE_CONFIG },
    plots: HOUSE_PLOTS.map((p) => {
      const ov = p.defaultOverrides();
      const extras = Array.from(ov.extras);
      return {
        id: p.id,
        shortLabel: p.shortLabel,
        name: p.name,
        emoji: p.emoji,
        className: p.className,
        parentClassName: p.parentClassName,
        overrides: {
          colorParedes: ov.colorParedes,
          colorTecho: ov.colorTecho,
          puerta: ov.puerta,
          extras,
        },
        effective: {
          colorParedes: ov.colorParedes ?? DEFAULT_BASE_CONFIG.colorParedes,
          colorTecho: ov.colorTecho ?? DEFAULT_BASE_CONFIG.colorTecho,
          puerta: ov.puerta ?? 'normal',
          extras,
        },
      };
    }),
  };
}

let currentState: DiagramSyncPayload = createDefaultSnapshot();

/* ===== 3D Scene Setup ===== */
const container = document.getElementById('diagram-app') as HTMLElement;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070e1f);
scene.fog = new THREE.Fog(0x070e1f, 34, 82);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 180);

// Atmospheric lighting
scene.add(new THREE.HemisphereLight(0x88d4ff, 0x162447, 1.0));
const keyLight = new THREE.DirectionalLight(0xeef8ff, 1.25);
keyLight.position.set(10, 18, 16);
scene.add(keyLight);
const rimCyan = new THREE.PointLight(0x22d3ee, 2.2, 34);
rimCyan.position.set(0, 8.5, 4);
scene.add(rimCyan);
const rimAmber = new THREE.PointLight(0xfb923c, 1.6, 30);
rimAmber.position.set(0, -1.5, 6);
scene.add(rimAmber);

// Architectural holographic floor grid + glowing ring
const grid = new THREE.GridHelper(46, 46, 0x1e3a5f, 0x10203a);
grid.position.y = -4.2;
scene.add(grid);

const floorRing = new THREE.Mesh(
  new THREE.RingGeometry(11.6, 11.9, 64),
  new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
  })
);
floorRing.rotation.x = -Math.PI / 2;
floorRing.position.y = -4.18;
scene.add(floorRing);

// Ambient floating particles
const pCount = 180;
const pPos = new Float32Array(pCount * 3);
for (let i = 0; i < pCount; i++) {
  pPos[i * 3] = (Math.random() - 0.5) * 42;
  pPos[i * 3 + 1] = -3 + Math.random() * 20;
  pPos[i * 3 + 2] = (Math.random() - 0.5) * 32;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const particles = new THREE.Points(
  pGeo,
  new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.14, transparent: true, opacity: 0.55 })
);
scene.add(particles);

/* ===== Helper: 3D Beveled UML Card Frame ===== */
function create3DCardMesh(
  width: number,
  height: number,
  texture: THREE.CanvasTexture,
  accentColor: number
): { group: THREE.Group; rimMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  // Solid architectural backing slab
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x0b162c,
    roughness: 0.45,
    metalness: 0.35,
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, height + 0.18, 0.22), backMat);
  slab.position.z = -0.12;
  group.add(slab);

  // Glowing accent trim frame
  const rimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.4,
  });
  const rimTop = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.08, 0.26), rimMat);
  rimTop.position.set(0, height / 2 + 0.09, -0.1);
  const rimBot = rimTop.clone();
  rimBot.position.y = -height / 2 - 0.09;
  group.add(rimTop, rimBot);

  // Front crisp UML texture face
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true })
  );
  face.position.z = 0.01;
  group.add(face);

  return { group, rimMat };
}

/* ===== Helper: Floating Mini Low-Poly House Totem perched above each Child Card ===== */
interface MiniHouseTotem {
  group: THREE.Group;
  wallMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  doorMat: THREE.MeshStandardMaterial;
  chimney: THREE.Mesh;
  skylight: THREE.Mesh;
  solar: THREE.Mesh;
  tree: THREE.Group;
}

function createMiniHouseTotem(): MiniHouseTotem {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecd8,
    roughness: 0.8,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xe05742,
    roughness: 0.65,
    flatShading: true,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0xa95c26,
    roughness: 0.75,
    flatShading: true,
  });

  // Mini foundation
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.12, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x9aa4b0, flatShading: true })
  );
  base.position.y = 0.06;
  group.add(base);

  // Mini walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 0.88), wallMat);
  body.position.y = 0.48;
  group.add(body);

  // Mini door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 0.06), doorMat);
  door.position.set(0, 0.37, 0.45);
  group.add(door);

  // Mini pitched roof (4-sided pyramid/prism)
  const roofGeo = new THREE.ConeGeometry(1.04, 0.62, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 1.15;
  roof.scale.set(1.05, 1, 0.78);
  group.add(roof);

  // Optional extras on the mini totem
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.48, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x9a4d3c, flatShading: true })
  );
  chimney.position.set(0.36, 1.24, -0.18);
  group.add(chimney);

  const skylight = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.08, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0x7ce8ff,
      emissive: 0x38d9ff,
      emissiveIntensity: 0.9,
      flatShading: true,
    })
  );
  skylight.position.set(-0.28, 1.16, 0.16);
  skylight.rotation.z = 0.55;
  group.add(skylight);

  const solar = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.06, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x163580, metalness: 0.6, roughness: 0.2, flatShading: true })
  );
  solar.position.set(0.3, 1.16, 0.12);
  solar.rotation.z = -0.55;
  group.add(solar);

  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, 0.28, 5),
    new THREE.MeshStandardMaterial({ color: 0x6d4727, flatShading: true })
  );
  trunk.position.y = 0.14;
  const leaves = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.58, 6),
    new THREE.MeshStandardMaterial({ color: 0x34b35c, flatShading: true })
  );
  leaves.position.y = 0.48;
  tree.add(trunk, leaves);
  tree.position.set(-0.92, 0, 0.12);
  group.add(tree);

  return { group, wallMat, roofMat, doorMat, chimney, skylight, solar, tree };
}

/* ===== 1. TOP HERO CARD: «abstract» Casa ===== */
const baseCanvas: LiveCardCanvas = createCardCanvas(1024, 560);
const baseCard = create3DCardMesh(9.4, 5.15, baseCanvas.texture, 0x22d3ee);
baseCard.group.position.set(0, 5.55, -2.0);
scene.add(baseCard.group);

/* ===== 2. 10-STEP 3D EXECUTION PIPELINE NODES ===== */
interface StepCrystal {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseY: number;
  variable: boolean;
}
const stepCrystals: StepCrystal[] = [];
const stepBarGroup = new THREE.Group();
stepBarGroup.position.set(0, 2.35, -1.6);
scene.add(stepBarGroup);

TEMPLATE_STEPS.forEach((st, idx) => {
  const x = -4.5 + idx * 1.0;
  const color = st.variable ? 0xfb923c : 0x22d3ee;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.4,
    roughness: 0.25,
    metalness: 0.35,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat);
  mesh.position.set(x, 0, 0);
  stepBarGroup.add(mesh);
  stepCrystals.push({ mesh, mat, baseY: 0, variable: st.variable });
});

// Horizontal energy beam connecting the 10 steps
const pipeBeam = new THREE.Mesh(
  new THREE.BoxGeometry(9.0, 0.05, 0.05),
  new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45 })
);
stepBarGroup.add(pipeBeam);

/* ===== 3. BOTTOM ARC: 4 CONCRETE SUBCLASS 3D CARDS + UML INHERITANCE ARROWS ===== */
interface ChildNode {
  id: HousePlotId;
  canvas: LiveCardCanvas;
  cardGroup: THREE.Group;
  rimMat: THREE.MeshStandardMaterial;
  totem: MiniHouseTotem;
  curve: THREE.CatmullRomCurve3;
  basePos: THREE.Vector3;
  popBoost: number;
}

const childNodes = new Map<HousePlotId, ChildNode>();
const childLayout: { id: HousePlotId; x: number; z: number; rotY: number }[] = [
  { id: 'casa1', x: -8.1, z: 2.0, rotY: 0.26 },
  { id: 'casa2', x: -2.75, z: 3.1, rotY: 0.09 },
  { id: 'casa3', x: 2.75, z: 3.1, rotY: -0.09 },
  { id: 'casa4', x: 8.1, z: 2.0, rotY: -0.26 },
];

// Authentic UML hollow triangular arrowhead pointing up into `Casa`
const umlHeadGeo = new THREE.ConeGeometry(0.32, 0.56, 3);
const umlHeadMat = new THREE.MeshStandardMaterial({
  color: 0xe0f7ff,
  emissive: 0x22d3ee,
  emissiveIntensity: 0.65,
  flatShading: true,
});
const umlArrowHead = new THREE.Mesh(umlHeadGeo, umlHeadMat);
umlArrowHead.position.set(0, 2.72, -1.9);
scene.add(umlArrowHead);

childLayout.forEach((cfg) => {
  const cv = createCardCanvas(640, 480);
  const card = create3DCardMesh(4.65, 3.5, cv.texture, 0xfb923c);
  card.group.position.set(cfg.x, -1.65, cfg.z);
  card.group.rotation.y = cfg.rotY;
  scene.add(card.group);

  // Mini low-poly house perched cleanly above the top edge of this subclass card
  const totem = createMiniHouseTotem();
  totem.group.position.set(0, 1.98, 0.15);
  card.group.add(totem.group);

  // Curved 3D UML inheritance tube from Casa base down to this child card
  const start = new THREE.Vector3(0, 2.45, -1.9);
  const mid1 = new THREE.Vector3(cfg.x * 0.45, 1.55, (cfg.z - 1.9) * 0.3);
  const mid2 = new THREE.Vector3(cfg.x * 0.92, 0.85, cfg.z - 0.35);
  const end = new THREE.Vector3(cfg.x, 0.15, cfg.z - 0.05);
  const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);

  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 28, 0.045, 8, false),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.72,
    })
  );
  scene.add(tube);

  childNodes.set(cfg.id, {
    id: cfg.id,
    canvas: cv,
    cardGroup: card.group,
    rimMat: card.rimMat,
    totem,
    curve,
    basePos: new THREE.Vector3(cfg.x, -1.65, cfg.z),
    popBoost: 0,
  });
});

/* ===== Real-Time Energy Pulses Traveling Along Inheritance Branches ===== */
interface EnergyPulse {
  mesh: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  t: number;
  speed: number;
}
const pulses: EnergyPulse[] = [];

function spawnPulse(plotId: HousePlotId, isOverride: boolean): void {
  const node = childNodes.get(plotId);
  if (!node) return;
  const color = isOverride ? 0xfb923c : 0x22d3ee;
  const mesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.2, 0),
    new THREE.MeshBasicMaterial({ color })
  );
  scene.add(mesh);
  pulses.push({
    mesh,
    curve: node.curve,
    t: 0,
    speed: 1.35 + Math.random() * 0.25,
  });
  node.popBoost = 0.38;
}

/* ===== Apply Live State to 3D Diagram ===== */
let baseCardBoost = 0;

function updateMiniTotem(totem: MiniHouseTotem, plot: SerializedHousePlotState): void {
  totem.wallMat.color.setHex(plot.effective.colorParedes);
  totem.roofMat.color.setHex(plot.effective.colorTecho);

  const doorColors: Record<string, number> = {
    normal: 0xa95c26,
    garaje: 0xd0d8e2,
    arco: 0x7442b8,
    vidrio: 0x7dd3fc,
  };
  totem.doorMat.color.setHex(doorColors[plot.effective.puerta] ?? 0xa95c26);

  const ex = new Set(plot.effective.extras);
  totem.chimney.visible = ex.has('chimenea');
  totem.skylight.visible = ex.has('tragaluz');
  totem.solar.visible = ex.has('solar');
  totem.tree.visible = ex.has('arbol');
}

function applyState(state: DiagramSyncPayload, animateEvent: boolean): void {
  currentState = state;
  drawBaseClassCard(baseCanvas, state);

  state.plots.forEach((plot) => {
    const node = childNodes.get(plot.id);
    if (!node) return;
    const selected = plot.id === state.selectedPlotId;
    drawChildClassCard(node.canvas, plot, selected);
    updateMiniTotem(node.totem, plot);
    node.rimMat.emissiveIntensity = selected ? 1.1 : 0.38;
  });

  // Update 10-step 3D crystal pipeline
  stepCrystals.forEach((c, idx) => {
    const done = idx < state.builtCount;
    const active = idx === state.builtCount - 1;
    c.mat.emissiveIntensity = active ? 1.4 : done ? 0.65 : 0.08;
    c.mat.opacity = done ? 1 : 0.35;
    c.mat.transparent = !done;
    c.mesh.scale.setScalar(active ? 1.38 : done ? 1.0 : 0.7);
  });

  // Trigger visual pulses on live events!
  if (animateEvent) {
    if (state.eventScope === 'general' || state.eventScope === 'build') {
      baseCardBoost = 0.28;
      state.plots.forEach((p) => spawnPulse(p.id, false));
    } else if (state.eventScope === 'individual' && state.targetPlotId) {
      spawnPulse(state.targetPlotId, true);
    }
  }

  // Update HUD ticker
  eventBadgeEl.textContent = `⚡ ${state.eventLabel}`;
  eventBadgeEl.classList.toggle('individual', state.eventScope === 'individual');
}

/* ===== Camera Orbit + Horizontal/Vertical Pan + Presets ===== */
let targetCamTheta = 0;
let targetCamPhi = 1.42;
let targetCamRadius = 21.5;
let targetLookX = 0;
let targetLookY = 1.65;

let camTheta = targetCamTheta;
let camPhi = targetCamPhi;
let camRadius = targetCamRadius;
let lookX = targetLookX;
let lookY = targetLookY;
let autoRotate = false;

let dragMode: 'none' | 'orbit' | 'pan' = 'none';
let lastX = 0;
let lastY = 0;
const panKeys = new Set<string>();

// Disable context menu on canvas so right-click drag pans horizontally/vertically smoothly
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

renderer.domElement.addEventListener('pointerdown', (e) => {
  autoRotate = false;
  syncAutoBtn();
  if (e.button === 2 || e.button === 1 || e.shiftKey) {
    dragMode = 'pan';
  } else if (e.button === 0) {
    dragMode = 'orbit';
  }
  lastX = e.clientX;
  lastY = e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  dragMode = 'none';
  if (renderer.domElement.hasPointerCapture(e.pointerId)) {
    renderer.domElement.releasePointerCapture(e.pointerId);
  }
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (dragMode === 'none') return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;

  if (dragMode === 'pan') {
    const panScale = targetCamRadius * 0.0014;
    targetLookX = Math.max(-11.5, Math.min(11.5, targetLookX - dx * panScale));
    targetLookY = Math.max(-3.0, Math.min(8.5, targetLookY + dy * panScale));
  } else {
    targetCamTheta -= dx * 0.006;
    targetCamPhi = Math.max(0.55, Math.min(1.75, targetCamPhi - dy * 0.005));
  }
});

renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    targetCamRadius = Math.max(9.5, Math.min(36, targetCamRadius + e.deltaY * 0.015));
  },
  { passive: false }
);

window.addEventListener('keydown', (e) => {
  if (
    e.code === 'ArrowLeft' ||
    e.code === 'ArrowRight' ||
    e.code === 'ArrowUp' ||
    e.code === 'ArrowDown'
  ) {
    e.preventDefault();
  }
  panKeys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  panKeys.delete(e.code);
});

window.addEventListener('blur', () => {
  panKeys.clear();
  dragMode = 'none';
});

/* ===== Minimal Floating HUD ===== */
const hud = document.createElement('div');
hud.className = 'd-hud';
hud.innerHTML = `
  <div class="d-top">
    <div class="d-card d-brand">
      <div>
        <h1>📐 Diagrama UML 3D · Método Plantilla</h1>
        <p>Sincronizado en tiempo real con el escenario 3D (:5173)</p>
      </div>
      <span id="livePill" class="live-pill"><span class="live-dot"></span>Conectando...</span>
    </div>
    <div class="d-card d-controls">
      <button id="panLeft" title="Mover cámara a la izquierda (← / A)">◀</button>
      <button id="panRight" title="Mover cámara a la derecha (→ / D)">▶</button>
      <button id="vAll" class="active">🌐 Vista General</button>
      <button id="vBase">🏛️ Clase Base</button>
      <button id="vChildren">🌿 Clases Hijas</button>
      <button id="vAuto">🔄 Auto-rotar</button>
    </div>
  </div>
  <div class="d-bottom">
    <div class="d-card d-ticker">
      <div class="d-legend">
        <span class="fx">● Plantilla Base (Casa)</span>
        <span class="vr">● Sobrescritura (Subclase)</span>
        <span>· ←→ / Clic der.: mover horizontal</span>
      </div>
      <span id="eventBadge" class="event-badge">⚡ Listo para recibir cambios en vivo</span>
    </div>
  </div>
`;
container.appendChild(hud);

const livePillEl = document.getElementById('livePill') as HTMLElement;
const eventBadgeEl = document.getElementById('eventBadge') as HTMLElement;
const panLeftBtn = document.getElementById('panLeft') as HTMLButtonElement;
const panRightBtn = document.getElementById('panRight') as HTMLButtonElement;
const vAllBtn = document.getElementById('vAll') as HTMLButtonElement;
const vBaseBtn = document.getElementById('vBase') as HTMLButtonElement;
const vChildrenBtn = document.getElementById('vChildren') as HTMLButtonElement;
const vAutoBtn = document.getElementById('vAuto') as HTMLButtonElement;

function setActivePreset(btn: HTMLButtonElement): void {
  [vAllBtn, vBaseBtn, vChildrenBtn].forEach((b) => b.classList.toggle('active', b === btn));
}

function syncAutoBtn(): void {
  vAutoBtn.classList.toggle('active', autoRotate);
}

panLeftBtn.onclick = () => {
  targetLookX = Math.max(-11.5, targetLookX - 3.0);
};

panRightBtn.onclick = () => {
  targetLookX = Math.min(11.5, targetLookX + 3.0);
};

vAllBtn.onclick = () => {
  targetCamTheta = 0;
  targetCamPhi = 1.42;
  targetCamRadius = 21.5;
  targetLookX = 0;
  targetLookY = 1.65;
  setActivePreset(vAllBtn);
};

vBaseBtn.onclick = () => {
  targetCamTheta = 0;
  targetCamPhi = 1.5;
  targetCamRadius = 11.8;
  targetLookX = 0;
  targetLookY = 5.1;
  setActivePreset(vBaseBtn);
};

vChildrenBtn.onclick = () => {
  targetCamTheta = 0;
  targetCamPhi = 1.38;
  targetCamRadius = 17.8;
  targetLookX = 0;
  targetLookY = -1.2;
  setActivePreset(vChildrenBtn);
};

vAutoBtn.onclick = () => {
  autoRotate = !autoRotate;
  syncAutoBtn();
};

/* ===== Real-Time Server-Sent Events Subscription + Initial Fetch ===== */
function connectRealtime(): void {
  // Fetch latest cached state immediately on load
  fetch('/api/state')
    .then((r) => (r.ok ? r.json() : null))
    .then((data: DiagramSyncPayload | null) => {
      if (data && data.plots) {
        applyState(data, false);
      }
    })
    .catch(() => {});

  const es = new EventSource('/api/events');
  es.onopen = () => {
    livePillEl.classList.add('connected');
    livePillEl.innerHTML = '<span class="live-dot"></span>En vivo (:5173 → :5174)';
  };
  es.onmessage = (evt) => {
    try {
      const parsed = JSON.parse(evt.data) as DiagramSyncPayload;
      if (parsed && parsed.plots) {
        applyState(parsed, true);
      }
    } catch {
      // ignore malformed frames
    }
  };
  es.onerror = () => {
    livePillEl.classList.remove('connected');
    livePillEl.innerHTML = '<span class="live-dot"></span>Reconectando...';
  };
}

// Render initial snapshot immediately, then connect SSE
applyState(currentState, false);
connectRealtime();

/* ===== Resize & Animation Loop ===== */
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate(): void {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (autoRotate && dragMode === 'none') {
    targetCamTheta += dt * 0.24;
  }

  // Smooth keyboard horizontal & vertical panning
  const panSpeed = 9.5;
  if (panKeys.has('ArrowLeft') || panKeys.has('KeyA')) {
    targetLookX = Math.max(-11.5, targetLookX - panSpeed * dt);
  }
  if (panKeys.has('ArrowRight') || panKeys.has('KeyD')) {
    targetLookX = Math.min(11.5, targetLookX + panSpeed * dt);
  }
  if (panKeys.has('ArrowUp') || panKeys.has('KeyW')) {
    targetLookY = Math.min(8.5, targetLookY + panSpeed * 0.7 * dt);
  }
  if (panKeys.has('ArrowDown') || panKeys.has('KeyS')) {
    targetLookY = Math.max(-3.0, targetLookY - panSpeed * 0.7 * dt);
  }

  // Smooth camera interpolation
  camTheta += (targetCamTheta - camTheta) * Math.min(1, dt * 6);
  camPhi += (targetCamPhi - camPhi) * Math.min(1, dt * 6);
  camRadius += (targetCamRadius - camRadius) * Math.min(1, dt * 6);
  lookX += (targetLookX - lookX) * Math.min(1, dt * 7);
  lookY += (targetLookY - lookY) * Math.min(1, dt * 7);

  camera.position.set(
    lookX + Math.sin(camTheta) * Math.sin(camPhi) * camRadius,
    lookY + Math.cos(camPhi) * camRadius,
    Math.cos(camTheta) * Math.sin(camPhi) * camRadius
  );
  camera.lookAt(lookX, lookY, 0.2);

  // Subtle floating breath on the base UML card
  baseCardBoost = Math.max(0, baseCardBoost - dt * 1.4);
  baseCard.group.position.y = 5.55 + Math.sin(t * 1.1) * 0.08 + baseCardBoost * 0.35;

  // Rotate the 10-step crystals & pulse active step
  stepCrystals.forEach((c, idx) => {
    c.mesh.rotation.y = t * 1.1 + idx * 0.4;
    c.mesh.rotation.x = Math.sin(t * 0.8 + idx) * 0.25;
    const isActive = idx === currentState.builtCount - 1;
    c.mesh.position.y = isActive ? Math.sin(t * 5) * 0.12 + 0.14 : 0;
  });

  // Gentle levitation + mini house rotation on each child class card
  childNodes.forEach((node, id) => {
    node.popBoost = Math.max(0, node.popBoost - dt * 1.5);
    const isSelected = id === currentState.selectedPlotId;
    const targetZ = node.basePos.z + (isSelected ? 0.55 : 0) + node.popBoost * 0.45;
    const targetY = node.basePos.y + (isSelected ? 0.2 : 0) + Math.sin(t * 1.3 + node.basePos.x) * 0.06;
    node.cardGroup.position.z += (targetZ - node.cardGroup.position.z) * Math.min(1, dt * 7);
    node.cardGroup.position.y += (targetY - node.cardGroup.position.y) * Math.min(1, dt * 7);
    node.totem.group.rotation.y = t * 0.65;
  });

  // Animate inheritance energy pulses
  for (let i = pulses.length - 1; i >= 0; i--) {
    const p = pulses[i];
    p.t += dt * p.speed;
    if (p.t >= 1) {
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      pulses.splice(i, 1);
      continue;
    }
    p.curve.getPointAt(p.t, p.mesh.position);
    p.mesh.rotation.y += dt * 6;
    p.mesh.scale.setScalar(1 + Math.sin(p.t * Math.PI) * 0.45);
  }

  particles.rotation.y = t * 0.025;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
