import { COLOR_PALETTES } from "@/core/presets";
import type { ColorMode, ColorPaletteId } from "@/types/ascii";
import { clamp } from "@/utils/escape";

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export function parseHexColor(hex: string, fallback: RgbTuple = { r: 228, g: 228, b: 231 }): RgbTuple {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    const r = Number.parseInt(clean[0]! + clean[0]!, 16);
    const g = Number.parseInt(clean[1]! + clean[1]!, 16);
    const b = Number.parseInt(clean[2]! + clean[2]!, 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  } else if (clean.length === 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  return fallback;
}

export function interpolatePalette(
  stops: string[],
  t: number, // 0..1
): RgbTuple {
  const parsed = stops.map((s) => parseHexColor(s));
  if (parsed.length === 0) return { r: 228, g: 228, b: 231 };
  if (parsed.length === 1) return parsed[0]!;

  const clamped = clamp(t, 0, 1);
  const scaled = clamped * (parsed.length - 1);
  const idx = Math.min(parsed.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const c0 = parsed[idx]!;
  const c1 = parsed[idx + 1]!;

  return {
    r: Math.round(c0.r + (c1.r - c0.r) * frac),
    g: Math.round(c0.g + (c1.g - c0.g) * frac),
    b: Math.round(c0.b + (c1.b - c0.b) * frac),
  };
}

export function resolvePaletteStops(
  paletteId: ColorPaletteId,
  customPalette: string[],
): string[] {
  if (paletteId === "custom") {
    return customPalette.length >= 2 ? customPalette : COLOR_PALETTES.matrix.stops;
  }
  return COLOR_PALETTES[paletteId].stops;
}

export function computeCellColor(
  srcR: number,
  srcG: number,
  srcB: number,
  luminance: number,
  colorMode: ColorMode,
  fgRgb: RgbTuple,
  paletteStops: string[],
  invertColors: boolean,
): RgbTuple {
  const lum = clamp(luminance, 0, 1);

  if (colorMode === "monochrome") {
    return fgRgb;
  }

  if (colorMode === "grayscale") {
    const g = Math.round((invertColors ? 1 - lum : lum) * 255);
    return { r: g, g, b: g };
  }

  if (colorMode === "palette") {
    return interpolatePalette(paletteStops, invertColors ? 1 - lum : lum);
  }

  // original color mode
  if (invertColors) {
    return {
      r: 255 - srcR,
      g: 255 - srcG,
      b: 255 - srcB,
    };
  }
  return { r: srcR, g: srcG, b: srcB };
}

export function rgbToCss(r: number, g: number, b: number, alpha = 1): string {
  if (alpha >= 0.999) {
    return `rgb(${r},${g},${b})`;
  }
  return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

/**
 * Estimate continuous skin-region probability [0..1] from RGB using YCbCr chrominance bounds,
 * then shift skin hue/tone smoothly while preserving facial shading luminance & highlights.
 */
export function applySkinToneAdjustment(
  r: number,
  g: number,
  b: number,
  targetRgb: RgbTuple,
  strength: number, // 0..1
  warmth: number, // -30..30
): [number, number, number] {
  if (strength <= 0.005 && Math.abs(warmth) < 0.5) return [r, g, b];

  // YCbCr chrominance conversion
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

  // Soft Gaussian-like weight around canonical human skin chrominance center (Cb≈102, Cr≈152)
  const dCb = (cb - 102) / 26;
  const dCr = (cr - 152) / 24;
  const chromaScore = Math.exp(-(dCb * dCb + dCr * dCr));
  const warmthBias = r > g * 0.92 && r > b * 0.95 ? 1 : 0.35;
  const skinMask = clamp(chromaScore * warmthBias, 0, 1);

  if (skinMask <= 0.02) return [r, g, b];

  const srcLum = Math.max(8, 0.2126 * r + 0.7152 * g + 0.0722 * b);
  const tgtLum = Math.max(12, 0.2126 * targetRgb.r + 0.7152 * targetRgb.g + 0.0722 * targetRgb.b);

  // Blend skin lightness and chrominance smoothly toward target tone while preserving facial shadows/highlights
  const blendAmount = clamp(strength * skinMask, 0, 1);
  const shadingFactor = clamp(0.65 + (srcLum / 255) * 0.65, 0.65, 1.3);
  const desiredLum = clamp(
    srcLum * (1 - blendAmount * 0.78) +
      tgtLum * shadingFactor * (blendAmount * 0.78) +
      warmth * skinMask * 1.6,
    4,
    252,
  );
  const ratio = desiredLum / tgtLum;

  const tonedR = clamp(targetRgb.r * ratio, 0, 255);
  const tonedG = clamp(targetRgb.g * ratio, 0, 255);
  const tonedB = clamp(targetRgb.b * ratio, 0, 255);

  return [
    Math.round(clamp(r * (1 - blendAmount) + tonedR * blendAmount + warmth * skinMask * 0.4, 0, 255)),
    Math.round(clamp(g * (1 - blendAmount) + tonedG * blendAmount + warmth * skinMask * 0.15, 0, 255)),
    Math.round(clamp(b * (1 - blendAmount) + tonedB * blendAmount - warmth * skinMask * 0.2, 0, 255)),
  ];
}
