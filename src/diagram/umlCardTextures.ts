import * as THREE from 'three';
import { TEMPLATE_STEPS } from '../pattern/CasaBase';
import {
  COLUMN_META,
  DOOR_META,
  EXTRA_META,
  WINDOW_META,
  hexString,
} from '../pattern/CasaSubclasses';
import type { DiagramSyncPayload, SerializedHousePlotState } from './diagramBridge';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export interface LiveCardCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
}

export function createCardCanvas(width: number, height: number): LiveCardCanvas {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { canvas, ctx, texture };
}

/**
 * Renders the crisp high-DPI UML card for the abstract Template Base class (`Casa`).
 */
export function drawBaseClassCard(
  target: LiveCardCanvas,
  state: DiagramSyncPayload
): void {
  const { ctx, canvas, texture } = target;
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  // Dark architectural slate glass background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d1b36');
  bg.addColorStop(1, '#081124');
  roundRect(ctx, 8, 8, W - 16, H - 16, 26);
  ctx.fillStyle = bg;
  ctx.fill();

  // Luminous cyan UML border
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#22d3ee';
  ctx.stroke();

  // Header band
  const hdrGrad = ctx.createLinearGradient(0, 8, W, 118);
  hdrGrad.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
  hdrGrad.addColorStop(1, 'rgba(14, 165, 233, 0.08)');
  roundRect(ctx, 10, 10, W - 20, 108, 24);
  ctx.fillStyle = hdrGrad;
  ctx.fill();

  // Stereotype
  ctx.fillStyle = '#67e8f9';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('«abstract · Clase Plantilla»', W / 2, 46);

  // Class name
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Outfit", sans-serif';
  ctx.fillText('Casa', W / 2, 96);

  // Divider 1
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 122);
  ctx.lineTo(W - 24, 122);
  ctx.stroke();

  // Section 1: Live Base Attributes (Menú General)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 18px "Outfit", sans-serif';
  ctx.fillText('ATRIBUTOS BASE (MENÚ GENERAL · COMPARTIDO)', 34, 152);

  const colLabel = COLUMN_META[state.baseConfig.estiloColumnas]?.label ?? state.baseConfig.estiloColumnas;
  const winLabel = WINDOW_META[state.baseConfig.tonoVentanas]?.label ?? state.baseConfig.tonoVentanas;
  const wallHex = hexString(state.baseConfig.colorParedes);
  const roofHex = hexString(state.baseConfig.colorTecho);

  ctx.font = '600 22px "JetBrains Mono", monospace';
  // Left column attributes
  ctx.fillStyle = '#e2efff';
  ctx.fillText(`+ estiloColumnas: "${colLabel}"`, 34, 188);
  ctx.fillText(`+ tonoVentanas:   "${winLabel}"`, 34, 222);

  // Right column color attributes with live swatches
  ctx.fillText(`+ colorParedes:`, 535, 188);
  ctx.fillStyle = wallHex;
  ctx.beginPath();
  ctx.arc(765, 180, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(wallHex, 788, 188);

  ctx.fillStyle = '#e2efff';
  ctx.fillText(`+ colorTecho:`, 535, 222);
  ctx.fillStyle = roofHex;
  ctx.beginPath();
  ctx.arc(765, 214, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(roofHex, 788, 222);

  // Divider 2
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.beginPath();
  ctx.moveTo(24, 244);
  ctx.lineTo(W - 24, 244);
  ctx.stroke();

  // Section 2: Template Method construir() — 2 columns of 5 steps
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 18px "Outfit", sans-serif';
  ctx.fillText(`MÉTODO PLANTILLA · construir()  [${state.builtCount}/${TEMPLATE_STEPS.length} pasos]`, 34, 274);

  const startY = 310;
  const rowH = 44;

  TEMPLATE_STEPS.forEach((step, idx) => {
    const col = idx < 5 ? 0 : 1;
    const row = idx % 5;
    const x = col === 0 ? 34 : 520;
    const y = startY + row * rowH;

    const isDone = idx < state.builtCount;
    const isActive = idx === state.builtCount - 1;

    if (isActive) {
      roundRect(ctx, x - 10, y - 28, 455, 36, 10);
      ctx.fillStyle = step.variable
        ? 'rgba(251, 146, 60, 0.26)'
        : 'rgba(34, 211, 238, 0.24)';
      ctx.fill();
    }

    // Status symbol
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillStyle = isDone ? (step.variable ? '#fb923c' : '#4ade80') : '#475569';
    ctx.fillText(isActive ? '▶' : isDone ? '✓' : '○', x, y);

    // Method name
    ctx.fillStyle = isDone ? '#ffffff' : '#7b8fa8';
    ctx.fillText(`${idx + 1}. ${step.label}`, x + 28, y);

    // Fixed / Variable badge
    const tag = step.isHook ? 'HOOK' : step.variable ? 'VAR' : 'FIJO';
    const badgeX = x + 360;
    roundRect(ctx, badgeX, y - 22, 74, 26, 8);
    ctx.fillStyle = step.variable
      ? 'rgba(251, 146, 60, 0.22)'
      : 'rgba(34, 211, 238, 0.16)';
    ctx.fill();
    ctx.font = '700 14px "Outfit", sans-serif';
    ctx.fillStyle = step.variable ? '#fdba74' : '#67e8f9';
    ctx.textAlign = 'center';
    ctx.fillText(tag, badgeX + 37, y - 4);
    ctx.textAlign = 'left';
  });

  texture.needsUpdate = true;
}

/**
 * Renders the crisp high-DPI UML card for one concrete child subclass (`CasaClasica`, etc.).
 */
export function drawChildClassCard(
  target: LiveCardCanvas,
  plot: SerializedHousePlotState,
  isSelected: boolean
): void {
  const { ctx, canvas, texture } = target;
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, isSelected ? '#251a12' : '#0f1b33');
  bg.addColorStop(1, isSelected ? '#150f0a' : '#091122');
  roundRect(ctx, 8, 8, W - 16, H - 16, 24);
  ctx.fillStyle = bg;
  ctx.fill();

  // Border (bright amber if selected, soft blue-amber otherwise)
  ctx.lineWidth = isSelected ? 6 : 3.5;
  ctx.strokeStyle = isSelected ? '#fb923c' : 'rgba(251, 146, 60, 0.55)';
  ctx.stroke();

  // Header band
  const hdrGrad = ctx.createLinearGradient(0, 8, W, 118);
  hdrGrad.addColorStop(0, isSelected ? 'rgba(251, 146, 60, 0.32)' : 'rgba(251, 146, 60, 0.15)');
  hdrGrad.addColorStop(1, 'rgba(251, 146, 60, 0.04)');
  roundRect(ctx, 10, 10, W - 20, 106, 22);
  ctx.fillStyle = hdrGrad;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = isSelected ? '#fdba74' : '#94a3b8';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(`${plot.shortLabel.toUpperCase()} · extends ${plot.parentClassName}`, W / 2, 44);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px "Outfit", sans-serif';
  ctx.fillText(`${plot.emoji} ${plot.className}`, W / 2, 92);

  // Divider 1
  ctx.strokeStyle = isSelected ? 'rgba(251, 146, 60, 0.6)' : 'rgba(148, 179, 219, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 122);
  ctx.lineTo(W - 24, 122);
  ctx.stroke();

  // Section: Overrides (sobrescrituras propias)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fb923c';
  ctx.font = '700 18px "Outfit", sans-serif';
  ctx.fillText('MÉTODOS SOBRESCRITOS (PROPIOS)', 28, 154);

  const overrideLines: { text: string; colorDot?: string }[] = [];
  if (plot.overrides.puerta !== null) {
    overrideLines.push({
      text: `+ puerta() → ${DOOR_META[plot.overrides.puerta].method}()`,
    });
  }
  if (plot.overrides.colorParedes !== null) {
    const h = hexString(plot.overrides.colorParedes);
    overrideLines.push({
      text: `+ colorParedes() → ${h}`,
      colorDot: h,
    });
  }
  if (plot.overrides.colorTecho !== null) {
    const h = hexString(plot.overrides.colorTecho);
    overrideLines.push({
      text: `+ colorTecho() → ${h}`,
      colorDot: h,
    });
  }
  if (plot.overrides.extras.length > 0) {
    overrideLines.push({
      text: `+ extra() → ${plot.overrides.extras.map((e) => `${e}()`).join(', ')}`,
    });
  }

  let y = 196;
  if (overrideLines.length === 0) {
    roundRect(ctx, 26, 170, W - 52, 86, 14);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.1)';
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('// Sin sobrescrituras', 44, 206);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '500 19px "Outfit", sans-serif';
    ctx.fillText('Hereda el 100% de la plantilla Casa', 44, 238);
  } else {
    ctx.font = '600 21px "JetBrains Mono", monospace';
    for (const line of overrideLines) {
      let textX = 28;
      if (line.colorDot) {
        ctx.fillStyle = line.colorDot;
        ctx.beginPath();
        ctx.arc(40, y - 7, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        textX = 58;
      }
      ctx.fillStyle = '#ffe4c4';
      // Truncate gently if very long extras list
      const maxChars = 34;
      const display =
        line.text.length > maxChars ? line.text.slice(0, maxChars - 1) + '…' : line.text;
      ctx.fillText(display, textX, y);
      y += 40;
    }
  }

  // Footer effective state strip
  const footY = H - 108;
  ctx.strokeStyle = 'rgba(148, 179, 219, 0.22)';
  ctx.beginPath();
  ctx.moveTo(24, footY);
  ctx.lineTo(W - 24, footY);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 16px "Outfit", sans-serif';
  ctx.fillText('RESULTADO EN EL MAPA:', 28, footY + 30);

  // Wall swatch + Roof swatch + Door + Extras count
  const effWall = hexString(plot.effective.colorParedes);
  const effRoof = hexString(plot.effective.colorTecho);
  const doorInfo = DOOR_META[plot.effective.puerta];

  ctx.fillStyle = effWall;
  ctx.beginPath();
  ctx.arc(42, footY + 66, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = effRoof;
  ctx.beginPath();
  ctx.arc(80, footY + 66, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2efff';
  ctx.font = '600 20px "Outfit", sans-serif';
  const extrasTxt =
    plot.effective.extras.length > 0
      ? plot.effective.extras.map((e) => EXTRA_META[e].emoji).join(' ')
      : 'Sin extras';
  ctx.fillText(`${doorInfo.emoji} ${doorInfo.label}  ·  ${extrasTxt}`, 108, footY + 73);

  texture.needsUpdate = true;
}
