import './styles.css';
import * as THREE from 'three';
import type {
  CameraMode,
  ColumnStyle,
  DoorController,
  DoorType,
  ExtraKey,
  HouseOverrides,
  HousePlotId,
  HousePlotMeta,
  TemplateBaseConfig,
  WindowTint,
} from './types';
import { CollisionSystem } from './engine/CollisionSystem';
import { SceneManager, FENCE_HALF } from './engine/SceneManager';
import { ConstructionEngine } from './engine/ConstructionEngine';
import { FirstPersonController } from './engine/FirstPersonController';
import { Casa, TEMPLATE_STEPS } from './pattern/CasaBase';
import {
  DEFAULT_BASE_CONFIG,
  DOOR_META,
  EXTRA_META,
  HOUSE_PLOTS,
  ROOF_PALETTE,
  WALL_PALETTE,
  createHouseInstance,
} from './pattern/CasaSubclasses';
import { UIManager } from './ui/UIManager';
import {
  publishDiagramState,
  serializeBaseConfig,
  serializeOverrides,
  type DiagramSyncPayload,
} from './diagram/diagramBridge';

const appEl = document.getElementById('app') as HTMLElement;

/* ===== Core Systems ===== */
const collisions = new CollisionSystem(FENCE_HALF - 0.14);
const sceneManager = new SceneManager(appEl, collisions, HOUSE_PLOTS);

/* ===== 4 Independent House Plots Sharing One Template Base ===== */
interface HousePlotRuntime {
  meta: HousePlotMeta;
  engine: ConstructionEngine;
  overrides: HouseOverrides;
  instance: Casa;
}

const baseConfig: TemplateBaseConfig = { ...DEFAULT_BASE_CONFIG };
const plotRuntimes = new Map<HousePlotId, HousePlotRuntime>();

for (const meta of HOUSE_PLOTS) {
  const plotRoot = sceneManager.createHousePlotRoot(meta);
  const engine = new ConstructionEngine(plotRoot, collisions, meta);
  const overrides = meta.defaultOverrides();
  const instance = createHouseInstance(meta.id, baseConfig, overrides);
  plotRuntimes.set(meta.id, { meta, engine, overrides, instance });
}

function getAllDoors(): DoorController[] {
  const doors: DoorController[] = [];
  plotRuntimes.forEach((rt) => {
    if (rt.engine.activeDoor) doors.push(rt.engine.activeDoor);
  });
  return doors;
}

const player = new FirstPersonController(
  sceneManager.camera,
  sceneManager.renderer.domElement,
  collisions,
  HOUSE_PLOTS,
  getAllDoors
);

/* ===== Global & Individual State ===== */
let selectedPlotId: HousePlotId = 'casa1';
let builtCount = 0;
let isAutoBuilding = true;
let autoTimer = 0.4;
let stepMessage = 'Construyendo las 4 casas secuencialmente desde los cimientos y columnas...';

sceneManager.setSelectedPlotHighlight(selectedPlotId);

function getSelectedRuntime(): HousePlotRuntime {
  return plotRuntimes.get(selectedPlotId)!;
}

function broadcastDiagram(
  eventLabel: string,
  eventScope: DiagramSyncPayload['eventScope'],
  targetPlotId?: HousePlotId
): void {
  const plots = HOUSE_PLOTS.map((meta) => {
    const rt = plotRuntimes.get(meta.id)!;
    return {
      id: meta.id,
      shortLabel: meta.shortLabel,
      name: meta.name,
      emoji: meta.emoji,
      className: meta.className,
      parentClassName: meta.parentClassName,
      overrides: serializeOverrides(rt.overrides),
      effective: {
        colorParedes: rt.instance.colorParedes(),
        colorTecho: rt.instance.colorTecho(),
        puerta: rt.instance.tipoPuerta(),
        extras: rt.instance.extrasActivos(),
      },
    };
  });

  publishDiagramState({
    timestamp: Date.now(),
    eventLabel,
    eventScope,
    targetPlotId,
    builtCount,
    selectedPlotId,
    baseConfig: serializeBaseConfig(baseConfig),
    plots,
  });
}

function syncUI(
  eventLabel = 'Estado actualizado',
  eventScope: DiagramSyncPayload['eventScope'] = 'init',
  targetPlotId?: HousePlotId
): void {
  const selected = getSelectedRuntime();
  ui.sync({
    selectedPlotId,
    builtCount,
    isAutoBuilding,
    stepMessage,
    baseConfig,
    overrides: selected.overrides,
    cameraMode: player.mode,
  });
  broadcastDiagram(eventLabel, eventScope, targetPlotId);
}

