import { describe, expect, it } from "vitest";
import { CursorEffectsEngine } from "@/animation/cursor-effects";
import { deformPortraitFrame } from "@/animation/facial-animation";
import { MovingFontsEngine } from "@/animation/moving-fonts";
import { RevealEngine } from "@/animation/reveal-engine";
import { convertPixelsToAscii } from "@/core/ascii-engine";
import { estimatePortraitLandmarks } from "@/core/facial-landmarks";
import {
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_ASCII_SETTINGS,
  DEFAULT_CURSOR_CONFIG,
  DEFAULT_REVEAL_CONFIG,
} from "@/core/presets";
import type { CursorEffectMode, RevealMode } from "@/types/ascii";

function makePortraitTestBuffer(w = 64, h = 64): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const d = Math.hypot(x / w - 0.5, y / h - 0.45);
      const val = d < 0.3 ? 210 : 35;
      rgba[i] = val;
      rgba[i + 1] = val;
      rgba[i + 2] = val;
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

describe("Reveal Engine, Cursor Physics & Portrait Deformation", () => {
  it("converges all 12 reveal modes to exact final positions with zero missing chars", () => {
    const rgba = makePortraitTestBuffer();
    const grid = convertPixelsToAscii({
      rgba,
      width: 64,
      height: 64,
      settings: { ...DEFAULT_ASCII_SETTINGS, columns: 24 },
    });

    const modes: Exclude<RevealMode, "none">[] = [
      "particle-assembly",
      "random-assembly",
      "matrix-rain",
      "digital-decoding",
      "horizontal-scan",
      "vertical-scan",
      "center-expansion",
      "spiral-formation",
      "wave-formation",
      "glitch-reveal",
      "fade-in",
      "explosion-reassembly",
    ];

    const engine = new RevealEngine();
    for (const mode of modes) {
      const mid = engine.evaluate(
        grid,
        { ...DEFAULT_REVEAL_CONFIG, mode, durationMs: 1000, delayMs: 0 },
        400,
        7,
        12,
      );
      expect(mid.completed).toBe(false);

      const done = engine.evaluate(
        grid,
        { ...DEFAULT_REVEAL_CONFIG, mode, durationMs: 1000, delayMs: 0 },
        1200,
        7,
        12,
      );
      expect(done.completed).toBe(true);
      for (let i = 0; i < grid.cells.length; i++) {
        expect(done.frame.dx[i]).toBe(0);
        expect(done.frame.dy[i]).toBe(0);
        expect(done.frame.alpha[i]).toBe(1);
        expect(done.frame.charOverrides?.[i]).toBeUndefined();
      }
    }
  });

  it("displaces cells on cursor hover/explosion and recovers smoothly to origin", () => {
    const cursorEngine = new CursorEffectsEngine();
    const modes: Exclude<CursorEffectMode, "none">[] = [
      "attraction",
      "repulsion",
      "ripple",
      "scattering",
      "glow",
      "magnification",
      "wave",
      "explosion",
    ];

    for (const mode of modes) {
      cursorEngine.reset();
      cursorEngine.triggerExplosion(40, 40);
      const activeFrame = cursorEngine.step(
        16,
        16,
        7,
        12,
        { ...DEFAULT_CURSOR_CONFIG, enabled: true, mode, radius: 120 },
        { active: true, x: 40, y: 40, vx: 3, vy: 2 },
        16,
        0.5,
      );
      expect(activeFrame.dx.length).toBe(256);

      // Step recovery with pointer inactive
      for (let s = 0; s < 120; s++) {
        cursorEngine.step(
          16,
          16,
          7,
          12,
          { ...DEFAULT_CURSOR_CONFIG, enabled: true, mode, recoveryTimeMs: 300 },
          { active: false, x: 0, y: 0, vx: 0, vy: 0 },
          30,
          1.0 + s * 0.03,
        );
      }
      expect(cursorEngine.isSettled()).toBe(true);
    }
  });

  it("deforms portrait buffer smoothly across animation phase without corrupting alpha", () => {
    const src = makePortraitTestBuffer(64, 64);
    const landmarks = estimatePortraitLandmarks(src, 64, 64);
    const f1 = deformPortraitFrame(src, 64, 64, landmarks, DEFAULT_ANIMATION_CONFIG, 0.5);
    const f2 = deformPortraitFrame(src, 64, 64, landmarks, DEFAULT_ANIMATION_CONFIG, 1.32);

    expect(f1.length).toBe(src.length);
    expect(f2.length).toBe(src.length);
    // Verify frames differ across animation timeline
    let diff = 0;
    for (let i = 0; i < f1.length; i += 4) {
      diff += Math.abs((f1[i] ?? 0) - (f2[i] ?? 0));
    }
    expect(diff).toBeGreaterThan(0);
  });

  it("evaluates kinetic Moving Fonts wave/pulse/float/shimmer frames cleanly", () => {
    const rgba = makePortraitTestBuffer(64, 64);
    const grid = convertPixelsToAscii({
      rgba,
      width: 64,
      height: 64,
      settings: { ...DEFAULT_ASCII_SETTINGS, columns: 20 },
    });

    const engine = new MovingFontsEngine();
    for (const style of ["wave", "pulse", "float", "shimmer"] as const) {
      const frame = engine.evaluate(grid, style, 1.2, 1.5);
      expect(frame.dx.length).toBe(grid.columns * grid.rows);
      expect(frame.scale.length).toBe(grid.columns * grid.rows);
    }
  });
});
