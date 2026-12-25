import { buildFallbackGlyphMetrics, resolveCharacterRamp } from "@/core/character-density";
import {
  applySkinToneAdjustment,
  computeCellColor,
  parseHexColor,
  resolvePaletteStops,
} from "@/core/color-engine";
import { SKIN_TONE_PRESETS } from "@/core/presets";
import { matchBestGlyph } from "@/core/glyph-mapper";
import {
  applySpatialFilters,
  buildPortraitWeightMap,
  downsampleRgbaToGrid,
} from "@/core/image-preprocessing";
import {
  adjustRgbSaturation,
  buildToneLut,
  computeLocalStats,
  computeSobelEdges,
  rgbToLuminance,
} from "@/core/luminance";
import { FONT_FAMILY_MAP } from "@/core/presets";
import type {
  AsciiGridResult,
  AsciiSettings,
  FacialLandmarksResult,
  GlyphMetric,
} from "@/types/ascii";
import { clamp } from "@/utils/escape";

export interface ConvertPixelsInput {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  settings: AsciiSettings;
  glyphMetrics?: GlyphMetric[];
  landmarks?: FacialLandmarksResult | null;
  measuredAspectRatio?: number;
}

export function calculateGridDimensions(
  srcWidth: number,
  srcHeight: number,
  settings: AsciiSettings,
  measuredAspectRatio?: number,
): { columns: number; rows: number; cellAspectRatio: number } {
  const columns = Math.round(clamp(settings.columns, 16, 480));
  const defaultAspect =
    measuredAspectRatio ??
    FONT_FAMILY_MAP[settings.fontFamily]?.defaultAspectRatio ??
    0.56;
  const cellAspectRatio = clamp(
    settings.aspectRatioCorrection || defaultAspect,
    0.35,
    1.0,
  );

  if (!settings.autoAspectRatio) {
    return {
      columns,
      rows: Math.round(clamp(settings.rows, 8, 400)),
      cellAspectRatio,
    };
  }

  const safeW = Math.max(1, srcWidth);
  const safeH = Math.max(1, srcHeight);
  const computedRows = Math.round((safeH / safeW) * columns * cellAspectRatio);
  return {
    columns,
    rows: Math.round(clamp(computedRows, 8, 400)),
    cellAspectRatio,
  };
}

function selectDirectionalEdgeChar(angleRad: number): string {
  const deg = ((angleRad * 180) / Math.PI + 180) % 180;
  // Gradient angle is perpendicular to the contour stroke
  if (deg < 22.5 || deg >= 157.5) return "|";
  if (deg < 67.5) return "/";
  if (deg < 112.5) return "-";
  return "\\";
}

/**
 * Pure, deterministic pixel-to-ASCII conversion engine.
 * Runs identically in Web Workers, the browser main thread, and Node/Vitest tests.
 */
