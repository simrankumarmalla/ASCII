import { triggerBlobDownload } from "@/export/txt-exporter";
import { computeCanvasLogicalSize, renderAsciiToCanvas } from "@/rendering/canvas-renderer";
import type { AsciiGridResult, AsciiSettings, ExportOptions } from "@/types/ascii";
import { clamp, sanitizeFilename } from "@/utils/escape";

export async function createAsciiRasterBlob(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options: ExportOptions,
): Promise<Blob> {
  const effectiveSettings: AsciiSettings = {
    ...settings,
    fontFamily: options.fontFamily,
    foregroundColor: options.foregroundColor,
    backgroundColor: options.backgroundColor,
    transparentBackground: options.format === "png" ? options.transparentPng : false,
  };

  const baseLayout = computeCanvasLogicalSize(grid, effectiveSettings, 1);
  const scale = clamp(options.scale || 2, 1, 4);
  let targetW = options.customWidth ?? Math.round(baseLayout.width * scale);
  let targetH = options.customHeight ?? Math.round(baseLayout.height * scale);

  // Guard against browser canvas max-area OOM (cap at 4096px edge)
  const maxEdge = 4096;
  if (Math.max(targetW, targetH) > maxEdge) {
    const down = maxEdge / Math.max(targetW, targetH);
    targetW = Math.round(targetW * down);
    targetH = Math.round(targetH * down);
  }

  const zoomX = targetW / Math.max(1, baseLayout.width);
  const canvas = document.createElement("canvas");
  renderAsciiToCanvas(canvas, grid, effectiveSettings, {
    zoom: zoomX,
    dpr: 1,
    forceTransparentBg: options.format === "png" && options.transparentPng,
  });

  const mime = options.format === "jpg" ? "image/jpeg" : "image/png";
  const quality = options.format === "jpg" ? clamp(options.jpgQuality, 0.1, 1) : 1.0;

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Failed to encode ${options.format.toUpperCase()} image.`));
          return;
        }
        resolve(blob);
      },
      mime,
      quality,
    );
  });
}

export async function downloadAsciiRaster(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options: ExportOptions,
): Promise<void> {
  const blob = await createAsciiRasterBlob(grid, settings, options);
  const ext = options.format === "jpg" ? "jpg" : "png";
  triggerBlobDownload(blob, `${sanitizeFilename(options.filename)}.${ext}`);
}
