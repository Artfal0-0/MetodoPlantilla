import './uml2d.css';
import { TEMPLATE_STEPS } from '../pattern/CasaBase';
import {
  COLUMN_META,
  DEFAULT_BASE_CONFIG,
  DOOR_META,
  HOUSE_PLOTS,
  WINDOW_META,
  hexString,
} from '../pattern/CasaSubclasses';
import type { DiagramSyncPayload, SerializedHousePlotState } from '../diagram/diagramBridge';

function createDefaultSnapshot(): DiagramSyncPayload {
  return {
    timestamp: Date.now(),
    eventLabel: 'Esperando cambios desde :5173...',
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

const app = document.getElementById('uml-app') as HTMLElement;
app.innerHTML = `
  <header class="uml-topbar">
    <div class="uml-title">
      <span>Diagrama UML · Método Plantilla</span>
      <span id="livePill" class="live-pill"><span class="live-dot"></span>Conectando...</span>
    </div>
    <div id="eventBadge" class="event-badge">⚡ Listo</div>
  </header>
  <main id="umlStage" class="uml-stage"></main>
`;

const livePillEl = document.getElementById('livePill') as HTMLElement;
const eventBadgeEl = document.getElementById('eventBadge') as HTMLElement;
const stageEl = document.getElementById('umlStage') as HTMLElement;

function renderChildBox(plot: SerializedHousePlotState, isSelected: boolean): string {
  const methods: string[] = [];

  if (plot.overrides.colorParedes !== null) {
    const h = hexString(plot.overrides.colorParedes);
    methods.push(
      `<div class="uml-method">+ colorParedes() <span class="swatch-dot" style="background:${h}"></span> ${h}</div>`
    );
  }
  if (plot.overrides.colorTecho !== null) {
    const h = hexString(plot.overrides.colorTecho);
    methods.push(
      `<div class="uml-method">+ colorTecho() <span class="swatch-dot" style="background:${h}"></span> ${h}</div>`
    );
  }
  if (plot.overrides.puerta !== null) {
    methods.push(
      `<div class="uml-method">+ puerta() → ${DOOR_META[plot.overrides.puerta].method}()</div>`
    );
  }
  if (plot.overrides.extras.length > 0) {
    methods.push(
      `<div class="uml-method">+ extra() → ${plot.overrides.extras.map((e) => `${e}()`).join(', ')}</div>`
    );
  }

  const methodsHtml =
    methods.length > 0
      ? methods.join('')
      : `<div class="muted-note">// hereda todo de Casa</div>`;

  return `
    <div class="uml-box ${isSelected ? 'selected' : ''}">
      <div class="uml-head">${plot.className}</div>
      <div class="uml-comp">
        <div class="uml-attr muted-note">${plot.shortLabel} · ${plot.name}</div>
      </div>
      <div class="uml-comp">
        ${methodsHtml}
      </div>
    </div>
  `;
}

function renderDiagram(state: DiagramSyncPayload): void {
  const colLabel =
    COLUMN_META[state.baseConfig.estiloColumnas]?.label ?? state.baseConfig.estiloColumnas;
  const winLabel =
    WINDOW_META[state.baseConfig.tonoVentanas]?.label ?? state.baseConfig.tonoVentanas;
  const wallHex = hexString(state.baseConfig.colorParedes);
  const roofHex = hexString(state.baseConfig.colorTecho);

  const noteLines = TEMPLATE_STEPS.map((st, idx) => {
    const cls =
      idx === state.builtCount - 1
        ? 'note-line act'
        : idx < state.builtCount
          ? 'note-line done'
          : 'note-line pending';
    return `<div class="${cls}">${st.label};</div>`;
  }).join('');

  const stepClass = (idx: number) =>
    idx === state.builtCount - 1 ? 'active-step' : '';

  stageEl.innerHTML = `
    <div class="uml-top-row">
      <div class="uml-box abstract-box">
        <div class="uml-head abstract">
          <span class="uml-stereo">«abstract»</span>
          Casa
        </div>
        <div class="uml-comp">
          <div class="uml-attr">+ estiloColumnas: ${colLabel}</div>
          <div class="uml-attr">+ colorParedes: <span class="swatch-dot" style="background:${wallHex}"></span> ${wallHex}</div>
          <div class="uml-attr">+ colorTecho: <span class="swatch-dot" style="background:${roofHex}"></span> ${roofHex}</div>
          <div class="uml-attr">+ tonoVentanas: ${winLabel}</div>
        </div>
        <div class="uml-comp">
          <div class="uml-method">+ construir()</div>
          <div class="uml-method ${stepClass(0)}">+ cimientos()</div>
          <div class="uml-method ${stepClass(1)}">+ columnas()</div>
          <div class="uml-method ${stepClass(2)}">+ paredes()</div>
          <div class="uml-method ${stepClass(6)}">+ ventanas()</div>
          <div class="uml-method abstract-m ${stepClass(7)}">+ puerta()</div>
          <div class="uml-method ${stepClass(8)}">+ techo()</div>
          <div class="uml-method abstract-m ${stepClass(9)}">+ extra()</div>
        </div>
      </div>

      <div class="note-connector"></div>

      <div class="uml-note">
        ${noteLines}
      </div>
    </div>

    <svg class="uml-tree" viewBox="0 0 1000 54" preserveAspectRatio="none" aria-hidden="true">
      <!-- Hollow UML generalization triangle pointing up to Casa -->
      <polygon points="500,2 490,18 510,18" fill="#232428" stroke="#9ca3af" stroke-width="2" />
      <line x1="500" y1="18" x2="500" y2="30" stroke="#9ca3af" stroke-width="2" />
      <!-- Horizontal distribution bar across the 4 child columns -->
      <line x1="120" y1="30" x2="880" y2="30" stroke="#9ca3af" stroke-width="2" />
      <line x1="120" y1="30" x2="120" y2="54" stroke="#9ca3af" stroke-width="2" />
      <line x1="373" y1="30" x2="373" y2="54" stroke="#9ca3af" stroke-width="2" />
      <line x1="627" y1="30" x2="627" y2="54" stroke="#9ca3af" stroke-width="2" />
      <line x1="880" y1="30" x2="880" y2="54" stroke="#9ca3af" stroke-width="2" />
    </svg>

    <div class="uml-children-row">
      ${state.plots
        .map((p) => renderChildBox(p, p.id === state.selectedPlotId))
        .join('')}
    </div>
  `;

  eventBadgeEl.textContent = `⚡ ${state.eventLabel}`;
}

function connectRealtime(): void {
  fetch('/api/state')
    .then((r) => (r.ok ? r.json() : null))
    .then((data: DiagramSyncPayload | null) => {
      if (data && data.plots) {
        renderDiagram(data);
      }
    })
    .catch(() => {});

  const es = new EventSource('/api/events');
  es.onopen = () => {
    livePillEl.classList.add('connected');
    livePillEl.innerHTML = '<span class="live-dot"></span>En vivo (:5173 → :5175)';
  };
  es.onmessage = (evt) => {
    try {
      const parsed = JSON.parse(evt.data) as DiagramSyncPayload;
      if (parsed && parsed.plots) {
        renderDiagram(parsed);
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

renderDiagram(createDefaultSnapshot());
connectRealtime();
