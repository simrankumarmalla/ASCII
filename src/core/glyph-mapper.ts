import { buildFallbackGlyphMetrics } from "@/core/character-density";
import { FONT_FAMILY_MAP } from "@/core/presets";
import type { FontFamilyId, GlyphMetric } from "@/types/ascii";

const glyphCache = new Map<string, GlyphMetric[]>();
const aspectRatioCache = new Map<FontFamilyId, number>();

/**
 * Measure exact rendered character cell aspect ratio (width / height) in the active font.
 */
export function measureFontCellAspectRatio(fontFamily: FontFamilyId): number {
  const cached = aspectRatioCache.get(fontFamily);
  if (cached !== undefined) return cached;

  const fontSpec = FONT_FAMILY_MAP[fontFamily];
  if (typeof document === "undefined") {
    return fontSpec.defaultAspectRatio;
  }

  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return fontSpec.defaultAspectRatio;

    const testSize = 40;
    ctx.font = `${testSize}px ${fontSpec.cssStack}`;
    const sample = "M#@W0.";
    const metrics = ctx.measureText(sample);
    const avgWidth = metrics.width / sample.length;
    const ascent = metrics.actualBoundingBoxAscent || testSize * 0.78;
    const descent = metrics.actualBoundingBoxDescent || testSize * 0.22;
    const height = Math.max(testSize, ascent + descent);
    const ratio = Math.min(0.85, Math.max(0.42, avgWidth / height));
    aspectRatioCache.set(fontFamily, ratio);
    return ratio;
  } catch {
    return fontSpec.defaultAspectRatio;
  }
}

/**
 * Render each character in a ramp onto an offscreen canvas to measure real pixel ink coverage
 * and 4-quadrant (TL, TR, BL, BR) spatial distribution for glyph-based mapping.
 */
export function measureFontGlyphMetrics(
  chars: string[],
  fontFamily: FontFamilyId,
): GlyphMetric[] {
  const uniqueChars = Array.from(new Set(chars));
  if (uniqueChars.length === 0) return [];

  const cacheKey = `${fontFamily}:${uniqueChars.join("")}`;
  const cached = glyphCache.get(cacheKey);
  if (cached) return cached;

  if (typeof document === "undefined") {
    const fallback = buildFallbackGlyphMetrics(uniqueChars);
    glyphCache.set(cacheKey, fallback);
    return fallback;
  }

  try {
    const cellW = 24;
    const cellH = 38;
    const canvas = document.createElement("canvas");
    canvas.width = cellW;
    canvas.height = cellH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return buildFallbackGlyphMetrics(uniqueChars);
    }

    const fontSpec = FONT_FAMILY_MAP[fontFamily];
    ctx.font = `28px ${fontSpec.cssStack}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    const rawMetrics: GlyphMetric[] = [];
    const halfW = cellW / 2;
    const halfH = cellH / 2;

    for (const ch of uniqueChars) {
      ctx.clearRect(0, 0, cellW, cellH);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(ch, cellW / 2, cellH / 2 + 1);
      const data = ctx.getImageData(0, 0, cellW, cellH).data;

      let totalInk = 0;
      let qTL = 0;
      let qTR = 0;
      let qBL = 0;
      let qBR = 0;

      for (let y = 0; y < cellH; y++) {
        for (let x = 0; x < cellW; x++) {
          const alpha = data[(y * cellW + x) * 4 + 3] ?? 0;
          const normAlpha = alpha / 255;
          totalInk += normAlpha;
          if (y < halfH) {
            if (x < halfW) qTL += normAlpha;
            else qTR += normAlpha;
          } else {
            if (x < halfW) qBL += normAlpha;
            else qBR += normAlpha;
          }
        }
      }

      const area = cellW * cellH;
      const qArea = area / 4;
      rawMetrics.push({
        char: ch,
        density: totalInk / area,
        quadrants: [qTL / qArea, qTR / qArea, qBL / qArea, qBR / qArea],
      });
    }

    rawMetrics.sort((a, b) => a.density - b.density);
    const minD = rawMetrics[0]?.density ?? 0;
    const maxD = rawMetrics[rawMetrics.length - 1]?.density ?? 1;
    const span = Math.max(0.0001, maxD - minD);

    const normalized = rawMetrics.map((m) => ({
      char: m.char,
      density: (m.density - minD) / span,
      quadrants: [
        Math.min(1, m.quadrants[0] / Math.max(0.0001, maxD)),
        Math.min(1, m.quadrants[1] / Math.max(0.0001, maxD)),
        Math.min(1, m.quadrants[2] / Math.max(0.0001, maxD)),
        Math.min(1, m.quadrants[3] / Math.max(0.0001, maxD)),
      ] as [number, number, number, number],
    }));

    glyphCache.set(cacheKey, normalized);
    return normalized;
  } catch {
    return buildFallbackGlyphMetrics(uniqueChars);
  }
}

/**
 * Select the best matching character from sorted glyph metrics using scalar density
 * and optional 4-quadrant shape similarity.
 */
export function matchBestGlyph(
  metrics: GlyphMetric[],
  targetLuminance: number,
  targetQuadrants?: [number, number, number, number],
): string {
  if (metrics.length === 0) return " ";

  if (!targetQuadrants) {
    const idx = Math.min(
      metrics.length - 1,
      Math.max(0, Math.round(targetLuminance * (metrics.length - 1))),
    );
    return metrics[idx]?.char ?? " ";
  }

  let bestChar = metrics[0]!.char;
  let bestErr = Number.POSITIVE_INFINITY;

  for (let i = 0; i < metrics.length; i++) {
    const m = metrics[i]!;
    const lumErr = Math.abs(m.density - targetLuminance);
    const qErr =
      (Math.abs(m.quadrants[0] - targetQuadrants[0]) +
        Math.abs(m.quadrants[1] - targetQuadrants[1]) +
        Math.abs(m.quadrants[2] - targetQuadrants[2]) +
        Math.abs(m.quadrants[3] - targetQuadrants[3])) *
      0.25;
    const score = lumErr * 0.65 + qErr * 0.35;
    if (score < bestErr) {
      bestErr = score;
      bestChar = m.char;
    }
  }

  return bestChar;
}
