import { estimateCharDensity, resolveCharacterRamp } from "@/core/character-density";
import type { AsciiGridResult, AsciiSettings, CharacterMotionConfig } from "@/types/ascii";
import { clamp } from "@/utils/escape";

function hashCellUnit(col: number, row: number, salt = 0): number {
  let h = (col * 374761393 + row * 668265263 + salt * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function hashStepInt(cellIdx: number, step: number): number {
  let h = (cellIdx * 747796405 + step * 2891336453 + 277803737) | 0;
  h = ((h >>> ((h >>> 28) + 4)) ^ h) * 277803737;
  return ((h ^ (h >>> 22)) >>> 0);
}

interface RampTables {
  key: string;
  /** Ordered unique characters from the user's selected ramp (or raw fallback). */
  orderedChars: string[];
  /** Index lookup from glyph string -> ordered index. */
  orderedIndexMap: Map<string, number>;
  /** Characters sorted monotonically by visual density (0 -> 1). */
  densityChars: string[];
  /** Index lookup from glyph string -> density-sorted index. */
  densityIndexMap: Map<string, number>;
}

/**
 * Deterministic Character Motion (Animated Glyph Cycling) engine.
 * Advances per-cell glyph overrides across every character in the selected character set
 * using an internal elapsed accumulator so pause/resume, wave acceleration, and static restore stay rock-solid.
 */
export class CharacterCyclingEngine {
  private cellCount = 0;
  private wavePhase = new Float32Array(0);
  private charOverrides: (string | undefined)[] = [];
  private glowOverrides = new Float32Array(0);

  private accumulatedSec = 0;
  private cachedRampKey = "";
  private rampTables: RampTables | null = null;

  private ensureSize(count: number): void {
    if (this.cellCount !== count) {
      this.cellCount = count;
      this.wavePhase = new Float32Array(count);
      this.charOverrides = new Array(count);
      this.glowOverrides = new Float32Array(count);
    }
  }

  private getRampTables(settings: Pick<AsciiSettings, "rampId" | "customCharset">): RampTables {
    const rawRamp = resolveCharacterRamp(settings.rampId, settings.customCharset);
    const key = `${settings.rampId}:${rawRamp.join("")}`;
    if (this.rampTables && this.cachedRampKey === key) {
      return this.rampTables;
    }

    const seen = new Set<string>();
    const unique: string[] = [];
    for (const ch of rawRamp) {
      if (!seen.has(ch)) {
        seen.add(ch);
        unique.push(ch);
      }
    }
    const orderedChars = unique.length >= 2 ? unique : rawRamp;
    const orderedIndexMap = new Map<string, number>();
    orderedChars.forEach((ch, idx) => orderedIndexMap.set(ch, idx));

    const densitySorted = [...orderedChars].sort(
      (a, b) => estimateCharDensity(a) - estimateCharDensity(b),
    );
    const densityIndexMap = new Map<string, number>();
    densitySorted.forEach((ch, idx) => densityIndexMap.set(ch, idx));

    this.cachedRampKey = key;
    this.rampTables = {
      key,
      orderedChars,
      orderedIndexMap,
      densityChars: densitySorted,
      densityIndexMap,
    };
    return this.rampTables;
  }

  public getActiveCharset(settings: Pick<AsciiSettings, "rampId" | "customCharset">): string[] {
    return [...this.getRampTables(settings).orderedChars];
  }

  public reset(): void {
    this.accumulatedSec = 0;
    this.wavePhase.fill(0);
    this.glowOverrides.fill(0);
    this.charOverrides.fill(undefined);
  }

  public step(
    grid: AsciiGridResult,
    settings: Pick<AsciiSettings, "rampId" | "customCharset">,
    config: CharacterMotionConfig,
    dtMs: number,
    waveEnergy?: Float32Array | null,
  ): { charOverrides: (string | undefined)[]; glowBoost: Float32Array } | null {
    if (!config.enabled) {
      return null;
    }

    const cols = grid.columns;
    const rows = grid.rows;
    const count = cols * rows;
    this.ensureSize(count);

    const tables = this.getRampTables(settings);
    const rampLen = tables.orderedChars.length;
    if (rampLen < 2) {
      return null;
    }

    const dtSec = clamp(dtMs / 1000, 0, 0.08);
    const speed = clamp(config.speed, 0.1, 4.0);
    const changeFreq = clamp(config.changeFrequency, 0.4, 16.0);
    const intensity = clamp(config.intensity, 0.05, 1.0);

    if (config.playing) {
      this.accumulatedSec += dtSec * speed;
    }

    const t = this.accumulatedSec;
    const hasWave = Boolean(config.reactToWave && waveEnergy && waveEnergy.length === count);

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col;
        const alpha = grid.alphaMask[idx] ?? 255;
        if (alpha === 0) {
          this.charOverrides[idx] = undefined;
          this.glowOverrides[idx] = 0;
          continue;
        }

        const baseChar = grid.cells[idx] ?? " ";
        const wEnergy = hasWave ? clamp(waveEnergy![idx] ?? 0, 0, 1.2) : 0;

        if (config.playing && wEnergy > 0.02) {
          // Wave arrival accelerates cycling monotonically without backward jumps as the wave exits
          this.wavePhase[idx] = (this.wavePhase[idx] ?? 0) + wEnergy * dtSec * speed * (3.5 + changeFreq * 0.45);
        }

        // Preserve pure dark empty margin unless directly energized by an interactive wave
        if (baseChar === " " && wEnergy < 0.14) {
          this.charOverrides[idx] = baseChar;
          this.glowOverrides[idx] = 0;
          continue;
        }

        const lum = grid.luminance[idx] ?? 0.5;
        const mappedOrdered = tables.orderedIndexMap.get(baseChar);
        const baseOrderedIdx =
          mappedOrdered !== undefined
            ? mappedOrdered
            : Math.min(rampLen - 1, Math.round(lum * (rampLen - 1)));

        const cellPhase = hashCellUnit(col, row, 17);
        const spatialSlope = (col / Math.max(1, cols)) * 1.35 + (row / Math.max(1, rows)) * 1.15;
        const wBoost = this.wavePhase[idx] ?? 0;

        let chosen = baseChar;
        let cellGlow = 0;

        switch (config.mode) {
          case "sequential": {
            const periodShift = cellPhase * 1.8 + spatialSlope * 2.1;
            const cycleSteps = Math.floor((t * changeFreq * 0.55) + periodShift + wBoost);
            // If intensity is below 1.0, interpolate smoothly between base glyph and full ordered traversal
            const stride = intensity >= 0.85 ? 1 : Math.max(1, Math.round(intensity * 2));
            const nextIdx = (baseOrderedIdx + cycleSteps * stride) % rampLen;
            chosen = tables.orderedChars[nextIdx] ?? baseChar;
            cellGlow = wEnergy * 0.45;
            break;
          }

          case "randomized": {
            // Smooth held randomized slots (avoid 60Hz single-frame noise)
            const localRate = changeFreq * (0.45 + cellPhase * 0.75) * (1 + wEnergy * 1.6);
            const slot = Math.floor(t * localRate + cellPhase * 13.0 + wBoost * 0.8);
            const gate = hashStepInt(idx + 97, slot) / 4294967295;
            if (gate > clamp(intensity + wEnergy * 0.45, 0.15, 1.0)) {
              chosen = baseChar;
            } else {
              const targetIdx = hashStepInt(idx, slot) % rampLen;
              chosen = tables.orderedChars[targetIdx] ?? baseChar;
            }
            cellGlow = wEnergy * 0.5;
            break;
          }

          case "luminance-preserved": {
            const baseDensityIdx =
              tables.densityIndexMap.get(baseChar) ??
              Math.min(rampLen - 1, Math.round(lum * (rampLen - 1)));
            const baseWindow = Math.max(
              1,
              Math.round(1 + intensity * Math.min(4, Math.max(1, Math.floor(rampLen * 0.24)))),
            );
            const dynamicWindow = baseWindow + (wEnergy > 0.15 ? Math.round(wEnergy * 2) : 0);
            const osc =
              Math.sin(t * changeFreq * 0.85 + cellPhase * Math.PI * 2 + spatialSlope * 3.1 + wBoost * 1.4);
            const offset = Math.round(osc * dynamicWindow);
            const targetDensityIdx = clamp(baseDensityIdx + offset, 0, rampLen - 1);
            chosen = tables.densityChars[targetDensityIdx] ?? baseChar;
            cellGlow = wEnergy * 0.4;
            break;
          }

          case "wave-reactive": {
            const ambientWave = Math.sin(
              col * 0.24 + row * 0.16 - t * (1.8 + changeFreq * 0.35),
            );
            const ambientActivation = ambientWave > 1 - intensity * 1.15 ? (ambientWave - (1 - intensity * 1.15)) : 0;
            const totalActivation = Math.max(ambientActivation, wEnergy);

            if (totalActivation > 0.04) {
              const stepShift = Math.max(
                1,
                Math.floor(totalActivation * (2 + Math.min(6, rampLen * 0.5)) + wBoost * 0.6 + t * changeFreq * 0.35),
              );
              const nextIdx = (baseOrderedIdx + stepShift) % rampLen;
              chosen = tables.orderedChars[nextIdx] ?? baseChar;
              cellGlow = Math.min(0.85, totalActivation * 0.65);
            } else {
              chosen = baseChar;
            }
            break;
          }

          case "global-flow": {
            const regionFactor =
              0.45 +
              0.95 *
                (0.5 +
                  0.5 *
                    Math.sin(
                      col * 0.11 - row * 0.09 + t * 0.55 + Math.cos(row * 0.07 + t * 0.3),
                    ));
            const flowProgress = t * changeFreq * 0.48 * regionFactor + spatialSlope * 2.6 + wBoost;
            const span = Math.max(2, Math.round(rampLen * clamp(0.35 + intensity * 0.65, 0.35, 1.0)));
            const cyclePos = Math.floor(flowProgress) % span;
            const nextIdx = (baseOrderedIdx + cyclePos) % rampLen;
            chosen = tables.orderedChars[nextIdx] ?? baseChar;
            cellGlow = (regionFactor > 1.25 ? (regionFactor - 1.25) * 0.3 : 0) + wEnergy * 0.45;
            break;
          }
        }

        this.charOverrides[idx] = chosen;
        this.glowOverrides[idx] = cellGlow;
      }
    }

    return {
      charOverrides: this.charOverrides,
      glowBoost: this.glowOverrides,
    };
  }
}
