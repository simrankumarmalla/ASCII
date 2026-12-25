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