/* ===== Global Template Sequence (All 4 Houses Simultaneously) ===== */
function buildNextStepAll(): void {
  if (builtCount >= TEMPLATE_STEPS.length) {
    isAutoBuilding = false;
    syncUI();
    return;
  }

  const stepDef = TEMPLATE_STEPS[builtCount];
  builtCount++;

  let plotIdx = 0;
  plotRuntimes.forEach((rt) => {
    const part = rt.instance.construirPaso(stepDef.key);
    rt.engine.place(stepDef.key, part, {
      delay: plotIdx * 0.08,
      variable: stepDef.variable,
    });
    plotIdx++;
  });

  if (stepDef.key === 'extra') {
    stepMessage =
      '⚡ 10. Hook extra(): cada clase hija agrega solo sus propios extras (chimenea, tragaluz, paneles solares, árboles...).';
  } else {
    stepMessage = stepDef.message;
  }

  if (builtCount >= TEMPLATE_STEPS.length) {
    isAutoBuilding = false;
    window.setTimeout(() => {
      plotRuntimes.forEach((rt) => rt.engine.celebrate());
    }, 650);
  }
  syncUI(`Paso ${builtCount}/10: ${stepDef.label}`, 'build');
}

function resetBuildAll(): void {
  isAutoBuilding = false;
  plotRuntimes.forEach((rt) => rt.engine.clearAll());
  builtCount = 0;
  stepMessage =
    'Pulsa «Construir todas» o «Siguiente» para levantar las 4 casas paso a paso desde sus columnas.';
  syncUI('Obra reiniciada en las 4 casas', 'build');
}

/**
 * Updates a single house runtime cleanly without rebuilding unaffected parts.
 */
function refreshSinglePlot(
  rt: HousePlotRuntime,
  options: {
    doorChanged?: boolean;
    wallColorChanged?: boolean;
    roofColorChanged?: boolean;
    columnsChanged?: boolean;
    windowsChanged?: boolean;
    extrasChanged?: boolean;
    isSubclassChange?: boolean;
  }
): void {
  rt.instance = createHouseInstance(rt.meta.id, baseConfig, rt.overrides);

  if (options.columnsChanged && rt.engine.hasSlot('columnas')) {
    rt.engine.place('columnas', rt.instance.construirPaso('columnas'), { variable: false });
  }

  if (options.windowsChanged && rt.engine.hasSlot('ventanas')) {
    rt.engine.place('ventanas', rt.instance.construirPaso('ventanas'), { variable: false });
  }

  if (options.wallColorChanged) {
    rt.engine.recolorWalls(rt.instance.colorParedes(), Boolean(options.isSubclassChange));
  }

  if (options.roofColorChanged) {
    rt.engine.recolorRoof(rt.instance.colorTecho(), Boolean(options.isSubclassChange));
  }

  if (options.doorChanged && rt.engine.hasSlot('puerta')) {
    rt.engine.place('puerta', rt.instance.construirPaso('puerta'), { variable: true });
  }

  if (options.extrasChanged && builtCount >= TEMPLATE_STEPS.length) {
    rt.engine.place('extra', rt.instance.construirPaso('extra'), { variable: true });
  }
}

