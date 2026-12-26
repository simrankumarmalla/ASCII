import { CharacterCyclingEngine } from "@/animation/character-cycling";
import { CursorEffectsEngine, type PointerState } from "@/animation/cursor-effects";
import { MovingFontsEngine } from "@/animation/moving-fonts";
import { RevealEngine } from "@/animation/reveal-engine";
import { DEFAULT_CHARACTER_MOTION_CONFIG, DEFAULT_WAVE_CONFIG } from "@/core/presets";
import { WaveEngine } from "@/interaction/wave-engine";
import { renderAsciiToCanvas, type DynamicCellFrame } from "@/rendering/canvas-renderer";
import { computeRenderCellMetrics } from "@/rendering/glyph-cache";
import { PerformanceManager } from "@/rendering/performance-manager";
import type {
  AsciiGridResult,
  AsciiSettings,
  CharacterMotionConfig,
  CursorConfig,
  FacialLandmarksResult,
  RevealConfig,
  WaveConfig,
} from "@/types/ascii";

export interface ControllerFrameContext {
  canvas: HTMLCanvasElement;
  grid: AsciiGridResult;
  settings: AsciiSettings;
  revealConfig: RevealConfig;
  cursorConfig: CursorConfig;
  waveConfig?: WaveConfig;
  characterMotionConfig?: CharacterMotionConfig;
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
  private waveEngine = new WaveEngine();
  private characterEngine = new CharacterCyclingEngine();

  private scratchCount = 0;
  private scratchDx = new Float32Array(0);
  private scratchDy = new Float32Array(0);
  private scratchScale = new Float32Array(0);
  private scratchAlpha = new Float32Array(0);
  private scratchGlow = new Float32Array(0);
  private scratchChars: (string | undefined)[] = [];

  private rafId: number | null = null;
  private revealStartTime = 0;
  private revealActive = false;
  private lastTickTime = 0;
  private lastRenderTickTime = 0;
  private pointer: PointerState = { active: false, x: 0, y: 0, vx: 0, vy: 0 };
  private targetPointer: { active: boolean; x: number; y: number } = {
    active: false,
    x: 0,
    y: 0,
  };
  private pointerAuraStrength = 0;
  private context: ControllerFrameContext | null = null;
  private visibilityBound = false;

  private ensureVisibilityListener(): void {
    if (this.visibilityBound || typeof document === "undefined") return;
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    this.visibilityBound = true;
  }

