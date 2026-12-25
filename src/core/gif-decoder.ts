import { GifReader } from "omggif";
import type { GifFrameData } from "@/types/ascii";

/**
 * Decode an animated or static GIF buffer into composited RGBA frames for static frame selection.
 */
export function decodeGifFrames(bytes: Uint8Array, maxFrames = 60): GifFrameData[] {
  const reader = new GifReader(bytes);
  const frameCount = Math.min(reader.numFrames(), maxFrames);
  const width = reader.width;
  const height = reader.height;

  if (width <= 0 || height <= 0 || frameCount <= 0) {
    throw new Error("GIF contains no valid frames or has invalid dimensions.");
  }

  const frames: GifFrameData[] = [];
  const canvasBuffer = new Uint8ClampedArray(width * height * 4);
  let previousBuffer: Uint8ClampedArray | null = null;

  for (let i = 0; i < frameCount; i++) {
    const info = reader.frameInfo(i);
    if (info.disposal === 3) {
      previousBuffer = new Uint8ClampedArray(canvasBuffer);
    }

    const frameRgba = new Uint8ClampedArray(width * height * 4);
    reader.decodeAndBlitFrameRGBA(i, frameRgba);

    // Blit non-transparent pixels onto cumulative buffer
    for (let p = 0; p < canvasBuffer.length; p += 4) {
      const a = frameRgba[p + 3] ?? 0;
      if (a > 0) {
        canvasBuffer[p] = frameRgba[p] ?? 0;
        canvasBuffer[p + 1] = frameRgba[p + 1] ?? 0;
        canvasBuffer[p + 2] = frameRgba[p + 2] ?? 0;
        canvasBuffer[p + 3] = a;
      }
    }

    frames.push({
      index: i,
      delayMs: Math.max(20, (info.delay || 10) * 10),
      width,
      height,
      rgba: new Uint8ClampedArray(canvasBuffer),
    });

    // Apply disposal method for subsequent frame
    if (info.disposal === 2) {
      for (let y = info.y; y < info.y + info.height; y++) {
        for (let x = info.x; x < info.x + info.width; x++) {
          if (x >= 0 && x < width && y >= 0 && y < height) {
            const idx = (y * width + x) * 4;
            canvasBuffer[idx] = 0;
            canvasBuffer[idx + 1] = 0;
            canvasBuffer[idx + 2] = 0;
            canvasBuffer[idx + 3] = 0;
          }
        }
      }
    } else if (info.disposal === 3 && previousBuffer) {
      canvasBuffer.set(previousBuffer);
    }
  }

  return frames;
}
