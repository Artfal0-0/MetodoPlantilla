import type {
  CameraMode,
  ColumnStyle,
  DoorType,
  ExtraKey,
  HouseOverrides,
  HousePlotId,
  HousePlotMeta,
  TemplateBaseConfig,
  WindowTint,
} from '../types';
import { TEMPLATE_STEPS } from '../pattern/CasaBase';
import {
  COLUMN_META,
  DOOR_META,
  EXTRA_META,
  HOUSE_PLOTS,
  ROOF_PALETTE,
  WALL_PALETTE,
  WINDOW_META,
  generateSubclassCode,
  hexString,
} from '../pattern/CasaSubclasses';

export interface UIActions {
  onSelectPlot: (id: HousePlotId) => void;
  onVisitSelectedPlot: () => void;
  onStartAutoBuildAll: () => void;
  onNextStepAll: () => void;
  onResetBuildAll: () => void;
  onBaseWallColor: (hex: number) => void;
  onBaseRoofColor: (hex: number) => void;
  onBaseColumnStyle: (style: ColumnStyle) => void;
  onBaseWindowTint: (tint: WindowTint) => void;
  onOverrideWallColor: (hex: number | null) => void;
  onOverrideRoofColor: (hex: number | null) => void;
  onOverrideDoor: (door: DoorType | null) => void;
  onToggleExtra: (extra: ExtraKey) => void;
  onRandomizeSelectedHouse: () => void;
  onResetSelectedHouse: () => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onResetPlayer: () => void;
  onToggleDoor: () => void;
}

export interface UIStateSnapshot {
  selectedPlotId: HousePlotId;
  builtCount: number;
  isAutoBuilding: boolean;
  stepMessage: string;
  baseConfig: TemplateBaseConfig;
  overrides: HouseOverrides;
  cameraMode: CameraMode;
}

export class UIManager {
  private readonly root: HTMLElement;
  private readonly actions: UIActions;
  private panelsHidden = false;

  private plotButtons = new Map<HousePlotId, HTMLButtonElement>();
  private stepLines: HTMLElement[] = [];
  private subCodeEl!: HTMLElement;
  private stepMsgEl!: HTMLElement;
  private subclassMetaEl!: HTMLElement;
  private statusPillEl!: HTMLElement;
  private autoBtnEl!: HTMLButtonElement;
  private fpsBtnEl!: HTMLButtonElement;
  private orbitBtnEl!: HTMLButtonElement;
  private toggleHudBtnEl!: HTMLButtonElement;

  private baseWallBtns: { hex: number; el: HTMLButtonElement }[] = [];
  private baseRoofBtns: { hex: number; el: HTMLButtonElement }[] = [];
  private baseColBtns = new Map<ColumnStyle, HTMLButtonElement>();
  private baseWinBtns = new Map<WindowTint, HTMLButtonElement>();

  private subWallInheritBtn!: HTMLButtonElement;
  private subWallBtns: { hex: number; el: HTMLButtonElement }[] = [];
  private subRoofInheritBtn!: HTMLButtonElement;
  private subRoofBtns: { hex: number; el: HTMLButtonElement }[] = [];
  private subDoorBtns = new Map<DoorType | 'inherit', HTMLButtonElement>();
  private subExtraBtns = new Map<ExtraKey, HTMLButtonElement>();

  private lastCodeText = '';

  constructor(container: HTMLElement, actions: UIActions) {
    this.root = document.createElement('div');
    this.root.className = 'hud';
    this.actions = actions;
    container.appendChild(this.root);
    this.buildDOM();
  }

  private makeBtn(
    label: string,
    onClick: () => void,
    className = ''
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    if (className) btn.className = className;
    btn.addEventListener('click', () => {
      btn.blur();
      onClick();
    });
    return btn;
  }

