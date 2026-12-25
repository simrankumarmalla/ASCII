import { CursorEffectsEngine, type PointerState } from "@/animation/cursor-effects";
import { RevealEngine } from "@/animation/reveal-engine";
import { renderAsciiToCanvas, type DynamicCellFrame } from "@/rendering/canvas-renderer";
import { computeRenderCellMetrics } from "@/rendering/glyph-cache";
import { PerformanceManager } from "@/rendering/performance-manager";
import type {
  AsciiGridResult,
  AsciiSettings,
  CursorConfig,
  FacialLandmarksResult,
  RevealConfig,
} from "@/types/ascii";

export interface ControllerFrameContext {
  canvas: HTMLCanvasElement;
  grid: AsciiGridResult;
  settings: AsciiSettings;
  revealConfig: RevealConfig;
  cursorConfig: CursorConfig;
  zoom: number;
  landmarks?: FacialLandmarksResult | null;
  showLandmarksOverlay?: boolean;
  performanceManager: PerformanceManager;
  reducedMotion?: boolean;
}

export class AsciiAnimationController {
  private revealEngine = new RevealEngine();
  private cursorEngine = new CursorEffectsEngine();
  private rafId: number | null = null;
  private revealStartTime = 0;
  private revealActive = false;
  private lastTickTime = 0;
  private pointer: PointerState = { active: false, x: 0, y: 0, vx: 0, vy: 0 };
  private context: ControllerFrameContext | null = null;

  public startReveal(ctx: ControllerFrameContext): void {
    this.context = ctx;
    if (ctx.reducedMotion || ctx.revealConfig.mode === "none") {
      this.revealActive = false;
      this.renderStatic(ctx);
      return;
    }
    this.revealStartTime = performance.now();
    this.revealActive = true;
    this.ensureLoop();
  }

  public updateContext(ctx: ControllerFrameContext): void {
    const prevGrid = this.context?.grid;
    this.context = ctx;
    if (!this.revealActive && (!ctx.cursorConfig.enabled || this.cursorEngine.isSettled())) {
      this.renderStatic(ctx);
    } else if (prevGrid !== ctx.grid) {
      this.ensureLoop();
    }
  }

  public updatePointer(active: boolean, x = 0, y = 0): void {
    const dx = x - this.pointer.x;
    const dy = y - this.pointer.y;
    this.pointer = {
      active,
      x,
      y,
      vx: active ? dx * 0.25 : 0,
      vy: active ? dy * 0.25 : 0,
    };
    if (active && this.context?.cursorConfig.enabled) {
      this.ensureLoop();
    }
  }

  public triggerExplosion(x: number, y: number): void {
    if (!this.context?.cursorConfig.enabled) return;
    this.cursorEngine.triggerExplosion(x, y);
    this.ensureLoop();
  }

  public triggerReassembly(): void {
    this.cursorEngine.triggerReassembly();
    this.ensureLoop();
  }

  public renderStatic(ctx: ControllerFrameContext): void {
    const renderMs = renderAsciiToCanvas(ctx.canvas, ctx.grid, ctx.settings, {
      zoom: ctx.zoom,
      backgroundEffect: ctx.revealConfig.backgroundEffect,
      landmarksOverlay: ctx.landmarks,
      showLandmarksOverlay: ctx.showLandmarksOverlay,
    });
    ctx.performanceManager.recordRender(renderMs);
  }

  private ensureLoop(): void {
    if (this.rafId !== null || typeof requestAnimationFrame === "undefined") return;
    this.lastTickTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.rafId = null;
    const ctx = this.context;
    if (!ctx) return;

    const dtMs = Math.max(4, now - this.lastTickTime);
    this.lastTickTime = now;
    ctx.performanceManager.recordFrame(now);

    const metrics = computeRenderCellMetrics(ctx.settings, 1);
    let combinedFrame: DynamicCellFrame | null = null;
    let needsNextFrame = false;

    if (this.revealActive && !ctx.reducedMotion && ctx.revealConfig.mode !== "none") {
      const elapsed = now - this.revealStartTime;
      const rev = this.revealEngine.evaluate(
        ctx.grid,
        ctx.revealConfig,
        elapsed,
        metrics.cellWidth,
        metrics.cellHeight,
      );
      combinedFrame = rev.frame;
      if (rev.completed) {
        this.revealActive = false;
      } else {
        needsNextFrame = true;
      }
    }

    const cursorAllowed =
      ctx.cursorConfig.enabled &&
      !ctx.reducedMotion &&
      !ctx.performanceManager.shouldThrottleCursorEffects();

    if (cursorAllowed || !this.cursorEngine.isSettled()) {
      const curFrame = this.cursorEngine.step(
        ctx.grid.columns,
        ctx.grid.rows,
        metrics.cellWidth,
        metrics.cellHeight,
        ctx.cursorConfig,
        this.pointer,
        dtMs,
        now / 1000,
      );

      if (!this.cursorEngine.isSettled() || (cursorAllowed && this.pointer.active)) {
        needsNextFrame = true;
      }

      if (combinedFrame) {
        // Sum reveal and cursor transforms cleanly
        for (let i = 0; i < combinedFrame.dx.length; i++) {
          combinedFrame.dx[i] = (combinedFrame.dx[i] ?? 0) + (curFrame.dx[i] ?? 0);
          combinedFrame.dy[i] = (combinedFrame.dy[i] ?? 0) + (curFrame.dy[i] ?? 0);
          combinedFrame.scale[i] = (combinedFrame.scale[i] ?? 1) * (curFrame.scale[i] ?? 1);
          combinedFrame.glow[i] = Math.max(
            combinedFrame.glow[i] ?? 0,
            curFrame.glow[i] ?? 0,
          );
        }
      } else {
        combinedFrame = curFrame;
      }
    }

    const renderMs = renderAsciiToCanvas(ctx.canvas, ctx.grid, ctx.settings, {
      zoom: ctx.zoom,
      dynamicFrame: combinedFrame,
      backgroundEffect: ctx.revealConfig.backgroundEffect,
      landmarksOverlay: ctx.landmarks,
      showLandmarksOverlay: ctx.showLandmarksOverlay,
    });
    ctx.performanceManager.recordRender(renderMs);

    if (needsNextFrame) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.context = null;
  }
}
