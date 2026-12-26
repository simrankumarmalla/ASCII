import { computeRenderCellMetrics } from "@/rendering/glyph-cache";
import type {
  AsciiGridResult,
  AsciiSettings,
  FacialLandmarksResult,
  RevealConfig,
} from "@/types/ascii";

export interface DynamicCellFrame {
  dx: Float32Array;
  dy: Float32Array;
  scale: Float32Array;
  alpha: Float32Array;
  glow: Float32Array;
  charOverrides?: (string | undefined)[];
}

export interface PointerAura {
  x: number; // unzoomed logical px
  y: number;
  radius: number;
  strength: number; // 0..1
}

export interface WaveRingOverlay {
  x: number; // unzoomed logical px
  y: number;
  radius: number;
  alpha: number;
}

export interface RenderOptions {
  zoom?: number;
  dpr?: number;
  dynamicFrame?: DynamicCellFrame | null;
  pointerAura?: PointerAura | null;
  waveRings?: WaveRingOverlay[];
  backgroundEffect?: RevealConfig["backgroundEffect"];
  landmarksOverlay?: FacialLandmarksResult | null;
  showLandmarksOverlay?: boolean;
  forceTransparentBg?: boolean;
}

export function computeCanvasLogicalSize(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  zoom = 1,
): { width: number; height: number; cellWidth: number; cellHeight: number; fontCss: string } {
  const metrics = computeRenderCellMetrics(settings, zoom);
  return {
    width: Math.max(1, Math.ceil(grid.columns * metrics.cellWidth)),
    height: Math.max(1, Math.ceil(grid.rows * metrics.cellHeight)),
    cellWidth: metrics.cellWidth,
    cellHeight: metrics.cellHeight,
    fontCss: metrics.fontCss,
  };
}

/**
 * Render an AsciiGridResult onto an HTMLCanvasElement (or OffscreenCanvas) with DPR scaling,
 * optional reveal/cursor dynamic per-cell transforms, background effects, and landmark overlays.
 */