  private buildDOM(): void {
    /* ===== 1. CLEAN SINGLE-ROW TOP BAR ===== */
    const topbar = document.createElement('div');
    topbar.className = 'topbar';

    const brand = document.createElement('div');
    brand.className = 'card brand-card hud-interactive';
    brand.innerHTML = `
      <div>
        <h1 class="brand-title">🏠 Método Plantilla 3D · 4 Casas</h1>
        <p class="brand-sub">Plantilla común (Casa) + 4 clases hijas Low-Poly</p>
      </div>
    `;
    topbar.appendChild(brand);

    const utilBar = document.createElement('div');
    utilBar.className = 'card utility-bar hud-interactive';
    this.fpsBtnEl = this.makeBtn('🚶 1ra Persona', () => this.actions.onSetCameraMode('fps'));
    this.orbitBtnEl = this.makeBtn('🛸 Órbita', () => this.actions.onSetCameraMode('orbit'));
    const resetPosBtn = this.makeBtn('📍 Plaza', () => this.actions.onResetPlayer(), 'subtle');
    resetPosBtn.title = 'Volver a la vista general de las 4 casas';
    this.toggleHudBtnEl = this.makeBtn(
      '👁️ Paneles',
      () => {
        this.panelsHidden = !this.panelsHidden;
        document.body.classList.toggle('panels-hidden', this.panelsHidden);
        this.toggleHudBtnEl.textContent = this.panelsHidden ? '👁️ Mostrar' : '👁️ Paneles';
      },
      'subtle'
    );

    utilBar.append(this.fpsBtnEl, this.orbitBtnEl, resetPosBtn, this.toggleHudBtnEl);
    topbar.appendChild(utilBar);
    this.root.appendChild(topbar);

    /* ===== 2. MIDDLE WORKSPACE: LEFT SPLIT MENUS + RIGHT CODE PANEL ===== */
    const hudMid = document.createElement('div');
    hudMid.className = 'hud-mid';

    const leftStack = document.createElement('aside');
    leftStack.className = 'left-stack hud-interactive';

    // --- MENU GENERAL: ALL 4 HOUSES (class Casa) ---
    const tplCard = document.createElement('section');
    tplCard.className = 'card section-card template-sec';
    tplCard.innerHTML = `
      <div class="sec-head">
        <h2 class="sec-title">Menú General · Todas</h2>
        <span class="sec-badge fx">class Casa</span>
      </div>
      <p class="sec-desc">Aplica a las <b>4 casas</b> a la vez. Cambia lo compartido en la plantilla base.</p>
    `;

    // Global build controls
    const seqGroup = document.createElement('div');
    seqGroup.className = 'ctrl-group';
    seqGroup.innerHTML = `<div class="ctrl-label fx"><span>Construcción global</span><code>construir()</code></div>`;
    const seqRow = document.createElement('div');
    seqRow.className = 'btn-row';
    this.autoBtnEl = this.makeBtn('▶ Construir todas', () => this.actions.onStartAutoBuildAll(), 'primary-go');
    const nextBtn = this.makeBtn('⏭ Siguiente', () => this.actions.onNextStepAll());
    const resetBtn = this.makeBtn('↺ Reiniciar', () => this.actions.onResetBuildAll(), 'subtle');
    seqRow.append(this.autoBtnEl, nextBtn, resetBtn);
    seqGroup.appendChild(seqRow);
    tplCard.appendChild(seqGroup);

    // Base Column style (all 4 houses)
    const colGroup = document.createElement('div');
    colGroup.className = 'ctrl-group';
    colGroup.innerHTML = `<div class="ctrl-label fx"><span>Columnas (todas)</span><code>columnas()</code></div>`;
    const colRow = document.createElement('div');
    colRow.className = 'btn-row';
    (Object.keys(COLUMN_META) as ColumnStyle[]).forEach((style) => {
      const m = COLUMN_META[style];
      const b = this.makeBtn(`${m.emoji} ${m.label}`, () => this.actions.onBaseColumnStyle(style));
      this.baseColBtns.set(style, b);
      colRow.appendChild(b);
    });
    colGroup.appendChild(colRow);
    tplCard.appendChild(colGroup);

    // Base Wall Color (all houses that inherit)
    const bWallGroup = document.createElement('div');
    bWallGroup.className = 'ctrl-group';
    bWallGroup.innerHTML = `<div class="ctrl-label fx"><span>Pared base</span><code>Casa.colorParedes()</code></div>`;
    const bWallRow = document.createElement('div');
    bWallRow.className = 'btn-row';
    for (const c of WALL_PALETTE) {
      const sw = this.makeBtn('', () => this.actions.onBaseWallColor(c.hex), 'swatch');
      sw.style.background = hexString(c.hex);
      sw.title = `Base para todas: ${c.name}`;
      this.baseWallBtns.push({ hex: c.hex, el: sw });
      bWallRow.appendChild(sw);
    }
    bWallGroup.appendChild(bWallRow);
    tplCard.appendChild(bWallGroup);

    // Base Roof Color (all houses that inherit)
    const bRoofGroup = document.createElement('div');
    bRoofGroup.className = 'ctrl-group';
    bRoofGroup.innerHTML = `<div class="ctrl-label fx"><span>Techo base</span><code>Casa.colorTecho()</code></div>`;
    const bRoofRow = document.createElement('div');
    bRoofRow.className = 'btn-row';
    for (const c of ROOF_PALETTE) {
      const sw = this.makeBtn('', () => this.actions.onBaseRoofColor(c.hex), 'swatch');
      sw.style.background = hexString(c.hex);
      sw.title = `Base para todas: ${c.name}`;
      this.baseRoofBtns.push({ hex: c.hex, el: sw });
      bRoofRow.appendChild(sw);
    }
    bRoofGroup.appendChild(bRoofRow);
    tplCard.appendChild(bRoofGroup);

    // Base Window Tint (all 4 houses)
    const winGroup = document.createElement('div');
    winGroup.className = 'ctrl-group';
    winGroup.innerHTML = `<div class="ctrl-label fx"><span>Vidrio ventanas</span><code>ventanas()</code></div>`;
    const winRow = document.createElement('div');
    winRow.className = 'btn-row';
    (Object.keys(WINDOW_META) as WindowTint[]).forEach((tint) => {
      const m = WINDOW_META[tint];
      const b = this.makeBtn(`${m.emoji} ${m.label}`, () => this.actions.onBaseWindowTint(tint));
      this.baseWinBtns.set(tint, b);
      winRow.appendChild(b);
    });
    winGroup.appendChild(winRow);
    tplCard.appendChild(winGroup);

    leftStack.appendChild(tplCard);

    // --- MENU INDIVIDUAL: SELECT ONE OF THE 4 HOUSES & EDIT ITS CHILD CLASS ---
    const subCard = document.createElement('section');
    subCard.className = 'card section-card subclass-sec';
    subCard.innerHTML = `
      <div class="sec-head">
        <h2 class="sec-title">Menú Individual</h2>
        <span class="sec-badge vr">Clases Hijas</span>
      </div>
      <p class="sec-desc">Elige una de las 4 casas del mapa para sobrescribir solo lo de su clase hija.</p>
    `;

    // Selector of the 4 houses right inside the Individual Menu!
    const selectorGrid = document.createElement('div');
    selectorGrid.className = 'plot-selector';
    for (const p of HOUSE_PLOTS) {
      const btn = this.makeBtn(`${p.emoji} ${p.shortLabel} · ${p.name}`, () =>
        this.actions.onSelectPlot(p.id)
      );
      btn.title = `${p.className}: ${p.tagline}`;
      this.plotButtons.set(p.id, btn);
      selectorGrid.appendChild(btn);
    }
    subCard.appendChild(selectorGrid);

    const visitRow = document.createElement('div');
    visitRow.className = 'visit-row';
    this.subclassMetaEl = document.createElement('span');
    this.subclassMetaEl.style.fontSize = '11.5px';
    this.subclassMetaEl.style.color = '#ffd4a3';
    this.subclassMetaEl.style.fontWeight = '700';
    const visitBtn = this.makeBtn('🚶 Ir frente a esta', () => this.actions.onVisitSelectedPlot(), 'subtle');
    visitRow.append(this.subclassMetaEl, visitBtn);
    subCard.appendChild(visitRow);

    // Door Override for selected house
    const doorGroup = document.createElement('div');
    doorGroup.className = 'ctrl-group';
    doorGroup.innerHTML = `<div class="ctrl-label vr"><span>Puerta propia</span><code>puerta()</code></div>`;
    const doorRow = document.createElement('div');
    doorRow.className = 'btn-row';
    const inheritDoorBtn = this.makeBtn('Heredar', () => this.actions.onOverrideDoor(null));
    this.subDoorBtns.set('inherit', inheritDoorBtn);
    doorRow.appendChild(inheritDoorBtn);

    (Object.keys(DOOR_META) as DoorType[]).forEach((dt) => {
      const m = DOOR_META[dt];
      const b = this.makeBtn(`${m.emoji} ${m.label}`, () => this.actions.onOverrideDoor(dt));
      this.subDoorBtns.set(dt, b);
      doorRow.appendChild(b);
    });
    doorGroup.appendChild(doorRow);
    subCard.appendChild(doorGroup);

    // Wall color override
    const sWallGroup = document.createElement('div');
    sWallGroup.className = 'ctrl-group';
    sWallGroup.innerHTML = `<div class="ctrl-label vr"><span>Pared propia</span><code>colorParedes()</code></div>`;
    const sWallRow = document.createElement('div');
    sWallRow.className = 'btn-row';
    this.subWallInheritBtn = this.makeBtn('Heredar', () => this.actions.onOverrideWallColor(null));
    sWallRow.appendChild(this.subWallInheritBtn);
    for (const c of WALL_PALETTE) {
      const sw = this.makeBtn('', () => this.actions.onOverrideWallColor(c.hex), 'swatch');
      sw.style.background = hexString(c.hex);
      sw.title = `Propio: ${c.name}`;
      this.subWallBtns.push({ hex: c.hex, el: sw });
      sWallRow.appendChild(sw);
    }
    sWallGroup.appendChild(sWallRow);
    subCard.appendChild(sWallGroup);

    // Roof color override
    const sRoofGroup = document.createElement('div');
    sRoofGroup.className = 'ctrl-group';
    sRoofGroup.innerHTML = `<div class="ctrl-label vr"><span>Techo propio</span><code>colorTecho()</code></div>`;
    const sRoofRow = document.createElement('div');
    sRoofRow.className = 'btn-row';
    this.subRoofInheritBtn = this.makeBtn('Heredar', () => this.actions.onOverrideRoofColor(null));
    sRoofRow.appendChild(this.subRoofInheritBtn);
    for (const c of ROOF_PALETTE) {
      const sw = this.makeBtn('', () => this.actions.onOverrideRoofColor(c.hex), 'swatch');
      sw.style.background = hexString(c.hex);
      sw.title = `Propio: ${c.name}`;
      this.subRoofBtns.push({ hex: c.hex, el: sw });
      sRoofRow.appendChild(sw);
    }
    sRoofGroup.appendChild(sRoofRow);
    subCard.appendChild(sRoofGroup);

    // Extras hook
    const exGroup = document.createElement('div');
    exGroup.className = 'ctrl-group';
    exGroup.innerHTML = `<div class="ctrl-label vr"><span>Extras propios</span><code>extra()</code></div>`;
    const exRow = document.createElement('div');
    exRow.className = 'btn-row';
    (Object.keys(EXTRA_META) as ExtraKey[]).forEach((ek) => {
      const m = EXTRA_META[ek];
      const b = this.makeBtn(`${m.emoji} ${m.label}`, () => this.actions.onToggleExtra(ek));
      this.subExtraBtns.set(ek, b);
      exRow.appendChild(b);
    });
    exGroup.appendChild(exRow);
    subCard.appendChild(exGroup);

    // Subclass quick utilities
    const actGroup = document.createElement('div');
    actGroup.className = 'ctrl-group';
    const actRow = document.createElement('div');
    actRow.className = 'btn-row';
    actRow.append(
      this.makeBtn('🎲 Aleatorio', () => this.actions.onRandomizeSelectedHouse()),
      this.makeBtn('↺ Restaurar', () => this.actions.onResetSelectedHouse(), 'subtle')
    );
    actGroup.appendChild(actRow);
    subCard.appendChild(actGroup);

    leftStack.appendChild(subCard);
    hudMid.appendChild(leftStack);

    /* ===== 3. RIGHT PANEL: LIVE CODE INSPECTOR ===== */
    const rightPanel = document.createElement('aside');
    rightPanel.className = 'card right-panel hud-interactive';
    rightPanel.innerHTML = `
      <h2>Esqueleto (Método Plantilla)</h2>
      <div class="legend">
        <span class="f">▍Fijo: las 4 casas</span>
        <span class="v">▍Variable / Hook</span>
      </div>
    `;

    const tplPre = document.createElement('pre');
    tplPre.className = 'tpl-code';
    const headerDiv = document.createElement('div');
    headerDiv.style.opacity = '0.7';
    headerDiv.textContent = 'construir() { // igual en las 4';
    tplPre.appendChild(headerDiv);

    this.stepLines = TEMPLATE_STEPS.map((st) => {
      const div = document.createElement('div');
      div.className = `ln ${st.variable ? 'vr' : 'fx'}`;
      const tag = st.isHook ? '⚡ hook' : st.variable ? '⚡ cambia' : 'fijo';
      div.innerHTML = `  <b>${st.label}</b>;<i> // ${tag}</i>`;
      tplPre.appendChild(div);
      return div;
    });

    const footerDiv = document.createElement('div');
    footerDiv.style.opacity = '0.7';
    footerDiv.textContent = '}';
    tplPre.appendChild(footerDiv);
    rightPanel.appendChild(tplPre);

    this.subCodeEl = document.createElement('pre');
    this.subCodeEl.className = 'sub-code';
    rightPanel.appendChild(this.subCodeEl);

    this.stepMsgEl = document.createElement('p');
    this.stepMsgEl.className = 'step-msg';
    rightPanel.appendChild(this.stepMsgEl);

    hudMid.appendChild(rightPanel);
    this.root.appendChild(hudMid);

    /* ===== 4. BOTTOM CONTROLS HINT ===== */
    const bottomWrap = document.createElement('div');
    bottomWrap.className = 'bottom-wrap';
    const bottom = document.createElement('div');
    bottom.className = 'card bottom-bar hud-interactive';
    bottom.innerHTML = `
      <span><span class="kbd">↑↓←→</span> / <span class="kbd">WASD</span> mover</span>
      <span><span class="kbd">Espacio</span> saltar</span>
      <span><span class="kbd">Arrastrar</span> mirar</span>
      <span><span class="kbd">E</span> puerta</span>
    `;
    this.statusPillEl = document.createElement('span');
    this.statusPillEl.className = 'status-pill';
    this.statusPillEl.textContent = '🌿 Plaza (4 casas)';
    this.statusPillEl.style.cursor = 'pointer';
    this.statusPillEl.title = 'Clic para abrir/cerrar la puerta más cercana';
    this.statusPillEl.addEventListener('click', () => this.actions.onToggleDoor());
    bottom.appendChild(this.statusPillEl);
    bottomWrap.appendChild(bottom);
    this.root.appendChild(bottomWrap);
  }