  private handleVisibilityChange = (): void => {
    if (typeof document === "undefined") return;
    if (document.hidden) {
      if (this.rafId !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      return;
    }

    // Resume cleanly without large elapsed delta jump
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.lastTickTime = now;
    this.lastRenderTickTime = now;
    if (this.context && this.shouldRunLoop(this.context)) {
      this.ensureLoop();
    }
  };

  private ensureScratch(count: number): void {
    if (this.scratchCount !== count) {
      this.scratchCount = count;
      this.scratchDx = new Float32Array(count);
      this.scratchDy = new Float32Array(count);
      this.scratchScale = new Float32Array(count);
      this.scratchAlpha = new Float32Array(count);
      this.scratchGlow = new Float32Array(count);
      this.scratchChars = new Array(count);
    }
    this.scratchDx.fill(0);
    this.scratchDy.fill(0);
    this.scratchScale.fill(1);
    this.scratchAlpha.fill(1);
    this.scratchGlow.fill(0);
    this.scratchChars.fill(undefined);
  }

  private mergeTransformIntoScratch(frame: DynamicCellFrame, count: number): void {
    for (let i = 0; i < count; i++) {
      this.scratchDx[i] = (this.scratchDx[i] ?? 0) + (frame.dx[i] ?? 0);
      this.scratchDy[i] = (this.scratchDy[i] ?? 0) + (frame.dy[i] ?? 0);
      this.scratchScale[i] = (this.scratchScale[i] ?? 1) * (frame.scale[i] ?? 1);
      this.scratchAlpha[i] = (this.scratchAlpha[i] ?? 1) * (frame.alpha[i] ?? 1);
      this.scratchGlow[i] = Math.max(this.scratchGlow[i] ?? 0, frame.glow[i] ?? 0);
      if (frame.charOverrides && frame.charOverrides[i] !== undefined) {
        this.scratchChars[i] = frame.charOverrides[i];
      }
    }
  }

  private shouldRunLoop(ctx: ControllerFrameContext): boolean {
    if (ctx.reducedMotion) return false;
    const motionCfg = ctx.characterMotionConfig ?? DEFAULT_CHARACTER_MOTION_CONFIG;
    const motionActive = motionCfg.enabled && motionCfg.playing;
    const movingActive = ctx.revealConfig.movingFonts;
    const wavePending = !this.waveEngine.isSettled();
    const cursorActive =
      (ctx.cursorConfig.enabled && (this.pointer.active || !this.cursorEngine.isSettled())) ||
      this.pointerAuraStrength > 0.01;
    return this.revealActive || movingActive || motionActive || wavePending || cursorActive;
  }

  public startReveal(ctx: ControllerFrameContext): void {
    this.ensureVisibilityListener();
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
    this.ensureVisibilityListener();
    const prevMotionEnabled = this.context?.characterMotionConfig?.enabled ?? false;
    const prevRampKey = this.context
      ? `${this.context.settings.rampId}:${this.context.settings.customCharset}`
      : "";
    const nextMotion = ctx.characterMotionConfig ?? DEFAULT_CHARACTER_MOTION_CONFIG;
    const nextRampKey = `${ctx.settings.rampId}:${ctx.settings.customCharset}`;

    this.context = ctx;

    // When character set changes while motion is enabled, re-sync phase gracefully
    if (prevRampKey && prevRampKey !== nextRampKey && !nextMotion.enabled) {
      this.characterEngine.reset();
    }

    if (prevMotionEnabled && !nextMotion.enabled) {
      this.characterEngine.reset();
    }

    if (!this.shouldRunLoop(ctx)) {
      if (nextMotion.enabled && !nextMotion.playing && !ctx.reducedMotion) {
        // Render frozen paused character frame so UI updates match paused glyphs immediately
        this.renderSingleStep(ctx);
      } else {
        this.renderStatic(ctx);
      }
      return;
    }

    this.ensureLoop();
  }

  public updatePointer(active: boolean, x = 0, y = 0): void {
    const wasActive = this.targetPointer.active;
    this.targetPointer = { active, x, y };
    if (active && !wasActive) {
      this.pointer = { active: true, x, y, vx: 0, vy: 0 };
    } else {
      this.pointer.active = active;
    }
    if ((active || this.pointerAuraStrength > 0.01) && this.context?.cursorConfig.enabled) {
      this.ensureLoop();
    }
  }

  public triggerWaveAt(x: number, y: number, strengthScale = 1.0): void {
    if (!this.context || this.context.reducedMotion) return;
    const waveCfg = this.context.waveConfig ?? DEFAULT_WAVE_CONFIG;
    if (!waveCfg.enabled) return;
    const maxWaves = this.context.performanceManager.getMaxActiveWaves();
    this.waveEngine.triggerWave(x, y, waveCfg.style, strengthScale, maxWaves);
    this.ensureLoop();
  }

  public clearWaves(): void {
    this.waveEngine.clear();
    if (this.context && !this.shouldRunLoop(this.context)) {
      this.renderStatic(this.context);
    }
  }

  public resetCharacterMotion(): void {
    this.characterEngine.reset();
    if (this.context) {
      if (this.shouldRunLoop(this.context)) {
        this.ensureLoop();
      } else {
        this.renderStatic(this.context);
      }
    }
  }

  public triggerExplosion(x: number, y: number): void {
    if (!this.context) return;
    const waveCfg = this.context.waveConfig ?? DEFAULT_WAVE_CONFIG;
    if (waveCfg.enabled) {
      this.triggerWaveAt(x, y, 1.05);
    }
    if (this.context.cursorConfig.enabled) {
      this.cursorEngine.triggerExplosion(x, y);
      this.ensureLoop();
    }
  }

  public triggerReassembly(): void {
    this.cursorEngine.triggerReassembly();
    this.waveEngine.clear();
    this.ensureLoop();
  }

  public getWaveEngine(): WaveEngine {
    return this.waveEngine;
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

  private renderSingleStep(ctx: ControllerFrameContext): void {
    const motionCfg = ctx.characterMotionConfig ?? DEFAULT_CHARACTER_MOTION_CONFIG;
    const charResult = this.characterEngine.step(
      ctx.grid,
      ctx.settings,
      motionCfg,
      0,
      this.waveEngine.getWaveEnergyBuffer(),
    );
    const count = ctx.grid.columns * ctx.grid.rows;
    this.ensureScratch(count);
    if (charResult) {
      this.scratchChars = charResult.charOverrides;
      for (let i = 0; i < count; i++) {
        this.scratchGlow[i] = charResult.glowBoost[i] ?? 0;
      }
    }
    const renderMs = renderAsciiToCanvas(ctx.canvas, ctx.grid, ctx.settings, {
      zoom: ctx.zoom,
      dynamicFrame: charResult
        ? {
            dx: this.scratchDx,
            dy: this.scratchDy,
            scale: this.scratchScale,
            alpha: this.scratchAlpha,
            glow: this.scratchGlow,
            charOverrides: this.scratchChars,
          }
        : null,
      backgroundEffect: ctx.revealConfig.backgroundEffect,
      landmarksOverlay: ctx.landmarks,
      showLandmarksOverlay: ctx.showLandmarksOverlay,
    });
    ctx.performanceManager.recordRender(renderMs);
  }

  private ensureLoop(): void {
    if (typeof document !== "undefined" && document.hidden) return;
    if (this.rafId !== null || typeof requestAnimationFrame === "undefined") return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.lastTickTime = now;
    this.lastRenderTickTime = now;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.rafId = null;
    const ctx = this.context;
    if (!ctx) return;
    if (typeof document !== "undefined" && document.hidden) return;

    const minInterval = ctx.performanceManager.getMinFrameIntervalMs();
    if (minInterval > 0 && now - this.lastRenderTickTime < minInterval) {
      this.rafId = requestAnimationFrame(this.tick);
      return;
    }

    const dtMs = Math.max(4, now - this.lastRenderTickTime);
    this.lastTickTime = now;
    this.lastRenderTickTime = now;
    ctx.performanceManager.recordFrame(now);

    const metrics = computeRenderCellMetrics(ctx.settings, 1);
    const count = ctx.grid.columns * ctx.grid.rows;
    const waveCfg = ctx.waveConfig ?? DEFAULT_WAVE_CONFIG;
    const motionCfg = ctx.characterMotionConfig ?? DEFAULT_CHARACTER_MOTION_CONFIG;

    this.ensureScratch(count);
    let hasDynamicChanges = false;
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
      this.mergeTransformIntoScratch(rev.frame, count);
      hasDynamicChanges = true;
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
      this.mergeTransformIntoScratch(mfFrame, count);
      hasDynamicChanges = true;
      needsNextFrame = true;
    }

    const cursorAllowed =
      ctx.cursorConfig.enabled &&
      !ctx.reducedMotion &&
      !ctx.performanceManager.shouldThrottleCursorEffects();

    const dtSec = Math.min(0.05, Math.max(0.004, dtMs / 1000));
    const pointerLerp = 1 - Math.exp(-26 * dtSec);
    if (this.targetPointer.active) {
      const prevX = this.pointer.x;
      const prevY = this.pointer.y;
      this.pointer.x = prevX + (this.targetPointer.x - prevX) * pointerLerp;
      this.pointer.y = prevY + (this.targetPointer.y - prevY) * pointerLerp;
      this.pointer.vx = ((this.pointer.x - prevX) / Math.max(0.004, dtSec)) * 0.06;
      this.pointer.vy = ((this.pointer.y - prevY) / Math.max(0.004, dtSec)) * 0.06;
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
      this.mergeTransformIntoScratch(curFrame, count);
      hasDynamicChanges = true;

      if (
        !this.cursorEngine.isSettled() ||
        (cursorAllowed && this.pointer.active) ||
        this.pointerAuraStrength > 0.01
      ) {
        needsNextFrame = true;
      }
    }

    let waveEnergyBuffer: Float32Array | null = null;
    if (!this.waveEngine.isSettled() || this.waveEngine.getActiveWaveCount() > 0) {
      const waveFrame = this.waveEngine.step(
        ctx.grid.columns,
        ctx.grid.rows,
        metrics.cellWidth,
        metrics.cellHeight,
        waveCfg,
        dtMs,
        now,
      );
      waveEnergyBuffer = waveFrame.waveEnergy;
      this.mergeTransformIntoScratch(waveFrame, count);
      hasDynamicChanges = true;
      if (!this.waveEngine.isSettled()) {
        needsNextFrame = true;
      }
    }

    const motionAllowed = motionCfg.enabled && !ctx.reducedMotion;
    if (motionAllowed) {
      const charResult = this.characterEngine.step(
        ctx.grid,
        ctx.settings,
        motionCfg,
        dtMs,
        waveEnergyBuffer,
      );
      if (charResult) {
        hasDynamicChanges = true;
        // Preserve active Reveal scrambling glyphs while reveal transitions; otherwise apply cycled glyphs
        for (let i = 0; i < count; i++) {
          if (this.scratchChars[i] === undefined && charResult.charOverrides[i] !== undefined) {
            this.scratchChars[i] = charResult.charOverrides[i];
          }
          this.scratchGlow[i] = Math.max(
            this.scratchGlow[i] ?? 0,
            charResult.glowBoost[i] ?? 0,
          );
        }
        if (motionCfg.playing) {
          needsNextFrame = true;
        }
      }
    }

    const waveRings =
      waveCfg.enabled && !ctx.reducedMotion
        ? this.waveEngine.getActiveWaveRings(waveCfg, now)
        : undefined;

    const renderMs = renderAsciiToCanvas(ctx.canvas, ctx.grid, ctx.settings, {
      zoom: ctx.zoom,
      dynamicFrame: hasDynamicChanges
        ? {
            dx: this.scratchDx,
            dy: this.scratchDy,
            scale: this.scratchScale,
            alpha: this.scratchAlpha,
            glow: this.scratchGlow,
            charOverrides: this.scratchChars,
          }
        : null,
      pointerAura:
        cursorAllowed && this.pointerAuraStrength > 0.01
          ? {
              x: this.pointer.x,
              y: this.pointer.y,
              radius: ctx.cursorConfig.radius,
              strength: this.pointerAuraStrength * Math.min(1.2, ctx.cursorConfig.intensity),
            }
          : null,
      waveRings,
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
    if (this.visibilityBound && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.handleVisibilityChange);
      this.visibilityBound = false;
    }
    if (this.rafId !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.waveEngine.clear();
    this.characterEngine.reset();
    this.context = null;
  }
}
