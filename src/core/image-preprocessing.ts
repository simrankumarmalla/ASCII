import { parseHexColor } from "@/core/color-engine";
import { rgbToLuminance } from "@/core/luminance";
import type { FacialLandmarksResult } from "@/types/ascii";
import { clamp } from "@/utils/escape";

export interface SampledGridPixels {
  columns: number;
  rows: number;
  rgb: Uint8ClampedArray; // length = cols * rows * 3
  alpha: Uint8Array; // length = cols * rows
  quadrants: Float32Array; // length = cols * rows * 4 (TL, TR, BL, BR normalized luminance)
}

/**
 * Area-average downsample RGBA image pixels to exact character grid dimensions.
 * Also extracts 2x2 sub-cell quadrant luminance for glyph-based structural matching.
 */
export function downsampleRgbaToGrid(
  srcRgba: Uint8ClampedArray,
  srcWidth: number,
  srcHeight: number,
  columns: number,
  rows: number,
  backgroundHex: string,
  preserveTransparency: boolean,
): SampledGridPixels {
  const count = columns * rows;
  const rgb = new Uint8ClampedArray(count * 3);
  const alpha = new Uint8Array(count);
  const quadrants = new Float32Array(count * 4);
  const bg = parseHexColor(backgroundHex, { r: 5, g: 6, b: 8 });

  const scaleX = srcWidth / columns;
  const scaleY = srcHeight / rows;

  for (let row = 0; row < rows; row++) {
    const sy0 = Math.floor(row * scaleY);
    const sy1 = Math.max(sy0 + 1, Math.min(srcHeight, Math.ceil((row + 1) * scaleY)));
    const syMid = (sy0 + sy1) * 0.5;

    for (let col = 0; col < columns; col++) {
      const sx0 = Math.floor(col * scaleX);
      const sx1 = Math.max(sx0 + 1, Math.min(srcWidth, Math.ceil((col + 1) * scaleX)));
      const sxMid = (sx0 + sx1) * 0.5;

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let samples = 0;

      let qTL = 0;
      let cTL = 0;
      let qTR = 0;
      let cTR = 0;
      let qBL = 0;
      let cBL = 0;
      let qBR = 0;
      let cBR = 0;

      // Stride for very large source images so high-res downsampling remains sub-millisecond
      const stepY = Math.max(1, Math.floor((sy1 - sy0) / 8));
      const stepX = Math.max(1, Math.floor((sx1 - sx0) / 8));

      for (let y = sy0; y < sy1; y += stepY) {
        const rowOffset = y * srcWidth;
        for (let x = sx0; x < sx1; x += stepX) {
          const p = (rowOffset + x) * 4;
          const pr = srcRgba[p] ?? 0;
          const pg = srcRgba[p + 1] ?? 0;
          const pb = srcRgba[p + 2] ?? 0;
          const pa = (srcRgba[p + 3] ?? 255) / 255;

          const compR = pr * pa + bg.r * (1 - pa);
          const compG = pg * pa + bg.g * (1 - pa);
          const compB = pb * pa + bg.b * (1 - pa);

          sumR += preserveTransparency ? pr : compR;
          sumG += preserveTransparency ? pg : compG;
          sumB += preserveTransparency ? pb : compB;
          sumA += pa;
          samples++;

          const lum = rgbToLuminance(compR, compG, compB);
          if (y < syMid) {
            if (x < sxMid) {
              qTL += lum;
              cTL++;
            } else {
              qTR += lum;
              cTR++;
            }
          } else {
            if (x < sxMid) {
              qBL += lum;
              cBL++;
            } else {
              qBR += lum;
              cBR++;
            }
          }
        }
      }

      const cellIdx = row * columns + col;
      const rgbIdx = cellIdx * 3;
      const invSamples = samples > 0 ? 1 / samples : 1;

      rgb[rgbIdx] = Math.round(clamp(sumR * invSamples, 0, 255));
      rgb[rgbIdx + 1] = Math.round(clamp(sumG * invSamples, 0, 255));
      rgb[rgbIdx + 2] = Math.round(clamp(sumB * invSamples, 0, 255));
      alpha[cellIdx] = Math.round(clamp((sumA * invSamples) * 255, 0, 255));

      const qIdx = cellIdx * 4;
      const avgLum = rgbToLuminance(
        rgb[rgbIdx] ?? 0,
        rgb[rgbIdx + 1] ?? 0,
        rgb[rgbIdx + 2] ?? 0,
      );
      quadrants[qIdx] = cTL > 0 ? qTL / cTL : avgLum;
      quadrants[qIdx + 1] = cTR > 0 ? qTR / cTR : avgLum;
      quadrants[qIdx + 2] = cBL > 0 ? qBL / cBL : avgLum;
      quadrants[qIdx + 3] = cBR > 0 ? qBR / cBR : avgLum;
    }
  }

  return { columns, rows, rgb, alpha, quadrants };
}

