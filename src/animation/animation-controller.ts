import { CursorEffectsEngine, type PointerState } from "@/animation/cursor-effects";
import { MovingFontsEngine } from "@/animation/moving-fonts";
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
  private movingFontsEngine = new MovingFontsEngine();
  private rafId: number | null = null;
  private revealStartTime = 0;
  private revealActive = false;
  private lastTickTime = 0;
  private pointer: PointerState = { active: false, x: 0, y: 0, vx: 0, vy: 0 };
  private targetPointer: { active: boolean; x: number; y: number } = {
    active: false,
    x: 0,
    y: 0,
  };
  private pointerAuraStrength = 0;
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
    const prevMoving = this.context?.revealConfig.movingFonts;
    this.context = ctx;
    const movingActive = ctx.revealConfig.movingFonts && !ctx.reducedMotion;
    if (
      !this.revealActive &&
      !movingActive &&
      (!ctx.cursorConfig.enabled || this.cursorEngine.isSettled())
    ) {
      this.renderStatic(ctx);
    } else if (prevGrid !== ctx.grid || prevMoving !== ctx.revealConfig.movingFonts || movingActive) {
      this.ensureLoop();
    }
  }

  public updatePointer(active: boolean, x = 0, y = 0): void {
    const wasActive = this.targetPointer.active;
    this.targetPointer = { active, x, y };
    if (active && !wasActive) {
      // Snap initial entry coordinate cleanly so there is no sweep from (0, 0)
      this.pointer = { active: true, x, y, vx: 0, vy: 0 };
    } else {
      this.pointer.active = active;
    }
    if ((active || this.pointerAuraStrength > 0.01) && this.context?.cursorConfig.enabled) {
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

    const movingFontsAllowed = ctx.revealConfig.movingFonts && !ctx.reducedMotion;
    if (movingFontsAllowed) {
      const mfFrame = this.movingFontsEngine.evaluate(
        ctx.grid,
        ctx.revealConfig.movingFontsStyle,
        ctx.revealConfig.movingFontsSpeed,
        now / 1000,
      );
      needsNextFrame = true;
      if (combinedFrame) {
        for (let i = 0; i < combinedFrame.dx.length; i++) {
          combinedFrame.dx[i] = (combinedFrame.dx[i] ?? 0) + (mfFrame.dx[i] ?? 0);
          combinedFrame.dy[i] = (combinedFrame.dy[i] ?? 0) + (mfFrame.dy[i] ?? 0);
          combinedFrame.scale[i] = (combinedFrame.scale[i] ?? 1) * (mfFrame.scale[i] ?? 1);
          combinedFrame.alpha[i] = (combinedFrame.alpha[i] ?? 1) * (mfFrame.alpha[i] ?? 1);
          combinedFrame.glow[i] = Math.max(
            combinedFrame.glow[i] ?? 0,
            mfFrame.glow[i] ?? 0,
          );
        }
      } else {
        combinedFrame = mfFrame;
      }
    }

    const cursorAllowed =
      ctx.cursorConfig.enabled &&
      !ctx.reducedMotion &&
      !ctx.performanceManager.shouldThrottleCursorEffects();

    // Smooth exponential pointer tracking & aura fade across display refresh rates
    const dtSec = Math.min(0.05, Math.max(0.004, dtMs / 1000));
    const pointerLerp = 1 - Math.exp(-26 * dtSec);
    if (this.targetPointer.active) {
      const prevX = this.pointer.x;
      const prevY = this.pointer.y;
      this.pointer.x = prevX + (this.targetPointer.x - prevX) * pointerLerp;
      this.pointer.y = prevY + (this.targetPointer.y - prevY) * pointerLerp;
      this.pointer.vx = (this.pointer.x - prevX) / Math.max(0.004, dtSec) * 0.06;
      this.pointer.vy = (this.pointer.y - prevY) / Math.max(0.004, dtSec) * 0.06;
      this.pointerAuraStrength = Math.min(1, this.pointerAuraStrength + dtSec * 6.5);
    } else {
      this.pointer.vx *= Math.exp(-12 * dtSec);
      this.pointer.vy *= Math.exp(-12 * dtSec);
      this.pointerAuraStrength = Math.max(0, this.pointerAuraStrength - dtSec * 4.5);
    }

    if (cursorAllowed || !this.cursorEngine.isSettled() || this.pointerAuraStrength > 0.01) {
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

      if (
        !this.cursorEngine.isSettled() ||
        (cursorAllowed && this.pointer.active) ||
        this.pointerAuraStrength > 0.01
      ) {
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
      pointerAura:
        cursorAllowed && this.pointerAuraStrength > 0.01
          ? {
              x: this.pointer.x,
              y: this.pointer.y,
              radius: ctx.cursorConfig.radius,
              strength: this.pointerAuraStrength * Math.min(1.2, ctx.cursorConfig.intensity),
            }
          : null,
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