  public sync(state: UIStateSnapshot): void {
    const plotMeta = HOUSE_PLOTS.find((p) => p.id === state.selectedPlotId) ?? HOUSE_PLOTS[0];

    // Individual plot selector buttons
    this.plotButtons.forEach((btn, id) => {
      btn.classList.toggle('active-vr', id === state.selectedPlotId);
    });

    this.subclassMetaEl.textContent = `Editando: ${plotMeta.className}`;

    // Camera mode buttons
    this.fpsBtnEl.classList.toggle('active-fx', state.cameraMode === 'fps');
    this.orbitBtnEl.classList.toggle('active-fx', state.cameraMode === 'orbit');

    // Auto build button state
    this.autoBtnEl.textContent = state.isAutoBuilding ? '⏸ Pausar' : '▶ Construir todas';

    // General Menu active indicators (cyan)
    this.baseColBtns.forEach((btn, style) => {
      btn.classList.toggle('active-fx', style === state.baseConfig.estiloColumnas);
    });
    this.baseWinBtns.forEach((btn, tint) => {
      btn.classList.toggle('active-fx', tint === state.baseConfig.tonoVentanas);
    });
    for (const item of this.baseWallBtns) {
      item.el.classList.toggle('active-fx', item.hex === state.baseConfig.colorParedes);
    }
    for (const item of this.baseRoofBtns) {
      item.el.classList.toggle('active-fx', item.hex === state.baseConfig.colorTecho);
    }

    // Individual Menu active indicators (amber)
    this.subDoorBtns.forEach((btn, key) => {
      const isActive =
        key === 'inherit' ? state.overrides.puerta === null : state.overrides.puerta === key;
      btn.classList.toggle('active-vr', isActive);
    });

    this.subWallInheritBtn.classList.toggle('active-vr', state.overrides.colorParedes === null);
    for (const item of this.subWallBtns) {
      item.el.classList.toggle('active-vr', state.overrides.colorParedes === item.hex);
    }

    this.subRoofInheritBtn.classList.toggle('active-vr', state.overrides.colorTecho === null);
    for (const item of this.subRoofBtns) {
      item.el.classList.toggle('active-vr', state.overrides.colorTecho === item.hex);
    }

    this.subExtraBtns.forEach((btn, key) => {
      btn.classList.toggle('active-vr', state.overrides.extras.has(key));
    });

    // Template Method step highlights
    this.stepLines.forEach((el, idx) => {
      el.classList.toggle('done', idx < state.builtCount);
      el.classList.toggle('act', idx === state.builtCount - 1);
    });

    // Subclass live code preview for the selected house
    const nextCode = generateSubclassCode(plotMeta, state.overrides);
    if (nextCode !== this.lastCodeText) {
      this.lastCodeText = nextCode;
      this.subCodeEl.textContent = nextCode;
      this.subCodeEl.classList.remove('flash');
      void this.subCodeEl.offsetWidth;
      this.subCodeEl.classList.add('flash');
    }

    // Pedagogical message
    const allDone = state.builtCount >= TEMPLATE_STEPS.length;
    this.stepMsgEl.className = allDone ? 'step-msg win' : 'step-msg';
    this.stepMsgEl.textContent = allDone
      ? '🚀 ¡4 casas distintas con la MISMA plantilla! Prueba cambiar algo en el Menú General (cambia todas) vs el Menú Individual (solo la casa elegida), ¡y entra a explorar cualquiera!'
      : state.stepMessage;
  }

  public updatePlayerBadge(
    insidePlot: HousePlotMeta | null,
    nearDoor: boolean,
    doorOpen: boolean
  ): void {
    this.statusPillEl.classList.toggle('inside', insidePlot !== null);
    if (insidePlot) {
      this.statusPillEl.textContent = `🏠 Dentro de ${insidePlot.shortLabel} (${insidePlot.name})`;
    } else if (nearDoor) {
      this.statusPillEl.textContent = doorOpen ? '🚪 Puerta abierta · ¡Entra!' : '🚪 Pulsa E para abrir';
    } else {
      this.statusPillEl.textContent = '🌿 Plaza (4 casas)';
    }
  }
}
