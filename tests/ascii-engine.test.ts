import { describe, expect, it } from "vitest";
import { calculateGridDimensions, convertPixelsToAscii } from "@/core/ascii-engine";
import { estimatePortraitLandmarks } from "@/core/facial-landmarks";
import { BUILT_IN_STYLE_PRESETS, DEFAULT_ASCII_SETTINGS } from "@/core/presets";
import type { ConversionAlgorithm } from "@/types/ascii";

function makeGradientWithShapesRgba(width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const inBox = x > width * 0.25 && x < width * 0.72 && y > height * 0.2 && y < height * 0.75;
      const lum = inBox
        ? 250
        : Math.round((x / Math.max(1, width - 1)) * 90);
      rgba[i] = lum;
      rgba[i + 1] = inBox ? 245 : Math.round((y / Math.max(1, height - 1)) * 120);
      rgba[i + 2] = inBox ? 240 : 60;
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

describe("Core ASCII Conversion Engine", () => {
  it("preserves character cell aspect ratio so tall images do not stretch", () => {
    const dims = calculateGridDimensions(600, 900, {
      ...DEFAULT_ASCII_SETTINGS,
      columns: 100,
      autoAspectRatio: true,
      aspectRatioCorrection: 0.55,
    });
    expect(dims.columns).toBe(100);
    // (900/600) * 100 * 0.55 = 82.5 -> 83 rows
    expect(dims.rows).toBe(83);
  });

  it("maps dark pixels to lighter/sparse glyphs and bright pixels to denser glyphs", () => {
    const w = 120;
    const h = 40;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const v = x < w / 2 ? 0 : 255;
        rgba[i] = v;
        rgba[i + 1] = v;
        rgba[i + 2] = v;
        rgba[i + 3] = 255;
      }
    }

    const res = convertPixelsToAscii({
      rgba,
      width: w,
      height: h,
      settings: {
        ...DEFAULT_ASCII_SETTINGS,
        columns: 40,
        brightness: 0,
        contrast: 0,
        sharpness: 0,
        invertColors: false,
      },
    });

    const firstRow = res.lines[0] ?? "";
    expect(firstRow.length).toBe(40);
    expect(firstRow[0]).toBe(" ");
    expect(firstRow[39]).toBe("@");

    const inverted = convertPixelsToAscii({
      rgba,
      width: w,
      height: h,
      settings: {
        ...DEFAULT_ASCII_SETTINGS,
        columns: 40,
        brightness: 0,
        contrast: 0,
        sharpness: 0,
        invertColors: true,
      },
    });
    expect(inverted.lines[0]?.[0]).toBe("@");
    expect(inverted.lines[0]?.[39]).toBe(" ");
  });

  it("produces distinct, valid character grids for all 8 conversion algorithms", () => {
    const rgba = makeGradientWithShapesRgba(128, 96);
    const landmarks = estimatePortraitLandmarks(rgba, 128, 96);
    const algos: ConversionAlgorithm[] = [
      "standard",
      "adaptive",
      "edge-aware",
      "dithering",
      "portrait",
      "glyph",
      "color",
      "high-detail",
    ];

    const outputs = new Map<ConversionAlgorithm, string>();
    for (const algo of algos) {
      const res = convertPixelsToAscii({
        rgba,
        width: 128,
        height: 96,
        settings: {
          ...DEFAULT_ASCII_SETTINGS,
          columns: 48,
          algorithm: algo,
          portraitEnhancement: algo === "portrait",
        },
        landmarks,
      });
      expect(res.columns).toBe(48);
      expect(res.rows).toBeGreaterThan(10);
      expect(res.lines.length).toBe(res.rows);
      expect(res.text.trim().length).toBeGreaterThan(20);
      outputs.set(algo, res.text);
    }

    expect(outputs.get("dithering")).not.toBe(outputs.get("standard"));
    expect(outputs.get("edge-aware")).not.toBe(outputs.get("standard"));
    expect(outputs.get("adaptive")).not.toBe(outputs.get("standard"));
  });

  it("handles transparent RGBA pixels cleanly when preserveTransparency is enabled", () => {
    const w = 60;
    const h = 60;
    const rgba = new Uint8ClampedArray(w * h * 4);
    // Transparent outer border, opaque bright center square
    for (let y = 20; y < 40; y++) {
      for (let x = 20; x < 40; x++) {
        const i = (y * w + x) * 4;
        rgba[i] = 250;
        rgba[i + 1] = 250;
        rgba[i + 2] = 250;
        rgba[i + 3] = 255;
      }
    }

    const res = convertPixelsToAscii({
      rgba,
      width: w,
      height: h,
      settings: {
        ...DEFAULT_ASCII_SETTINGS,
        columns: 30,
        preserveTransparency: true,
      },
    });

    // Corner cell (0, 0) must be blank space with alpha 0
    expect(res.cells[0]).toBe(" ");
    expect(res.alphaMask[0]).toBe(0);
    // Center cell should have non-space dense character
    const midIdx = Math.floor(res.rows / 2) * res.columns + Math.floor(res.columns / 2);
    expect(res.cells[midIdx]).not.toBe(" ");
    expect(res.alphaMask[midIdx]).toBeGreaterThan(200);
  });

  it("applies every built-in style preset cleanly without errors", () => {
    const rgba = makeGradientWithShapesRgba(80, 60);
    for (const preset of BUILT_IN_STYLE_PRESETS) {
      const merged = { ...DEFAULT_ASCII_SETTINGS, ...preset.settings, columns: 40 };
      const res = convertPixelsToAscii({ rgba, width: 80, height: 60, settings: merged });
      expect(res.columns).toBe(40);
      expect(res.lines.length).toBe(res.rows);
    }
  });

  it("shifts skin-tone pixels when skinTonePreset is customized while preserving blue background", () => {
    const w = 40;
    const h = 40;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (x < 20) {
          // Canonical warm skin pixel
          rgba[i] = 224;
          rgba[i + 1] = 172;
          rgba[i + 2] = 138;
          rgba[i + 3] = 255;
        } else {
          // Deep blue non-skin background
          rgba[i] = 16;
          rgba[i + 1] = 48;
          rgba[i + 2] = 210;
          rgba[i + 3] = 255;
        }
      }
    }

    const base = convertPixelsToAscii({
      rgba,
      width: w,
      height: h,
      settings: {
        ...DEFAULT_ASCII_SETTINGS,
        columns: 20,
        colorMode: "original",
        skinTonePreset: "original",
      },
    });

    const deep = convertPixelsToAscii({
      rgba,
      width: w,
      height: h,
      settings: {
        ...DEFAULT_ASCII_SETTINGS,
        columns: 20,
        colorMode: "original",
        skinTonePreset: "deep",
        skinToneStrength: 90,
      },
    });

    // Skin region (col 2) should darken noticeably compared to original, while blue bg (col 18) stays nearly identical
    const skinBaseR = base.colors[2 * 4] ?? 0;
    const skinDeepR = deep.colors[2 * 4] ?? 0;
    expect(skinDeepR).toBeLessThan(skinBaseR - 40);

    const bgBaseB = base.colors[18 * 4 + 2] ?? 0;
    const bgDeepB = deep.colors[18 * 4 + 2] ?? 0;
    expect(Math.abs(bgDeepB - bgBaseB)).toBeLessThan(8);
  });
});
