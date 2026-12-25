import { CHARACTER_RAMPS } from "@/core/presets";
import type { CharacterRampId, GlyphMetric } from "@/types/ascii";

/**
 * Deterministic ink coverage heuristics for printable characters when DOM Canvas isn't available.
 * Calibrated from monospace glyph pixel density measurements.
 */
const HEURISTIC_DENSITIES: Record<string, number> = {
  " ": 0.0,
  "\u00a0": 0.0,
  ".": 0.07,
  ",": 0.1,
  "`": 0.08,
  "'": 0.09,
  "-": 0.14,
  "_": 0.16,
  ":": 0.15,
  ";": 0.18,
  "~": 0.19,
  '"': 0.17,
  "^": 0.18,
  "!": 0.22,
  "|": 0.24,
  "/": 0.26,
  "\\": 0.26,
  "(": 0.25,
  ")": 0.25,
  "[": 0.27,
  "]": 0.27,
  "{": 0.29,
  "}": 0.29,
  "<": 0.26,
  ">": 0.26,
  "=": 0.3,
  "+": 0.31,
  "*": 0.36,
  "?": 0.34,
  "i": 0.28,
  "l": 0.27,
  "I": 0.33,
  "t": 0.35,
  "r": 0.33,
  "f": 0.38,
  "j": 0.34,
  "c": 0.36,
  "v": 0.37,
  "x": 0.4,
  "n": 0.42,
  "u": 0.41,
  "z": 0.41,
  "s": 0.42,
  "o": 0.44,
  "e": 0.47,
  "a": 0.46,
  "0": 0.56,
  "1": 0.36,
  "2": 0.48,
  "3": 0.49,
  "4": 0.51,
  "5": 0.52,
  "6": 0.55,
  "7": 0.42,
  "8": 0.62,
  "9": 0.55,
  "O": 0.56,
  "Q": 0.61,
  "C": 0.48,
  "G": 0.55,
  "U": 0.5,
  "J": 0.42,
  "L": 0.39,
  "X": 0.54,
  "Y": 0.45,
  "Z": 0.53,
  "k": 0.52,
  "h": 0.53,
  "b": 0.56,
  "d": 0.56,
  "p": 0.57,
  "q": 0.57,
  "m": 0.61,
  "w": 0.58,
  "M": 0.72,
  "W": 0.74,
  "N": 0.64,
  "H": 0.62,
  "K": 0.6,
  "A": 0.58,
  "V": 0.5,
  "B": 0.69,
  "D": 0.62,
  "E": 0.6,
  "F": 0.52,
  "P": 0.55,
  "R": 0.63,
  "S": 0.56,
  "T": 0.47,
  "#": 0.76,
  "%": 0.74,
  "&": 0.78,
  "$": 0.75,
  "@": 0.88,
  "░": 0.25,
  "▒": 0.5,
  "▓": 0.75,
  "█": 1.0,
  "▄": 0.5,
  "▀": 0.5,
  "▌": 0.5,
  "▐": 0.5,
  "■": 0.64,
  "▪": 0.32,
  "●": 0.68,
  "◆": 0.6,
  "▁": 0.13,
  "▂": 0.25,
  "▃": 0.38,
  "▅": 0.63,
  "▆": 0.75,
  "▇": 0.88,
};

export function resolveCharacterRamp(
  rampId: CharacterRampId,
  customCharset: string,
): string[] {
  const raw =
    rampId === "custom"
      ? customCharset.length >= 2
        ? customCharset
        : CHARACTER_RAMPS.default
      : CHARACTER_RAMPS[rampId];

  const chars = Array.from(raw);
  return chars.length >= 2 ? chars : Array.from(CHARACTER_RAMPS.default);
}

export function estimateCharDensity(char: string): number {
  const known = HEURISTIC_DENSITIES[char];
  if (known !== undefined) return known;
  const code = char.codePointAt(0) ?? 32;
  if (code <= 32) return 0;
  // Deterministic fallback estimate for arbitrary unicode/symbol glyphs
  return 0.22 + ((code % 41) / 41) * 0.62;
}

export function buildFallbackGlyphMetrics(chars: string[]): GlyphMetric[] {
  const unique = Array.from(new Set(chars));
  const raw = unique.map((char) => {
    const d = estimateCharDensity(char);
    return {
      char,
      density: d,
      quadrants: [d, d, d, d] as [number, number, number, number],
    };
  });

  raw.sort((a, b) => a.density - b.density);
  const maxD = raw[raw.length - 1]?.density ?? 1;
  const minD = raw[0]?.density ?? 0;
  const span = Math.max(0.001, maxD - minD);

  return raw.map((m) => {
    const norm = (m.density - minD) / span;
    return {
      char: m.char,
      density: norm,
      quadrants: [norm, norm, norm, norm],
    };
  });
}
