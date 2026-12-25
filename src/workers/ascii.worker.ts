import { convertPixelsToAscii } from "@/core/ascii-engine";
import type { AsciiSettings, FacialLandmarksResult, GlyphMetric } from "@/types/ascii";

export interface WorkerConvertRequest {
  id: number;
  rgbaBuffer: ArrayBuffer;
  width: number;
  height: number;
  settings: AsciiSettings;
  glyphMetrics?: GlyphMetric[];
  landmarks?: FacialLandmarksResult | null;
  measuredAspectRatio?: number;
}

export interface WorkerConvertResponse {
  id: number;
  ok: boolean;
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

self.onmessage = (event: MessageEvent<WorkerConvertRequest>) => {
  const req = event.data;
  try {
    const rgba = new Uint8ClampedArray(req.rgbaBuffer);
    const converted = convertPixelsToAscii({
      rgba,
      width: req.width,
      height: req.height,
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
