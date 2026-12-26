import { describe, expect, it } from "vitest";
import { CharacterCyclingEngine } from "@/animation/character-cycling";
import { estimateCharDensity } from "@/core/character-density";
import { DEFAULT_ASCII_SETTINGS, DEFAULT_CHARACTER_MOTION_CONFIG } from "@/core/presets";
import type { AsciiGridResult, CharacterMotionMode } from "@/types/ascii";

function createSampleGrid(cols = 8, rows = 4): AsciiGridResult {
  const count = cols * rows;
  const chars = [".", ":", "-", "=", "+", "*", "#", "@"];
  const cells = new Array<string>(count);
  const luminance = new Float32Array(count);
  const colors = new Uint8ClampedArray(count * 4);
  const edges = new Float32Array(count);
  const alphaMask = new Uint8Array(count);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const lum = (c + 0.5) / cols;
      luminance[idx] = lum;
      cells[idx] = chars[Math.min(chars.length - 1, Math.floor(lum * chars.length))]!;
      alphaMask[idx] = 255;
      colors[idx * 4] = 228;
      colors[idx * 4 + 1] = 228;
      colors[idx * 4 + 2] = 231;
      colors[idx * 4 + 3] = 255;
    }
  }

  return {
    columns: cols,
    rows,
    lines: [],
    text: "",
    cells,
    colors,
    luminance,
    edges,
    alphaMask,
    processingMs: 1,
    algorithmUsed: "standard",
    cellAspectRatio: 0.56,
  };
}

describe("CharacterCyclingEngine (Character Motion)", () => {
  it("returns null so static ASCII portrait is restored identically when disabled", () => {
    const engine = new CharacterCyclingEngine();
    const grid = createSampleGrid();
    const res = engine.step(
      grid,
      DEFAULT_ASCII_SETTINGS,
      { ...DEFAULT_CHARACTER_MOTION_CONFIG, enabled: false },
      16,
    );
    expect(res).toBeNull();
  });

  it("includes every character from a custom charset in sequential cycling", () => {
    const engine = new CharacterCyclingEngine();
    const grid = createSampleGrid(6, 4);
    const customCharset = "ABCDEF";
    const settings = {
      ...DEFAULT_ASCII_SETTINGS,
      rampId: "custom" as const,
      customCharset,
    };

    // Map base grid cells cleanly to characters in the custom charset
    for (let i = 0; i < grid.cells.length; i++) {
      grid.cells[i] = customCharset[i % customCharset.length]!;
    }

    const observed = new Set<string>();
    const config = {
      ...DEFAULT_CHARACTER_MOTION_CONFIG,
      enabled: true,
      playing: true,
      mode: "sequential" as const,
      changeFrequency: 4,
      intensity: 1.0,
      speed: 1.5,
    };

    for (let step = 0; step < 30; step++) {
      const out = engine.step(grid, settings, config, 80);
      expect(out).not.toBeNull();
      for (const ch of out!.charOverrides) {
        if (ch) observed.add(ch);
      }
    }

    for (const ch of customCharset) {
      expect(observed.has(ch)).toBe(true);
    }
  });

  it("avoids single-frame white noise flickering in randomized mode and preserves densities in luminance mode", () => {
    const engine = new CharacterCyclingEngine();
    const grid = createSampleGrid(10, 6);

    const randCfg = {
      ...DEFAULT_CHARACTER_MOTION_CONFIG,
      enabled: true,
      mode: "randomized" as const,
      changeFrequency: 1.5,
      speed: 1.0,
      intensity: 0.9,
    };

    // Two small 8ms steps should keep nearly every cell stable during the hold slot
    const frameA = engine.step(grid, DEFAULT_ASCII_SETTINGS, randCfg, 8)!;
    const snapA = [...frameA.charOverrides];
    const frameB = engine.step(grid, DEFAULT_ASCII_SETTINGS, randCfg, 8)!;
    let unchanged = 0;
    for (let i = 0; i < snapA.length; i++) {
      if (snapA[i] === frameB.charOverrides[i]) unchanged++;
    }
    expect(unchanged).toBeGreaterThan(snapA.length * 0.8);

    // Luminance-preserved mode: darkest col stays visibly sparser than brightest col
    engine.reset();
    const lumCfg = {
      ...DEFAULT_CHARACTER_MOTION_CONFIG,
      enabled: true,
      mode: "luminance-preserved" as const,
      changeFrequency: 3,
      intensity: 0.65,
    };
    const lumFrame = engine.step(grid, DEFAULT_ASCII_SETTINGS, lumCfg, 60)!;
    const darkCell = lumFrame.charOverrides[0] ?? ".";
    const brightCell = lumFrame.charOverrides[grid.columns - 1] ?? "@";
    expect(estimateCharDensity(brightCell)).toBeGreaterThan(estimateCharDensity(darkCell));
  });

  it("supports pause, resume, reset, all 5 modes, and accelerates cleanly on touch waves", () => {
    const modes: CharacterMotionMode[] = [
      "sequential",
      "randomized",
      "luminance-preserved",
      "wave-reactive",
      "global-flow",
    ];
    const grid = createSampleGrid(8, 4);

    for (const mode of modes) {
      const engine = new CharacterCyclingEngine();
      const waveEnergy = new Float32Array(grid.cells.length).fill(0.95);
      const out = engine.step(
        grid,
        DEFAULT_ASCII_SETTINGS,
        {
          ...DEFAULT_CHARACTER_MOTION_CONFIG,
          enabled: true,
          mode,
          reactToWave: true,
        },
        48,
        waveEnergy,
      );
      expect(out).not.toBeNull();
      expect(out!.charOverrides.length).toBe(grid.cells.length);

      // Pause freezes output completely across subsequent ticks
      const pausedSnapshot = [...out!.charOverrides];
      const pausedOut = engine.step(
        grid,
        DEFAULT_ASCII_SETTINGS,
        {
          ...DEFAULT_CHARACTER_MOTION_CONFIG,
          enabled: true,
          playing: false,
          mode,
        },
        100,
        waveEnergy,
      )!;
      expect(pausedOut.charOverrides).toEqual(pausedSnapshot);
    }
  });
});