/**
 * Apply 3x3 Gaussian denoising and/or 3x3 unsharp sharpening on the cell RGB buffer.
 */
export function applySpatialFilters(
  rgb: Uint8ClampedArray,
  width: number,
  height: number,
  noiseReduction: number, // 0..100
  sharpness: number, // 0..100
): Uint8ClampedArray {
  if ((noiseReduction <= 0 && sharpness <= 0) || width < 3 || height < 3) {
    return rgb;
  }

  let current = new Uint8ClampedArray(rgb);

  if (noiseReduction > 0) {
    const blend = clamp(noiseReduction / 100, 0, 1);
    const out = new Uint8ClampedArray(current.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 3;
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
          out[idx] = current[idx] ?? 0;
          out[idx + 1] = current[idx + 1] ?? 0;
          out[idx + 2] = current[idx + 2] ?? 0;
          continue;
        }
        for (let c = 0; c < 3; c++) {
          const tl = current[((y - 1) * width + (x - 1)) * 3 + c] ?? 0;
          const tc = current[((y - 1) * width + x) * 3 + c] ?? 0;
          const tr = current[((y - 1) * width + (x + 1)) * 3 + c] ?? 0;
          const ml = current[(y * width + (x - 1)) * 3 + c] ?? 0;
          const mc = current[idx + c] ?? 0;
          const mr = current[(y * width + (x + 1)) * 3 + c] ?? 0;
          const bl = current[((y + 1) * width + (x - 1)) * 3 + c] ?? 0;
          const bc = current[((y + 1) * width + x) * 3 + c] ?? 0;
          const br = current[((y + 1) * width + (x + 1)) * 3 + c] ?? 0;

          const blurred =
            (tl + 2 * tc + tr + 2 * ml + 4 * mc + 2 * mr + bl + 2 * bc + br) / 16;
          out[idx + c] = Math.round(mc * (1 - blend) + blurred * blend);
        }
      }
    }
    current = out;
  }

  if (sharpness > 0) {
    const amount = clamp(sharpness / 100, 0, 1) * 1.15;
    const out = new Uint8ClampedArray(current.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 3;
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
          out[idx] = current[idx] ?? 0;
          out[idx + 1] = current[idx + 1] ?? 0;
          out[idx + 2] = current[idx + 2] ?? 0;
          continue;
        }
        for (let c = 0; c < 3; c++) {
          const tc = current[((y - 1) * width + x) * 3 + c] ?? 0;
          const ml = current[(y * width + (x - 1)) * 3 + c] ?? 0;
          const mc = current[idx + c] ?? 0;
          const mr = current[(y * width + (x + 1)) * 3 + c] ?? 0;
          const bc = current[((y + 1) * width + x) * 3 + c] ?? 0;
          const highPass = 4 * mc - tc - ml - mr - bc;
          out[idx + c] = Math.round(clamp(mc + highPass * amount, 0, 255));
        }
      }
    }
    current = out;
  }

  return current;
}

/**
 * Compute per-cell portrait feature weighting [0..1] around detected or estimated facial landmarks.
 * Used to enhance eye/lip/nose micro-contrast without distorting identity or proportions.
 */
export function buildPortraitWeightMap(
  landmarks: FacialLandmarksResult | null | undefined,
  columns: number,
  rows: number,
): Float32Array {
  const weights = new Float32Array(columns * rows);
  if (!landmarks || landmarks.source === "none" || landmarks.faceCount === 0) {
    return weights;
  }

  const featureClusters = [
    { points: landmarks.regions.leftEye, radius: 0.065, gain: 1.0 },
    { points: landmarks.regions.rightEye, radius: 0.065, gain: 1.0 },
    { points: landmarks.regions.leftEyebrow, radius: 0.055, gain: 0.72 },
    { points: landmarks.regions.rightEyebrow, radius: 0.055, gain: 0.72 },
    { points: landmarks.regions.lips, radius: 0.075, gain: 0.9 },
    { points: landmarks.regions.nose, radius: 0.06, gain: 0.68 },
    { points: landmarks.regions.jawline, radius: 0.05, gain: 0.5 },
  ];

  for (let row = 0; row < rows; row++) {
    const ny = (row + 0.5) / rows;
    for (let col = 0; col < columns; col++) {
      const nx = (col + 0.5) / columns;
      let maxWeight = 0;

      for (const cluster of featureClusters) {
        if (cluster.points.length === 0) continue;
        const rSq = cluster.radius * cluster.radius;
        for (let i = 0; i < cluster.points.length; i++) {
          const pt = cluster.points[i]!;
          const dx = nx - pt.x;
          const dy = ny - pt.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < rSq) {
            const falloff = 1 - Math.sqrt(dSq) / cluster.radius;
            const w = falloff * cluster.gain;
            if (w > maxWeight) maxWeight = w;
          }
        }
      }

      weights[row * columns + col] = maxWeight;
    }
  }

  return weights;
}
