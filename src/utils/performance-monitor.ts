export interface FrameBudgetSnapshot {
  fps: number;
  avgRenderMs: number;
  peakRenderMs: number;
  memoryUsedMb: number | null;
}

/**
 * Lightweight rolling frame timing and optional JS heap observer.
 */
export class PerformanceMonitor {
  private timestamps: number[] = [];
  private renderDurations: number[] = [];
  private peakRenderMs = 0;

  public recordFrame(now: number, renderMs: number): FrameBudgetSnapshot {
    this.timestamps.push(now);
    const cutoff = now - 1000;
    while (this.timestamps.length > 0 && (this.timestamps[0] ?? 0) < cutoff) {
      this.timestamps.shift();
    }

    this.renderDurations.push(renderMs);
    if (this.renderDurations.length > 30) {
      this.renderDurations.shift();
    }
    if (renderMs > this.peakRenderMs) {
      this.peakRenderMs = renderMs;
    }

    const avgRenderMs =
      this.renderDurations.length > 0
        ? this.renderDurations.reduce((a, b) => a + b, 0) /
          this.renderDurations.length
        : 0;

    const perfWithMemory = performance as Performance & {
      memory?: { usedJSHeapSize: number };
    };
    const memoryUsedMb = perfWithMemory.memory
      ? Number((perfWithMemory.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1))
      : null;

    return {
      fps: this.timestamps.length,
      avgRenderMs: Number(avgRenderMs.toFixed(2)),
      peakRenderMs: Number(this.peakRenderMs.toFixed(2)),
      memoryUsedMb,
    };
  }

  public reset(): void {
    this.timestamps = [];
    this.renderDurations = [];
    this.peakRenderMs = 0;
  }
}
