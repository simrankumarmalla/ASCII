import { convertPixelsToAscii } from "@/core/ascii-engine";
import { resolveCharacterRamp } from "@/core/character-density";
import { measureFontCellAspectRatio, measureFontGlyphMetrics } from "@/core/glyph-mapper";
import type {
  AsciiGridResult,
  AsciiSettings,
  FacialLandmarksResult,
} from "@/types/ascii";
import type { WorkerConvertRequest, WorkerConvertResponse } from "@/workers/ascii.worker";

interface PendingJob {
  resolve: (result: AsciiGridResult) => void;
  reject: (error: Error) => void;
}

class AsciiWorkerClient {
  private worker: Worker | null = null;
  private workerFailed = false;
  private nextId = 1;
  private latestIssuedId = 0;
  private pending = new Map<number, PendingJob>();

  private ensureWorker(): Worker | null {
    if (this.workerFailed || typeof Worker === "undefined") {
      return null;
    }
    if (!this.worker) {
      try {
        this.worker = new Worker(new URL("./ascii.worker.ts", import.meta.url));
        this.worker.onmessage = (event: MessageEvent<WorkerConvertResponse>) => {
          const msg = event.data;
          const job = this.pending.get(msg.id);
          if (!job) return;
          this.pending.delete(msg.id);

          if (!msg.ok || !msg.result) {
            job.reject(new Error(msg.error ?? "ASCII conversion worker failed."));
            return;
          }

          const r = msg.result;
          job.resolve({
            columns: r.columns,
            rows: r.rows,
            lines: r.lines,
            text: r.text,
            cells: r.cells,
            colors: new Uint8ClampedArray(r.colorsBuffer),
            luminance: new Float32Array(r.luminanceBuffer),
            edges: new Float32Array(r.edgesBuffer),
            alphaMask: new Uint8Array(r.alphaMaskBuffer),
            processingMs: r.processingMs,
            algorithmUsed: r.algorithmUsed,
            cellAspectRatio: r.cellAspectRatio,
          });
        };
        this.worker.onerror = () => {
          this.workerFailed = true;
          this.worker?.terminate();
          this.worker = null;
          for (const [, job] of this.pending) {
            job.reject(new Error("Web Worker crashed; falling back to synchronous conversion."));
          }
          this.pending.clear();
        };
      } catch {
        this.workerFailed = true;
        return null;
      }
    }
    return this.worker;
  }

  public isUsingWorker(): boolean {
    return !this.workerFailed && typeof Worker !== "undefined";
  }

  public async convert(
    rgba: Uint8ClampedArray,
    width: number,
    height: number,
    settings: AsciiSettings,
    landmarks?: FacialLandmarksResult | null,
  ): Promise<{ result: AsciiGridResult; jobId: number; isLatest: boolean }> {
    const jobId = this.nextId++;
    this.latestIssuedId = jobId;

    const rampChars = resolveCharacterRamp(settings.rampId, settings.customCharset);
    const glyphMetrics =
      settings.algorithm === "glyph" || settings.algorithm === "high-detail"
        ? measureFontGlyphMetrics(rampChars, settings.fontFamily)
        : undefined;
    const measuredAspectRatio = measureFontCellAspectRatio(settings.fontFamily);

    const worker = this.ensureWorker();
    if (!worker) {
      const result = convertPixelsToAscii({
        rgba,
        width,
        height,
        settings,
        glyphMetrics,
        landmarks,
        measuredAspectRatio,
      });
      return { result, jobId, isLatest: jobId === this.latestIssuedId };
    }

    try {
      const copyBuffer = new Uint8ClampedArray(rgba).buffer;
      const request: WorkerConvertRequest = {
        id: jobId,
        rgbaBuffer: copyBuffer,
        width,
        height,
        settings,
        glyphMetrics,
        landmarks,
        measuredAspectRatio,
      };

      const result = await new Promise<AsciiGridResult>((resolve, reject) => {
        this.pending.set(jobId, { resolve, reject });
        worker.postMessage(request, [copyBuffer]);
      });

      return { result, jobId, isLatest: jobId === this.latestIssuedId };
    } catch {
      // Automatic resilient main-thread fallback if worker errors
      const result = convertPixelsToAscii({
        rgba,
        width,
        height,
        settings,
        glyphMetrics,
        landmarks,
        measuredAspectRatio,
      });
      return { result, jobId, isLatest: jobId === this.latestIssuedId };
    }
  }

  public dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.pending.clear();
  }
}

export const asciiWorkerClient = new AsciiWorkerClient();