export function convertPixelsToAscii(input: ConvertPixelsInput): AsciiGridResult {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const { rgba, width, height, settings, landmarks } = input;

  const { columns, rows, cellAspectRatio } = calculateGridDimensions(
    width,
    height,
    settings,
    input.measuredAspectRatio,
  );
  const count = columns * rows;

  const sampled = downsampleRgbaToGrid(
    rgba,
    width,
    height,
    columns,
    rows,
    settings.backgroundColor,
    settings.preserveTransparency,
  );

  const effectiveSharpness =
    settings.algorithm === "high-detail"
      ? Math.max(settings.sharpness, 42)
      : settings.sharpness;

  const filteredRgb = applySpatialFilters(
    sampled.rgb,
    columns,
    rows,
    settings.noiseReduction,
    effectiveSharpness,
  );

  const toneLut = buildToneLut(
    settings.brightness,
    settings.contrast,
    settings.gamma,
    settings.exposure,
  );

  const luminance = new Float32Array(count);
  const adjustedRgb = new Uint8ClampedArray(count * 3);
  const densityBias = clamp(settings.characterDensity, -50, 50) / 140;

  const skinPresetHex =
    settings.skinTonePreset === "custom"
      ? settings.skinToneColor
      : SKIN_TONE_PRESETS[settings.skinTonePreset]?.color ?? settings.skinToneColor;
  const skinActive =
    settings.skinTonePreset !== "original" || Math.abs(settings.skinToneWarmth) >= 0.5;
  const targetSkinRgb = parseHexColor(skinPresetHex, { r: 216, g: 160, b: 116 });
  const skinStrengthNorm =
    settings.skinTonePreset === "original"
      ? 0
      : clamp(settings.skinToneStrength / 100, 0, 1);

  for (let i = 0; i < count; i++) {
    const p = i * 3;
    const rawR = filteredRgb[p] ?? 0;
    const rawG = filteredRgb[p + 1] ?? 0;
    const rawB = filteredRgb[p + 2] ?? 0;

    const [tr, tg, tb] = skinActive
      ? applySkinToneAdjustment(
          rawR,
          rawG,
          rawB,
          targetSkinRgb,
          skinStrengthNorm,
          settings.skinToneWarmth,
        )
      : [rawR, rawG, rawB];

    const [sr, sg, sb] = adjustRgbSaturation(tr, tg, tb, settings.saturation);
    adjustedRgb[p] = sr;
    adjustedRgb[p + 1] = sg;
    adjustedRgb[p + 2] = sb;

    const rawLum = rgbToLuminance(sr, sg, sb);
    const lutIdx = Math.min(255, Math.max(0, Math.round(rawLum * 255)));
    let lum = toneLut[lutIdx] ?? rawLum;
    lum = clamp(lum + densityBias, 0, 1);
    luminance[i] = lum;
  }

  const sobel = computeSobelEdges(luminance, columns, rows);
  const needsLocalStats =
    settings.algorithm === "adaptive" ||
    settings.algorithm === "portrait" ||
    settings.algorithm === "high-detail" ||
    settings.portraitEnhancement;

  const localStats = needsLocalStats
    ? computeLocalStats(luminance, columns, rows, Math.max(2, Math.round(columns / 26)))
    : null;

  const portraitWeights =
    settings.algorithm === "portrait" || settings.portraitEnhancement
      ? buildPortraitWeightMap(landmarks, columns, rows)
      : null;

  // Enhance working luminance according to selected algorithm
  const mappedLum = new Float32Array(count);
  const portraitBoost = clamp(settings.portraitStrength / 100, 0, 1);

  for (let i = 0; i < count; i++) {
    let val = luminance[i] ?? 0;

    if (localStats) {
      const mean = localStats.localMean[i] ?? val;
      const std = Math.max(0.06, localStats.localStd[i] ?? 0.15);
      const localNormalized = clamp(0.5 + (val - mean) / (std * 2.8), 0, 1);

      if (settings.algorithm === "adaptive") {
        val = clamp(val * 0.48 + localNormalized * 0.52, 0, 1);
      } else if (settings.algorithm === "high-detail") {
        val = clamp(val * 0.65 + localNormalized * 0.35, 0, 1);
      } else if (settings.algorithm === "portrait" || settings.portraitEnhancement) {
        const w = (portraitWeights?.[i] ?? 0) * portraitBoost;
        const blend = clamp(0.22 + w * 0.62, 0, 0.85);
        val = clamp(val * (1 - blend) + localNormalized * blend, 0, 1);
      }
    }

    if (settings.invertColors) {
      val = 1 - val;
    }
    mappedLum[i] = val;
  }

  // Resolve character ramp and glyph metrics
  const rampChars = resolveCharacterRamp(settings.rampId, settings.customCharset);
  const rampLen = rampChars.length;
  const glyphMetrics =
    input.glyphMetrics && input.glyphMetrics.length >= 2
      ? input.glyphMetrics
      : buildFallbackGlyphMetrics(rampChars);

  const cells = new Array<string>(count);
  const colors = new Uint8ClampedArray(count * 4);
  const fgRgb = parseHexColor(settings.foregroundColor);
  const paletteStops = resolvePaletteStops(settings.paletteId, settings.customPalette);

  // Algorithm D: Floyd-Steinberg error-diffusion dithering buffer
  const ditherBuffer =
    settings.algorithm === "dithering" ? new Float32Array(mappedLum) : null;
  const ditherStrength = clamp(settings.ditheringStrength / 100, 0, 1);

  const edgeThreshold = clamp(
    0.55 - (settings.edgeSensitivity / 100) * 0.48,
    0.06,
    0.6,
  );

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const idx = row * columns + col;
      const alpha = sampled.alpha[idx] ?? 255;

      // Preserve fully transparent pixels as space when preserveTransparency is active
      if (settings.preserveTransparency && alpha < 14) {
        cells[idx] = " ";
        const cIdx = idx * 4;
        colors[cIdx] = fgRgb.r;
        colors[cIdx + 1] = fgRgb.g;
        colors[cIdx + 2] = fgRgb.b;
        colors[cIdx + 3] = 0;
        continue;
      }

      let char = " ";
      const cellLum = mappedLum[idx] ?? 0;

      if (ditherBuffer) {
        const oldVal = clamp(ditherBuffer[idx] ?? cellLum, 0, 1);
        const level = Math.round(oldVal * (rampLen - 1));
        const quantized = level / Math.max(1, rampLen - 1);
        const err = (oldVal - quantized) * ditherStrength;
        char = rampChars[level] ?? " ";

        if (col + 1 < columns) {
          ditherBuffer[idx + 1] = (ditherBuffer[idx + 1] ?? 0) + err * (7 / 16);
        }
        if (row + 1 < rows) {
          if (col - 1 >= 0) {
            ditherBuffer[idx + columns - 1] =
              (ditherBuffer[idx + columns - 1] ?? 0) + err * (3 / 16);
          }
          ditherBuffer[idx + columns] =
            (ditherBuffer[idx + columns] ?? 0) + err * (5 / 16);
          if (col + 1 < columns) {
            ditherBuffer[idx + columns + 1] =
              (ditherBuffer[idx + columns + 1] ?? 0) + err * (1 / 16);
          }
        }
      } else if (settings.algorithm === "edge-aware") {
        const edgeMag = sobel.magnitude[idx] ?? 0;
        if (edgeMag >= edgeThreshold) {
          char = selectDirectionalEdgeChar(sobel.angle[idx] ?? 0);
        } else {
          // Suppress weak interior fill when edge sensitivity is high so outlines pop
          const fillWeight = settings.edgeSensitivity > 75 ? cellLum * 0.55 : cellLum;
          const rampIdx = Math.min(
            rampLen - 1,
            Math.max(0, Math.round(fillWeight * (rampLen - 1))),
          );
          char = rampChars[rampIdx] ?? " ";
        }
      } else if (settings.algorithm === "glyph" || settings.algorithm === "high-detail") {
        const qBase = idx * 4;
        const q0 = sampled.quadrants[qBase] ?? cellLum;
        const q1 = sampled.quadrants[qBase + 1] ?? cellLum;
        const q2 = sampled.quadrants[qBase + 2] ?? cellLum;
        const q3 = sampled.quadrants[qBase + 3] ?? cellLum;
        const quadrants: [number, number, number, number] = settings.invertColors
          ? [1 - q0, 1 - q1, 1 - q2, 1 - q3]
          : [q0, q1, q2, q3];

        // If high-detail hits a sharp edge, reinforce contour clarity
        if (
          settings.algorithm === "high-detail" &&
          (sobel.magnitude[idx] ?? 0) > Math.max(0.45, edgeThreshold) &&
          settings.edgeSensitivity > 30
        ) {
          char = selectDirectionalEdgeChar(sobel.angle[idx] ?? 0);
        } else {
          char = matchBestGlyph(glyphMetrics, cellLum, quadrants);
        }
      } else {
        // Standard, Adaptive, Portrait, Color
        const rampIdx = Math.min(
          rampLen - 1,
          Math.max(0, Math.round(cellLum * (rampLen - 1))),
        );
        char = rampChars[rampIdx] ?? " ";
      }

      cells[idx] = char;

      const rgbIdx = idx * 3;
      const cellColor = computeCellColor(
        adjustedRgb[rgbIdx] ?? 0,
        adjustedRgb[rgbIdx + 1] ?? 0,
        adjustedRgb[rgbIdx + 2] ?? 0,
        luminance[idx] ?? 0,
        settings.algorithm === "color" && settings.colorMode === "monochrome"
          ? "original"
          : settings.colorMode,
        fgRgb,
        paletteStops,
        settings.invertColors,
      );

      const cIdx = idx * 4;
      colors[cIdx] = cellColor.r;
      colors[cIdx + 1] = cellColor.g;
      colors[cIdx + 2] = cellColor.b;
      colors[cIdx + 3] = Math.round(alpha * clamp(settings.characterOpacity, 0.05, 1));
    }
  }

  const lines: string[] = new Array(rows);
  for (let row = 0; row < rows; row++) {
    const start = row * columns;
    lines[row] = cells.slice(start, start + columns).join("");
  }

  const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
  return {
    columns,
    rows,
    lines,
    text: lines.join("\n"),
    cells,
    colors,
    luminance,
    edges: sobel.magnitude,
    alphaMask: sampled.alpha,
    processingMs: Math.max(0.1, Number((t1 - t0).toFixed(2))),
    algorithmUsed: settings.algorithm,
    cellAspectRatio,
  };
}
