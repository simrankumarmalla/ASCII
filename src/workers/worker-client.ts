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
  reject: (error: Error & { needsImage?: boolean }) => void;
}

class AsciiWorkerClient {
  private worker: Worker | null = null;
  private workerFailed = false;
  private nextId = 1;
  private latestIssuedId = 0;
  private pending = new Map<number, PendingJob>();
  private lastRgbaRef: Uint8ClampedArray | null = null;
  private currentImageKey = "";
  private imageSeq = 0;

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
            const err = new Error(msg.error ?? "ASCII conversion worker failed.") as Error & {
              needsImage?: boolean;
            };
            err.needsImage = msg.needsImage;
            job.reject(err);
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
          this.lastRgbaRef = null;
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

  private runDispatch(
    worker: Worker,
    request: WorkerConvertRequest,
    transferables: Transferable[],
  ): Promise<AsciiGridResult> {
    return new Promise<AsciiGridResult>((resolve, reject) => {
      this.pending.set(request.id, { resolve, reject });
      worker.postMessage(request, transferables);
    });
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

    const needsImageUpload = this.lastRgbaRef !== rgba;
    if (needsImageUpload) {
      this.lastRgbaRef = rgba;
      this.currentImageKey = `img-${++this.imageSeq}`;
    }

    try {
      let result: AsciiGridResult;
      if (needsImageUpload) {
        const copyBuffer = new Uint8ClampedArray(rgba).buffer;
        result = await this.runDispatch(
          worker,
          {
            id: jobId,
            imageKey: this.currentImageKey,
            rgbaBuffer: copyBuffer,
            width,
            height,
            settings,
            glyphMetrics,
            landmarks,
            measuredAspectRatio,
          },
          [copyBuffer],
        );
      } else {
        try {
          result = await this.runDispatch(
            worker,
            {
              id: jobId,
              imageKey: this.currentImageKey,
              settings,
              glyphMetrics,
              landmarks,
              measuredAspectRatio,
            },
            [],
          );
        } catch (err) {
          if ((err as { needsImage?: boolean }).needsImage) {
            const retryId = this.nextId++;
            this.latestIssuedId = retryId;
            const copyBuffer = new Uint8ClampedArray(rgba).buffer;
            result = await this.runDispatch(
              worker,
              {
                id: retryId,
                imageKey: this.currentImageKey,
                rgbaBuffer: copyBuffer,
                width,
                height,
                settings,
                glyphMetrics,
                landmarks,
                measuredAspectRatio,
              },
              [copyBuffer],
            );
          } else {
            throw err;
          }
        }
      }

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
    this.lastRgbaRef = null;
    this.pending.clear();
  }
}

export const asciiWorkerClient = new AsciiWorkerClient();
