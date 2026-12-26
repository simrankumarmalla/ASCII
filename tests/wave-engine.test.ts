import { describe, expect, it } from "vitest";
import { DEFAULT_WAVE_CONFIG } from "@/core/presets";
import { WaveEngine } from "@/interaction/wave-engine";
import type { WaveStyle } from "@/types/ascii";

const ALL_STYLES: WaveStyle[] = [
  "circular-ripple",
  "radial-wave",
  "double-ripple",
  "concentric",
  "displacement",
  "brightness",
  "distortion",
  "trail",
  "scattering",
];

describe("Touch-Responsive WaveEngine", () => {
  it("initiates expanding waves from the exact pointer tap coordinates, not canvas center", () => {
    const engine = new WaveEngine();
    const cols = 30;
    const rows = 20;
    const cw = 10;
    const ch = 16;
    // Tap near top-left corner at (25, 24)
    engine.triggerWave(25, 24, "circular-ripple", 1.0, 12, 100);

    const frame = engine.step(cols, rows, cw, ch, DEFAULT_WAVE_CONFIG, 16, 150);
    const nearTapIdx = 1 * cols + 2; // center (25, 24)
    const centerIdx = 10 * cols + 15; // center (155, 168), ~194px away
    const farCornerIdx = 19 * cols + 29; // corner (295, 312), outside 210px radius

    expect(frame.waveEnergy[nearTapIdx]!).toBeGreaterThan(0.1);
    expect(frame.waveEnergy[centerIdx]!).toBeLessThan(1e-5);
    expect(frame.waveEnergy[farCornerIdx]!).toBe(0);
    expect(frame.glow[nearTapIdx]!).toBeGreaterThan(0.05);
  });

  it("evaluates all wave styles cleanly with finite transforms", () => {
    const engine = new WaveEngine();
    const cols = 20;
    const rows = 16;

    for (const style of ALL_STYLES) {
      engine.clear();
      engine.triggerWave(95, 110, style, 1.0, 12, 1000);
      const frame = engine.step(
        cols,
        rows,
        10,
        16,
        { ...DEFAULT_WAVE_CONFIG, style },
        16,
        1300,
      );

      let maxEnergy = 0;
      for (let i = 0; i < frame.dx.length; i++) {
        expect(Number.isFinite(frame.dx[i]!)).toBe(true);
        expect(Number.isFinite(frame.dy[i]!)).toBe(true);
        expect(Number.isFinite(frame.scale[i]!)).toBe(true);
        expect(Number.isFinite(frame.glow[i]!)).toBe(true);
        if (frame.waveEnergy[i]! > maxEnergy) maxEnergy = frame.waveEnergy[i]!;
      }
      expect(maxEnergy).toBeGreaterThan(0.01);
    }
  });

  it("blends multiple concurrent waves and respects object pool limit", () => {
    const engine = new WaveEngine();
    engine.triggerWave(30, 30, "circular-ripple", 1.0, 3, 500);
    engine.triggerWave(180, 180, "double-ripple", 1.0, 3, 510);
    engine.triggerWave(90, 100, "radial-wave", 1.0, 3, 520);
    // 4th wave should overwrite oldest slot cleanly when maxActiveWaves=3
    engine.triggerWave(120, 60, "concentric", 1.0, 3, 530);

    expect(engine.getActiveWaveCount()).toBe(3);

    const frame = engine.step(24, 16, 10, 16, DEFAULT_WAVE_CONFIG, 16, 560);
    expect(frame.dx.length).toBe(24 * 16);
  });

  it("recovers every character smoothly back to original resting coordinates after wave ends", () => {
    const engine = new WaveEngine();
    const cols = 18;
    const rows = 14;
    const cfg = { ...DEFAULT_WAVE_CONFIG, durationMs: 400, speed: 1.0 };

    engine.triggerWave(85, 105, "scattering", 1.2, 8, 0);

    // Advance during active phase
    let t = 0;
    for (let step = 0; step < 12; step++) {
      t += 32;
      engine.step(cols, rows, 10, 16, cfg, 32, t);
    }

    // Advance well past wave expiry so spring damper brings cells to rest
    for (let step = 0; step < 60; step++) {
      t += 32;
      engine.step(cols, rows, 10, 16, cfg, 32, t);
    }

    const settledFrame = engine.step(cols, rows, 10, 16, cfg, 32, t + 32);
    expect(engine.getActiveWaveCount()).toBe(0);
    expect(engine.isSettled()).toBe(true);
    for (let i = 0; i < cols * rows; i++) {
      expect(Math.abs(settledFrame.dx[i]!)).toBeLessThan(0.1);
      expect(Math.abs(settledFrame.dy[i]!)).toBeLessThan(0.1);
      expect(Math.abs(settledFrame.scale[i]! - 1)).toBeLessThan(0.02);
    }
  });
});
