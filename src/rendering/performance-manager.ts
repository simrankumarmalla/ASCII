import type { PerformanceMode, PerformanceStats } from "@/types/ascii";

export class PerformanceManager {
  private mode: PerformanceMode = "balanced";
  private frameTimestamps: number[] = [];
  private lastConversionMs = 0;
  private lastRenderMs = 0;
  private adaptiveScaleFactor = 1.0;

  public setMode(mode: PerformanceMode): void {
    this.mode = mode;
    if (mode === "ultra-quality") {
      this.adaptiveScaleFactor = 1.0;
    } else if (mode === "battery-saver") {
      this.adaptiveScaleFactor = 0.72;
    } else {
      this.adaptiveScaleFactor = 1.0;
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
    this.frameTimestamps.push(now);
    const cutoff = now - 1000;
    while (this.frameTimestamps.length > 0 && (this.frameTimestamps[0] ?? 0) < cutoff) {
      this.frameTimestamps.shift();
    }
    const fps = this.frameTimestamps.length;

    // Adapt preview quality gracefully if browser falls below 24fps in balanced mode
    if (this.mode === "balanced" && this.frameTimestamps.length >= 10) {
      if (fps < 22) {
        this.adaptiveScaleFactor = Math.max(0.65, this.adaptiveScaleFactor - 0.05);
      } else if (fps > 48 && this.adaptiveScaleFactor < 1.0) {
        this.adaptiveScaleFactor = Math.min(1.0, this.adaptiveScaleFactor + 0.04);
      }
    }
    return fps;
  }

  public getRecommendedPreviewColumns(requestedColumns: number, isDraggingSlider: boolean): number {
    if (this.mode === "battery-saver") {
      const cap = isDraggingSlider ? 90 : Math.min(requestedColumns, 140);
      return Math.max(24, Math.round(cap));
    }
    if (this.mode === "balanced") {
      if (isDraggingSlider && requestedColumns > 160) {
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
      fps: this.frameTimestamps.length,
      workerActive,
      adaptiveScaleFactor: Number(this.adaptiveScaleFactor.toFixed(2)),
      gridCells,
    };
  }
}
