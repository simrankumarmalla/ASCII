import { convertPixelsToAscii } from "@/core/ascii-engine";
import type { AsciiSettings, FacialLandmarksResult, GlyphMetric } from "@/types/ascii";

export interface WorkerConvertRequest {
  id: number;
  imageKey: string;
  rgbaBuffer?: ArrayBuffer;
  width?: number;
  height?: number;
  settings: AsciiSettings;
  glyphMetrics?: GlyphMetric[];
  landmarks?: FacialLandmarksResult | null;
  measuredAspectRatio?: number;
}

export interface WorkerConvertResponse {
  id: number;
  ok: boolean;
  needsImage?: boolean;
  error?: string;
  result?: {
    columns: number;
    rows: number;
    lines: string[];
    text: string;
    cells: string[];
    colorsBuffer: ArrayBuffer;
    luminanceBuffer: ArrayBuffer;
    edgesBuffer: ArrayBuffer;
    alphaMaskBuffer: ArrayBuffer;
    processingMs: number;
    algorithmUsed: AsciiSettings["algorithm"];
    cellAspectRatio: number;
  };
}

let cachedKey = "";
let cachedRgba: Uint8ClampedArray | null = null;
let cachedWidth = 0;
let cachedHeight = 0;

self.onmessage = (event: MessageEvent<WorkerConvertRequest>) => {
  const req = event.data;
  try {
    if (req.rgbaBuffer && req.width && req.height) {
      cachedKey = req.imageKey;
      cachedRgba = new Uint8ClampedArray(req.rgbaBuffer);
      cachedWidth = req.width;
      cachedHeight = req.height;
    }

    if (!cachedRgba || cachedKey !== req.imageKey) {
      const missing: WorkerConvertResponse = {
        id: req.id,
        ok: false,
        needsImage: true,
        error: "Worker cache miss; resending image buffer.",
      };
      (self as unknown as Worker).postMessage(missing);
      return;
    }

    const converted = convertPixelsToAscii({
      rgba: cachedRgba,
      width: cachedWidth,
      height: cachedHeight,
      settings: req.settings,
      glyphMetrics: req.glyphMetrics,
      landmarks: req.landmarks,
      measuredAspectRatio: req.measuredAspectRatio,
    });

    const colorsBuffer = converted.colors.buffer as ArrayBuffer;
    const luminanceBuffer = converted.luminance.buffer as ArrayBuffer;
    const edgesBuffer = converted.edges.buffer as ArrayBuffer;
    const alphaMaskBuffer = converted.alphaMask.buffer as ArrayBuffer;

    const payload: WorkerConvertResponse = {
      id: req.id,
      ok: true,
      result: {
        columns: converted.columns,
        rows: converted.rows,
        lines: converted.lines,
        text: converted.text,
        cells: converted.cells,
        colorsBuffer,
        luminanceBuffer,
        edgesBuffer,
        alphaMaskBuffer,
        processingMs: converted.processingMs,
        algorithmUsed: converted.algorithmUsed,
        cellAspectRatio: converted.cellAspectRatio,
      },
    };

    (self as unknown as Worker).postMessage(payload, [
      colorsBuffer,
      luminanceBuffer,
      edgesBuffer,
      alphaMaskBuffer,
    ]);
  } catch (err) {
    const payload: WorkerConvertResponse = {
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : "Worker ASCII conversion failed.",
    };
    (self as unknown as Worker).postMessage(payload);
  }
};
