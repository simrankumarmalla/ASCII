import { triggerBlobDownload } from "@/export/txt-exporter";
import { computeCanvasLogicalSize, renderAsciiToCanvas, type DynamicCellFrame } from "@/rendering/canvas-renderer";
import type { AsciiGridResult, AsciiSettings } from "@/types/ascii";
import { clamp, sanitizeFilename } from "@/utils/escape";

export interface GifEncodeFrameSource {
  grid: AsciiGridResult;
  dynamicFrame?: DynamicCellFrame | null;
}

export interface GifExportParams {
  frames: GifEncodeFrameSource[];
  settings: AsciiSettings;
  fps: number;
  loop: boolean;
  filename: string;
  maxWidth?: number;
  onProgress?: (percent: number) => void;
}

/**
 * Encode a sequence of ASCII frames into a genuine animated GIF binary using gifenc.
 * Automatically caps resolution to guard browser memory limits.
 */
export async function createAnimatedAsciiGifBlob(params: GifExportParams): Promise<Blob> {
  const { frames, settings, fps, loop, onProgress } = params;
  if (frames.length === 0) {
    throw new Error("No frames provided for animated GIF export.");
  }

  const firstGrid = frames[0]!.grid;
  const baseLayout = computeCanvasLogicalSize(firstGrid, settings, 1);
  const maxEdge = clamp(params.maxWidth ?? 720, 160, 1080);
  const zoom = Math.min(1.5, maxEdge / Math.max(baseLayout.width, baseLayout.height));

  const { applyPalette, GIFEncoder, quantize } = await import("gifenc");
  const canvas = document.createElement("canvas");
  const delayMs = Math.round(1000 / clamp(fps, 2, 30));
  const encoder = GIFEncoder();

  const renderSettings: AsciiSettings = {
    ...settings,
    transparentBackground: false,
  };

  for (let i = 0; i < frames.length; i++) {
    const src = frames[i]!;
    renderAsciiToCanvas(canvas, src.grid, renderSettings, {
      zoom,
      dpr: 1,
      dynamicFrame: src.dynamicFrame ?? null,
      forceTransparentBg: false,
    });

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("2D context unavailable during GIF encoding.");
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const palette = quantize(data, 128);
    const indexed = applyPalette(data, palette);

    encoder.writeFrame(indexed, width, height, {
      palette,
      delay: delayMs,
      repeat: i === 0 ? (loop ? 0 : -1) : undefined,
    });

    onProgress?.(Math.round(((i + 1) / frames.length) * 100));
    // Yield to UI event loop every 3 frames so browser never freezes
    if (i % 3 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  encoder.finish();
  const bytes = encoder.bytes();
  return new Blob([new Uint8Array(bytes)], { type: "image/gif" });
}

export async function downloadAnimatedAsciiGif(params: GifExportParams): Promise<void> {
  const blob = await createAnimatedAsciiGifBlob(params);
  triggerBlobDownload(blob, `${sanitizeFilename(params.filename)}.gif`);
}
