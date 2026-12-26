import type { PerformanceMode, PerformanceStats } from "@/types/ascii";
import { PerformanceMonitor } from "@/utils/performance-monitor";

export class PerformanceManager {
  private mode: PerformanceMode = "balanced";
  private monitor = new PerformanceMonitor();
  private lastConversionMs = 0;
  private lastRenderMs = 0;
  private currentFps = 0;
  private adaptiveScaleFactor = 1.0;
  private throttledFpsCap = 60;

  public setMode(mode: PerformanceMode): void {
    this.mode = mode;
    if (mode === "ultra-quality") {
      this.adaptiveScaleFactor = 1.0;
      this.throttledFpsCap = 60;
    } else if (mode === "battery-saver") {
      this.adaptiveScaleFactor = 0.72;
      this.throttledFpsCap = 30;
    } else {
      this.adaptiveScaleFactor = 1.0;
      this.throttledFpsCap = 60;
    }
  }

  public getMode(): PerformanceMode {
    return this.mode;
  }

  public recordConversion(ms: number): void {
    this.lastConversionMs = ms;
  }

  public recordRender(ms: number): void {
    this.lastRenderMs = ms;
  }

  public recordFrame(now: number): number {
    const snap = this.monitor.recordFrame(now, this.lastRenderMs);
    this.currentFps = snap.fps;

    // Adapt preview quality gracefully if render time exceeds budget or FPS dips in balanced mode
    if (this.mode === "balanced" && snap.fps >= 8) {
      if (snap.fps < 24 || snap.avgRenderMs > 26) {
        this.adaptiveScaleFactor = Math.max(0.62, this.adaptiveScaleFactor - 0.04);
        this.throttledFpsCap = 30;
      } else if (snap.fps > 45 && snap.avgRenderMs < 14) {
        this.adaptiveScaleFactor = Math.min(1.0, this.adaptiveScaleFactor + 0.04);
        this.throttledFpsCap = 60;
      }
    }
    return snap.fps;
  }

  public getMinFrameIntervalMs(): number {
    return this.throttledFpsCap <= 30 ? 32 : 0;
  }

  public getMaxActiveWaves(): number {
    if (this.mode === "battery-saver") return 3;
    if (this.throttledFpsCap <= 30) return 5;
    return 12;
  }

  public getRecommendedPreviewColumns(
    requestedColumns: number,
    isDraggingSlider: boolean,
  ): number {
    if (this.mode === "battery-saver") {
      const cap = isDraggingSlider ? 82 : Math.min(requestedColumns, 130);
      return Math.max(24, Math.round(cap));
    }
    if (this.mode === "balanced") {
      if (isDraggingSlider && requestedColumns > 150) {
        return Math.round(requestedColumns * 0.65);
      }
      return Math.max(24, Math.round(requestedColumns * this.adaptiveScaleFactor));
    }
    return requestedColumns;
  }

  public shouldThrottleCursorEffects(): boolean {
    return this.mode === "battery-saver";
  }

  public getStats(workerActive: boolean, gridCells: number): PerformanceStats {
    return {
      conversionMs: Number(this.lastConversionMs.toFixed(1)),
      renderMs: Number(this.lastRenderMs.toFixed(1)),
      fps: this.currentFps,
      workerActive,
      adaptiveScaleFactor: Number(this.adaptiveScaleFactor.toFixed(2)),
      gridCells,
    };
  }
}
