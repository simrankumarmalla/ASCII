import type {
  FacialAnimationConfig,
  FacialLandmarksResult,
  NormalizedPoint,
} from "@/types/ascii";
import { clamp } from "@/utils/escape";

function centroidOf(points: NormalizedPoint[], fallbackX: number, fallbackY: number): { x: number; y: number } {
  if (points.length === 0) return { x: fallbackX, y: fallbackY };
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / points.length, y: sy / points.length };
}

function eyeHeightSpan(points: NormalizedPoint[], fallback = 0.025): number {
  if (points.length < 2) return fallback;
  let minY = 1;
  let maxY = 0;
  for (const p of points) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return Math.max(0.012, maxY - minY);
}

/**
 * Procedural facial-landmark-guided 2D inverse mesh deformation.
 * Deforms the source portrait buffer in-browser before ASCII conversion so eye blinks,
 * subtle brow motion, expressions, breathing, and gentle head sway follow real landmarks
 * while preserving the person's identity and proportions.
 */
export function deformPortraitFrame(
  srcRgba: Uint8ClampedArray,
  width: number,
  height: number,
  landmarks: FacialLandmarksResult | null | undefined,
  config: FacialAnimationConfig,
  elapsedSec: number,
): Uint8ClampedArray {
  if (!config.enabled || config.intensity <= 0.01) {
    return srcRgba;
  }

  const out = new Uint8ClampedArray(srcRgba.length);
  const loopDur = Math.max(1.5, config.loopDurationSec);
  const phase = ((elapsedSec * config.speed) % loopDur) / loopDur; // 0..1 cyclic
  const tau = Math.PI * 2;
  const amp = clamp(config.intensity, 0, 2);

  // Extract facial feature anchors (from detected MediaPipe landmarks or clearly labeled fallback)
  const hasFace = landmarks && landmarks.source !== "none";
  const leftEye = centroidOf(hasFace ? landmarks.regions.leftEye : [], 0.42, 0.4);
  const rightEye = centroidOf(hasFace ? landmarks.regions.rightEye : [], 0.58, 0.4);
  const leftBrow = centroidOf(hasFace ? landmarks.regions.leftEyebrow : [], leftEye.x, leftEye.y - 0.042);
  const rightBrow = centroidOf(hasFace ? landmarks.regions.rightEyebrow : [], rightEye.x, rightEye.y - 0.042);
  const mouth = centroidOf(hasFace ? landmarks.regions.lips : [], 0.5, 0.56);
  const faceCenterX = hasFace && landmarks.boundingBox
    ? landmarks.boundingBox.x + landmarks.boundingBox.width * 0.5
    : (leftEye.x + rightEye.x) * 0.5;
  const faceCenterY = hasFace && landmarks.boundingBox
    ? landmarks.boundingBox.y + landmarks.boundingBox.height * 0.5
    : (leftEye.y + mouth.y) * 0.5;

  const eyeSpan = Math.max(
    eyeHeightSpan(hasFace ? landmarks.regions.leftEye : []),
    eyeHeightSpan(hasFace ? landmarks.regions.rightEye : []),
  );

  // Blink envelope: quick natural blink around phase=0.22 and optional double-blink at 0.72
  let blinkAmt = 0;
  if (config.eyeBlinking) {
    const b1 = Math.exp(-Math.pow((phase - 0.22) / 0.028, 2));
    const b2 = Math.exp(-Math.pow((phase - 0.74) / 0.024, 2)) * 0.85;
    blinkAmt = clamp((b1 + b2) * amp, 0, 1);
  }

  // Eyebrow subtle raise
  const browLift = config.eyebrowMovement
    ? Math.sin(phase * tau) * 0.011 * amp
    : 0;

  // Head sway & subtle tilt
  const headDx = config.headMovement ? Math.sin(phase * tau) * 0.012 * amp : 0;
  const headDy = config.headMovement ? Math.sin(phase * tau * 2) * 0.006 * amp : 0;
  const headAngle = config.headMovement ? Math.sin(phase * tau + 0.5) * 0.026 * amp : 0;
  const cosH = Math.cos(-headAngle);
  const sinH = Math.sin(-headAngle);

  // Smile / expression & optional mouth cadence
  const smileAmt = config.facialExpressions
    ? (0.5 + 0.5 * Math.sin(phase * tau - 0.8)) * 0.01 * amp
    : 0;
  const mouthOpen = config.mouthMovement
    ? Math.max(0, Math.sin(phase * tau * 3)) * 0.014 * amp
    : 0;

  // Breathing motion in lower torso region
  const breathAmt = config.breathing
    ? Math.sin(phase * tau) * 0.014 * amp
    : 0;

  const invW = 1 / Math.max(1, width);
  const invH = 1 / Math.max(1, height);
  const eyeRadiusX = Math.max(0.045, Math.abs(rightEye.x - leftEye.x) * 0.34);
  const eyeRadiusY = Math.max(0.032, eyeSpan * 1.45);
  const browRadius = eyeRadiusX * 1.15;
  const mouthRadiusX = eyeRadiusX * 1.3;
  const mouthRadiusY = 0.055;

  for (let y = 0; y < height; y++) {
    const ny = (y + 0.5) * invH;
    for (let x = 0; x < width; x++) {
      const nx = (x + 0.5) * invW;

      // 1. Soft head motion masked gently toward edges to avoid harsh border clipping
      const fx = nx - faceCenterX;
      const fy = ny - faceCenterY;
      const headDist = Math.hypot(fx, fy);
      const headMask = clamp(1 - Math.max(0, headDist - 0.22) / 0.38, 0, 1);

      let sx = nx;
      let sy = ny;

      if (headMask > 0 && config.headMovement) {
        const rx = fx * cosH - fy * sinH + faceCenterX - headDx;
        const ry = fx * sinH + fy * cosH + faceCenterY - headDy;
        sx = nx * (1 - headMask) + rx * headMask;
        sy = ny * (1 - headMask) + ry * headMask;
      }

      // 2. Eye blink (pinches vertical coordinates inward toward eye midline)
      if (blinkAmt > 0.01) {
        for (const eye of [leftEye, rightEye]) {
          const ex = (sx - eye.x) / eyeRadiusX;
          const ey = (sy - eye.y) / eyeRadiusY;
          const d2 = ex * ex + ey * ey;
          if (d2 < 1) {
            const w = (1 - d2) * blinkAmt;
            sy = sy - (sy - eye.y) * w * 0.78;
          }
        }
      }

      // 3. Eyebrow subtle arch
      if (Math.abs(browLift) > 0.0002) {
        for (const brow of [leftBrow, rightBrow]) {
          const bx = (sx - brow.x) / browRadius;
          const by = (sy - brow.y) / (browRadius * 0.65);
          const d2 = bx * bx + by * by;
          if (d2 < 1) {
            sy += (1 - d2) * browLift;
          }
        }
      }

      // 4. Subtle facial expression & mouth aperture
      if (smileAmt > 0.0002 || mouthOpen > 0.0002) {
        const mx = (sx - mouth.x) / mouthRadiusX;
        const my = (sy - mouth.y) / mouthRadiusY;
        const d2 = mx * mx + my * my;
        if (d2 < 1) {
          const fall = 1 - d2;
          // Smile lifts mouth corners slightly upward & outward
          if (smileAmt > 0) {
            const cornerWeight = Math.min(1, Math.abs(mx) * 1.2) * fall;
            sy += cornerWeight * smileAmt;
            sx -= mx * fall * smileAmt * 0.45;
          }
          // Mouth opening expands vertically away from mouth centerline
          if (mouthOpen > 0) {
            sy -= Math.sign(sy - mouth.y) * fall * mouthOpen;
          }
        }
      }

      // 5. Breathing in lower shoulder/chest region
      if (Math.abs(breathAmt) > 0.0002 && ny > faceCenterY + 0.16) {
        const bFactor = clamp((ny - (faceCenterY + 0.16)) / 0.35, 0, 1);
        sy += bFactor * breathAmt;
        sx -= (nx - 0.5) * bFactor * breathAmt * 0.5;
      }

      // Bilinear sampling from source RGBA
      const px = clamp(sx * width - 0.5, 0, width - 1.001);
      const py = clamp(sy * height - 0.5, 0, height - 1.001);
      const x0 = Math.floor(px);
      const y0 = Math.floor(py);
      const x1 = Math.min(width - 1, x0 + 1);
      const y1 = Math.min(height - 1, y0 + 1);
      const fxPix = px - x0;
      const fyPix = py - y0;

      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x1) * 4;
      const i01 = (y1 * width + x0) * 4;
      const i11 = (y1 * width + x1) * 4;
      const outIdx = (y * width + x) * 4;

      const w00 = (1 - fxPix) * (1 - fyPix);
      const w10 = fxPix * (1 - fyPix);
      const w01 = (1 - fxPix) * fyPix;
      const w11 = fxPix * fyPix;

      out[outIdx] = Math.round(
        (srcRgba[i00] ?? 0) * w00 +
          (srcRgba[i10] ?? 0) * w10 +
          (srcRgba[i01] ?? 0) * w01 +
          (srcRgba[i11] ?? 0) * w11,
      );
      out[outIdx + 1] = Math.round(
        (srcRgba[i00 + 1] ?? 0) * w00 +
          (srcRgba[i10 + 1] ?? 0) * w10 +
          (srcRgba[i01 + 1] ?? 0) * w01 +
          (srcRgba[i11 + 1] ?? 0) * w11,
      );
      out[outIdx + 2] = Math.round(
        (srcRgba[i00 + 2] ?? 0) * w00 +
          (srcRgba[i10 + 2] ?? 0) * w10 +
          (srcRgba[i01 + 2] ?? 0) * w01 +
          (srcRgba[i11 + 2] ?? 0) * w11,
      );
      out[outIdx + 3] = Math.round(
        (srcRgba[i00 + 3] ?? 255) * w00 +
          (srcRgba[i10 + 3] ?? 255) * w10 +
          (srcRgba[i01 + 3] ?? 255) * w01 +
          (srcRgba[i11 + 3] ?? 255) * w11,
      );
    }
  }

  return out;
}