export function renderAsciiToCanvas(
  canvas: HTMLCanvasElement,
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options: RenderOptions = {},
): number {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const zoom = options.zoom ?? 1;
  const dpr = options.dpr ?? (typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1);

  const layout = computeCanvasLogicalSize(grid, settings, zoom);
  const targetW = Math.max(1, Math.round(layout.width * dpr));
  const targetH = Math.max(1, Math.round(layout.height * dpr));

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return 0;

  ctx.save();
  ctx.scale(dpr, dpr);

  const useTransparent = options.forceTransparentBg ?? settings.transparentBackground;
  if (useTransparent) {
    ctx.clearRect(0, 0, layout.width, layout.height);
  } else {
    ctx.fillStyle = settings.backgroundColor || "#050608";
    ctx.fillRect(0, 0, layout.width, layout.height);
  }

  // Optional subtle background effect
  const bgFx = options.backgroundEffect ?? "none";
  if (bgFx === "grid") {
    ctx.strokeStyle = "rgba(34, 211, 238, 0.06)";
    ctx.lineWidth = 1;
    const stepX = layout.cellWidth * 8;
    const stepY = layout.cellHeight * 8;
    ctx.beginPath();
    for (let x = 0; x <= layout.width; x += stepX) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, layout.height);
    }
    for (let y = 0; y <= layout.height; y += stepY) {
      ctx.moveTo(0, y);
      ctx.lineTo(layout.width, y);
    }
    ctx.stroke();
  } else if (bgFx === "phosphor") {
    const grad = ctx.createRadialGradient(
      layout.width * 0.5,
      layout.height * 0.5,
      layout.width * 0.08,
      layout.width * 0.5,
      layout.height * 0.5,
      Math.max(layout.width, layout.height) * 0.65,
    );
    grad.addColorStop(0, "rgba(34, 197, 94, 0.09)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, layout.width, layout.height);
  }

  // Optional subtle expanding wave wavefronts behind glyphs
  if (options.waveRings && options.waveRings.length > 0) {
    ctx.lineWidth = Math.max(1, 1.35 * zoom);
    for (const ring of options.waveRings) {
      if (ring.alpha <= 0.01) continue;
      ctx.strokeStyle = `rgba(34, 211, 238, ${Math.min(0.42, ring.alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ring.x * zoom, ring.y * zoom, ring.radius * zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Smooth interactive cursor aura behind ASCII glyphs
  if (options.pointerAura && options.pointerAura.strength > 0.01) {
    const ax = options.pointerAura.x * zoom;
    const ay = options.pointerAura.y * zoom;
    const ar = Math.max(24, options.pointerAura.radius * zoom);
    const auraGrad = ctx.createRadialGradient(ax, ay, 0, ax, ay, ar);
    const alphaPeak = (0.14 * options.pointerAura.strength).toFixed(3);
    auraGrad.addColorStop(0, `rgba(34, 211, 238, ${alphaPeak})`);
    auraGrad.addColorStop(0.55, `rgba(34, 197, 94, ${(0.05 * options.pointerAura.strength).toFixed(3)})`);
    auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = auraGrad;
    ctx.fillRect(
      Math.max(0, ax - ar),
      Math.max(0, ay - ar),
      ar * 2,
      ar * 2,
    );
  }

  ctx.font = layout.fontCss;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  const dyn = options.dynamicFrame;
  const cols = grid.columns;
  const rows = grid.rows;
  const cw = layout.cellWidth;
  const ch = layout.cellHeight;
  const isMono = settings.colorMode === "monochrome" && settings.algorithm !== "color";

  let lastFillStyle = "";

  for (let row = 0; row < rows; row++) {
    const baseY = (row + 0.5) * ch;
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      const char = dyn?.charOverrides?.[idx] ?? grid.cells[idx] ?? " ";
      if (char === " " || char === "") continue;

      const cIdx = idx * 4;
      const alphaByte = grid.colors[cIdx + 3] ?? 255;
      if (alphaByte === 0) continue;

      const dynAlpha = dyn ? (dyn.alpha[idx] ?? 1) : 1;
      if (dynAlpha <= 0.01) continue;

      const r = grid.colors[cIdx] ?? 228;
      const g = grid.colors[cIdx + 1] ?? 228;
      const b = grid.colors[cIdx + 2] ?? 231;
      const glow = dyn ? (dyn.glow[idx] ?? 0) : 0;

      const finalR = glow > 0.01 ? Math.min(255, Math.round(r + (34 - r) * glow * 0.3 + glow * 95)) : r;
      const finalG = glow > 0.01 ? Math.min(255, Math.round(g + (211 - g) * glow * 0.4 + glow * 95)) : g;
      const finalB = glow > 0.01 ? Math.min(255, Math.round(b + (238 - b) * glow * 0.5 + glow * 95)) : b;

      const cellAlpha = (alphaByte / 255) * dynAlpha;
      const style =
        isMono && cellAlpha >= 0.99 && glow <= 0.01
          ? settings.foregroundColor
          : cellAlpha >= 0.99
            ? `rgb(${finalR},${finalG},${finalB})`
            : `rgba(${finalR},${finalG},${finalB},${cellAlpha.toFixed(2)})`;

      if (style !== lastFillStyle) {
        ctx.fillStyle = style;
        lastFillStyle = style;
      }

      const dx = dyn ? (dyn.dx[idx] ?? 0) * zoom : 0;
      const dy = dyn ? (dyn.dy[idx] ?? 0) * zoom : 0;
      const scale = dyn ? (dyn.scale[idx] ?? 1) : 1;
      const x = (col + 0.5) * cw + dx;
      const y = baseY + dy;

      if (Math.abs(scale - 1) > 0.03) {
        ctx.setTransform(dpr * scale, 0, 0, dpr * scale, x * dpr, y * dpr);
        ctx.fillText(char, 0, 0);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx.fillText(char, x, y);
      }
    }
  }

  // Optional scanlines overlay
  if (bgFx === "scanlines") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    for (let y = 0; y < layout.height; y += 3) {
      ctx.fillRect(0, y, layout.width, 1);
    }
  }

  // Optional facial landmark overlay distinguishing detected vs estimated features
  if (options.showLandmarksOverlay && options.landmarksOverlay && options.landmarksOverlay.source !== "none") {
    const lm = options.landmarksOverlay;
    const isReal = lm.source === "mediapipe";
    ctx.strokeStyle = isReal ? "rgba(34, 211, 238, 0.85)" : "rgba(251, 191, 36, 0.85)";
    ctx.fillStyle = isReal ? "rgba(34, 211, 238, 0.95)" : "rgba(251, 191, 36, 0.95)";
    ctx.lineWidth = 1.25;

    if (lm.boundingBox) {
      if (!isReal) ctx.setLineDash([5, 4]);
      ctx.strokeRect(
        lm.boundingBox.x * layout.width,
        lm.boundingBox.y * layout.height,
        lm.boundingBox.width * layout.width,
        lm.boundingBox.height * layout.height,
      );
      ctx.setLineDash([]);
    }

    const pts = [
      ...lm.regions.leftEye,
      ...lm.regions.rightEye,
      ...lm.regions.leftEyebrow,
      ...lm.regions.rightEyebrow,
      ...lm.regions.nose,
      ...lm.regions.lips,
      ...lm.regions.jawline,
    ];
    for (const pt of pts) {
      ctx.beginPath();
      ctx.arc(pt.x * layout.width, pt.y * layout.height, isReal ? 2 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
  return Math.max(0.1, Number((t1 - t0).toFixed(2)));
}