/* ===== Wire UI Actions (General Menu vs Individual Menu) ===== */
const ui = new UIManager(appEl, {
  /* --- General Menu: Applies to ALL 4 Houses --- */
  onStartAutoBuildAll() {
    if (builtCount >= TEMPLATE_STEPS.length) {
      resetBuildAll();
      isAutoBuilding = true;
      autoTimer = 0.2;
    } else {
      isAutoBuilding = !isAutoBuilding;
      autoTimer = 0.2;
    }
    syncUI();
  },

  onNextStepAll() {
    isAutoBuilding = false;
    buildNextStepAll();
  },

  onResetBuildAll() {
    resetBuildAll();
  },

  onBaseColumnStyle(style: ColumnStyle) {
    if (baseConfig.estiloColumnas === style) return;
    baseConfig.estiloColumnas = style;
    plotRuntimes.forEach((rt) =>
      refreshSinglePlot(rt, { columnsChanged: true, isSubclassChange: false })
    );
    syncUI(`Menú General · columnas() → ${style}`, 'general');
  },

  onBaseWallColor(hex: number) {
    baseConfig.colorParedes = hex;
    // Updates every house on the map that inherits colorParedes() from Casa!
    plotRuntimes.forEach((rt) => {
      const inheritsWall = rt.overrides.colorParedes === null;
      refreshSinglePlot(rt, { wallColorChanged: inheritsWall, isSubclassChange: false });
    });
    syncUI(`Menú General · Casa.colorParedes() actualizado`, 'general');
  },

  onBaseRoofColor(hex: number) {
    baseConfig.colorTecho = hex;
    // Updates every house on the map that inherits colorTecho() from Casa!
    plotRuntimes.forEach((rt) => {
      const inheritsRoof = rt.overrides.colorTecho === null;
      refreshSinglePlot(rt, { roofColorChanged: inheritsRoof, isSubclassChange: false });
    });
    syncUI(`Menú General · Casa.colorTecho() actualizado`, 'general');
  },

  onBaseWindowTint(tint: WindowTint) {
    if (baseConfig.tonoVentanas === tint) return;
    baseConfig.tonoVentanas = tint;
    plotRuntimes.forEach((rt) =>
      refreshSinglePlot(rt, { windowsChanged: true, isSubclassChange: false })
    );
    syncUI(`Menú General · ventanas() → ${tint}`, 'general');
  },

  /* --- Individual Menu: Applies ONLY to the Selected Child House --- */
  onSelectPlot(id: HousePlotId) {
    selectedPlotId = id;
    sceneManager.setSelectedPlotHighlight(id);
    const rt = getSelectedRuntime();
    syncUI(`Seleccionada ${rt.meta.shortLabel} (${rt.meta.className})`, 'individual', id);
  },

  onVisitSelectedPlot() {
    const rt = getSelectedRuntime();
    player.visitPlot(rt.meta);
    syncUI(`Visitando ${rt.meta.shortLabel} (${rt.meta.className})`, 'individual', rt.meta.id);
  },

  onOverrideDoor(door: DoorType | null) {
    const rt = getSelectedRuntime();
    rt.overrides.puerta = door;
    refreshSinglePlot(rt, { doorChanged: true, isSubclassChange: door !== null });
    syncUI(
      `${rt.meta.className} · puerta() → ${door ? DOOR_META[door].label : 'heredada de Casa'}`,
      'individual',
      rt.meta.id
    );
  },

  onOverrideWallColor(hex: number | null) {
    const rt = getSelectedRuntime();
    rt.overrides.colorParedes = hex;
    refreshSinglePlot(rt, { wallColorChanged: true, isSubclassChange: hex !== null });
    syncUI(
      `${rt.meta.className} · colorParedes() → ${hex ? 'sobrescrito' : 'heredado de Casa'}`,
      'individual',
      rt.meta.id
    );
  },

  onOverrideRoofColor(hex: number | null) {
    const rt = getSelectedRuntime();
    rt.overrides.colorTecho = hex;
    refreshSinglePlot(rt, { roofColorChanged: true, isSubclassChange: hex !== null });
    syncUI(
      `${rt.meta.className} · colorTecho() → ${hex ? 'sobrescrito' : 'heredado de Casa'}`,
      'individual',
      rt.meta.id
    );
  },

  onToggleExtra(extra: ExtraKey) {
    const rt = getSelectedRuntime();
    const added = !rt.overrides.extras.has(extra);
    if (!added) {
      rt.overrides.extras.delete(extra);
    } else {
      rt.overrides.extras.add(extra);
    }
    if (builtCount >= TEMPLATE_STEPS.length) {
      refreshSinglePlot(rt, { extrasChanged: true, isSubclassChange: true });
    } else {
      rt.instance = createHouseInstance(rt.meta.id, baseConfig, rt.overrides);
    }
    syncUI(
      `${rt.meta.className} · extra() ${added ? '+' : '-'} ${EXTRA_META[extra].label}`,
      'individual',
      rt.meta.id
    );
  },

  onRandomizeSelectedHouse() {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const rt = getSelectedRuntime();
    const doorKeys = Object.keys(DOOR_META) as DoorType[];
    const extraKeys = Object.keys(EXTRA_META) as ExtraKey[];

    rt.overrides.puerta = pick(doorKeys);
    rt.overrides.colorParedes = pick(WALL_PALETTE).hex;
    rt.overrides.colorTecho = pick(ROOF_PALETTE).hex;
    rt.overrides.extras = new Set(extraKeys.filter(() => Math.random() < 0.55));

    refreshSinglePlot(rt, {
      doorChanged: true,
      wallColorChanged: true,
      roofColorChanged: true,
      extrasChanged: true,
      isSubclassChange: true,
    });
    syncUI(`${rt.meta.className} · overrides aleatorios`, 'individual', rt.meta.id);
  },

  onResetSelectedHouse() {
    const rt = getSelectedRuntime();
    rt.overrides = rt.meta.defaultOverrides();
    refreshSinglePlot(rt, {
      doorChanged: true,
      wallColorChanged: true,
      roofColorChanged: true,
      extrasChanged: true,
      isSubclassChange: true,
    });
    syncUI(`${rt.meta.className} · restaurada a su diseño base`, 'individual', rt.meta.id);
  },

  onSetCameraMode(mode: CameraMode) {
    player.setMode(mode);
    syncUI();
  },

  onResetPlayer() {
    player.resetPosition();
  },

  onToggleDoor() {
    player.toggleNearestDoor();
  },
});

syncUI();

/* ===== Main Animation Loop ===== */
const clock = new THREE.Clock();

function animate(): void {
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (isAutoBuilding && builtCount < TEMPLATE_STEPS.length) {
    autoTimer -= dt;
    if (autoTimer <= 0) {
      buildNextStepAll();
      autoTimer = 0.85;
    }
  }

  sceneManager.update(dt, elapsed);
  plotRuntimes.forEach((rt) => rt.engine.update(dt, elapsed));
  const status = player.update(dt);
  ui.updatePlayerBadge(status.insidePlot, status.nearDoor, status.doorOpen);

  sceneManager.render();
  requestAnimationFrame(animate);
}

animate();
