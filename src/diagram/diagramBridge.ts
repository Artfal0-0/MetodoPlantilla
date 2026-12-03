import type {
  ColumnStyle,
  DoorType,
  ExtraKey,
  HouseOverrides,
  HousePlotId,
  TemplateBaseConfig,
  WindowTint,
} from '../types';

export interface SerializedHousePlotState {
  id: HousePlotId;
  shortLabel: string;
  name: string;
  emoji: string;
  className: string;
  parentClassName: string;
  overrides: {
    colorParedes: number | null;
    colorTecho: number | null;
    puerta: DoorType | null;
    extras: ExtraKey[];
  };
  effective: {
    colorParedes: number;
    colorTecho: number;
    puerta: DoorType;
    extras: ExtraKey[];
  };
}

export interface DiagramSyncPayload {
  timestamp: number;
  eventLabel: string;
  eventScope: 'general' | 'individual' | 'build' | 'init';
  targetPlotId?: HousePlotId;
  builtCount: number;
  selectedPlotId: HousePlotId;
  baseConfig: {
    colorParedes: number;
    colorTecho: number;
    estiloColumnas: ColumnStyle;
    tonoVentanas: WindowTint;
  };
  plots: SerializedHousePlotState[];
}

function getDiagramServerUrls(): string[] {
  const host =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'localhost';
  return [`http://${host}:5174`, `http://${host}:5175`];
}

let pendingTimer: number | null = null;
let retryTimer: number | null = null;
let latestPayload: DiagramSyncPayload | null = null;

function postNow(payload: DiagramSyncPayload): void {
  const body = JSON.stringify(payload);
  Promise.allSettled(
    getDiagramServerUrls().map((url) =>
      fetch(`${url}/api/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      })
    )
  ).then((results) => {
    const anyFailed = results.some((r) => r.status === 'rejected');
    if (!anyFailed && retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    } else if (anyFailed && retryTimer === null) {
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        if (latestPayload) postNow(latestPayload);
      }, 2500);
    }
  });
}

/**
 * Fire-and-forget state publisher from the 4-house app (:5173) to the 3D Diagram app (:5174).
 * Works across both localhost and 127.0.0.1 and automatically syncs if :5174 starts later.
 */
export function publishDiagramState(payload: DiagramSyncPayload): void {
  latestPayload = payload;
  if (pendingTimer !== null) {
    window.clearTimeout(pendingTimer);
  }
  pendingTimer = window.setTimeout(() => {
    pendingTimer = null;
    if (!latestPayload) return;
    postNow(latestPayload);
  }, 20);
}

export function serializeOverrides(ov: HouseOverrides): SerializedHousePlotState['overrides'] {
  return {
    colorParedes: ov.colorParedes,
    colorTecho: ov.colorTecho,
    puerta: ov.puerta,
    extras: Array.from(ov.extras),
  };
}

export function serializeBaseConfig(cfg: TemplateBaseConfig): DiagramSyncPayload['baseConfig'] {
  return {
    colorParedes: cfg.colorParedes,
    colorTecho: cfg.colorTecho,
    estiloColumnas: cfg.estiloColumnas,
    tonoVentanas: cfg.tonoVentanas,
  };
}
