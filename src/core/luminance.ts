import { clamp } from "@/utils/escape";

/**
 * Compute Rec.709 perceptual relative luminance in [0, 1].
 */
export function rgbToLuminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Build a 256-entry lookup table combining exposure, brightness, contrast, and gamma.
 */
export function buildToneLut(
  brightness: number, // -100..100
  contrast: number, // -100..100
  gamma: number, // 0.2..3.0
  exposure: number, // -2.0..2.0
): Float32Array {
  const lut = new Float32Array(256);
  const expScale = Math.pow(2, clamp(exposure, -2.5, 2.5));
  const brightOffset = clamp(brightness, -100, 100) / 200; // -0.5..0.5
  const cNorm = clamp(contrast, -99, 100) * 2.55;
  const contrastFactor = (259 * (cNorm + 255)) / (255 * (259 - cNorm));
  const invGamma = 1 / clamp(gamma, 0.2, 3.5);

  for (let i = 0; i < 256; i++) {
    let v = (i / 255) * expScale;
    v = clamp(v, 0, 1);
    v = Math.pow(v, invGamma);
    v = contrastFactor * (v - 0.5) + 0.5 + brightOffset;
    lut[i] = clamp(v, 0, 1);
  }
  return lut;
}

/**
 * Adjust RGB saturation around Rec.709 luminance.
 */
export function adjustRgbSaturation(
  r: number,
  g: number,
  b: number,
  saturation: number, // -100..100
): [number, number, number] {
  if (saturation === 0) return [r, g, b];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const satScale = 1 + clamp(saturation, -100, 100) / 100;
  return [
    Math.round(clamp(lum + (r - lum) * satScale, 0, 255)),
    Math.round(clamp(lum + (g - lum) * satScale, 0, 255)),
    Math.round(clamp(lum + (b - lum) * satScale, 0, 255)),
  ];
}

export interface SobelResult {
  magnitude: Float32Array;
  angle: Float32Array; // radians -PI..PI
}

/**
 * Compute Sobel edge magnitude [0..1] and orientation angle across a luminance grid.
 */
export function computeSobelEdges(
  luminance: Float32Array,
  width: number,
  height: number,
): SobelResult {
  const count = width * height;
  const magnitude = new Float32Array(count);
  const angle = new Float32Array(count);

  if (width < 3 || height < 3) {
    return { magnitude, angle };
  }

  for (let y = 1; y < height - 1; y++) {
    const rowPrev = (y - 1) * width;
    const rowCurr = y * width;
    const rowNext = (y + 1) * width;

    for (let x = 1; x < width - 1; x++) {
      const tl = luminance[rowPrev + x - 1] ?? 0;
      const tc = luminance[rowPrev + x] ?? 0;
      const tr = luminance[rowPrev + x + 1] ?? 0;
      const ml = luminance[rowCurr + x - 1] ?? 0;
      const mr = luminance[rowCurr + x + 1] ?? 0;
      const bl = luminance[rowNext + x - 1] ?? 0;
      const bc = luminance[rowNext + x] ?? 0;
      const br = luminance[rowNext + x + 1] ?? 0;

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;

      const mag = Math.min(1, Math.hypot(gx, gy) * 0.35);
      const idx = rowCurr + x;
      magnitude[idx] = mag;
      angle[idx] = Math.atan2(gy, gx);
    }
  }

  return { magnitude, angle };
}

/**
 * Compute local window mean and standard deviation using integral images in O(W*H).
 */
export function computeLocalStats(
  luminance: Float32Array,
  width: number,
  height: number,
  radius: number,
): { localMean: Float32Array; localStd: Float32Array } {
  const count = width * height;
  const localMean = new Float32Array(count);
  const localStd = new Float32Array(count);

  const stride = width + 1;
  const integral = new Float64Array((width + 1) * (height + 1));
  const integralSq = new Float64Array((width + 1) * (height + 1));

  for (let y = 1; y <= height; y++) {
    let rowSum = 0;
    let rowSumSq = 0;
    const srcRow = (y - 1) * width;
    const dstRow = y * stride;
    const prevRow = (y - 1) * stride;

    for (let x = 1; x <= width; x++) {
      const val = luminance[srcRow + x - 1] ?? 0;
      rowSum += val;
      rowSumSq += val * val;
      integral[dstRow + x] = (integral[prevRow + x] ?? 0) + rowSum;
      integralSq[dstRow + x] = (integralSq[prevRow + x] ?? 0) + rowSumSq;
    }
  }

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);

      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const br = (y1 + 1) * stride + (x1 + 1);
      const bl = (y1 + 1) * stride + x0;
      const tr = y0 * stride + (x1 + 1);
      const tl = y0 * stride + x0;

      const sum =
        (integral[br] ?? 0) -
        (integral[bl] ?? 0) -
        (integral[tr] ?? 0) +
        (integral[tl] ?? 0);
      const sumSq =
        (integralSq[br] ?? 0) -
        (integralSq[bl] ?? 0) -
        (integralSq[tr] ?? 0) +
        (integralSq[tl] ?? 0);

      const mean = sum / area;
      const variance = Math.max(0, sumSq / area - mean * mean);
      const idx = y * width + x;
      localMean[idx] = mean;
      localStd[idx] = Math.sqrt(variance);
    }
  }

  return { localMean, localStd };
}
