import type { DynamicCellFrame } from "@/rendering/canvas-renderer";
import type { AsciiGridResult, RevealConfig, RevealEasing } from "@/types/ascii";
import { clamp } from "@/utils/escape";

const SCRAMBLE_CHARS = "01#$%@*+=:-~^/\\";

function hashCell(col: number, row: number, salt = 1): number {
  let h = (col * 374761393 + row * 668265263 + salt * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

export function applyEasing(t: number, easing: RevealEasing): number {
  const x = clamp(t, 0, 1);
  switch (easing) {
    case "linear":
      return x;
    case "easeOutCubic":
      return 1 - Math.pow(1 - x, 3);
    case "easeInOutQuad":
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case "easeOutExpo":
      return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
    case "spring": {
      if (x >= 1) return 1;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -8 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
  }
}

export class RevealEngine {
  private gridWidth = 0;
  private gridHeight = 0;
  private dx = new Float32Array(0);
  private dy = new Float32Array(0);
  private scale = new Float32Array(0);
  private alpha = new Float32Array(0);
  private glow = new Float32Array(0);
  private charOverrides: (string | undefined)[] = [];

  private ensureBuffers(count: number): void {
    if (this.dx.length !== count) {
      this.dx = new Float32Array(count);
      this.dy = new Float32Array(count);
      this.scale = new Float32Array(count);
      this.alpha = new Float32Array(count);
      this.glow = new Float32Array(count);
      this.charOverrides = new Array(count);
    }
  }

  /**
   * Compute per-cell visual state at elapsedMs for any of the 12 reveal algorithms.
   * When elapsedMs >= delayMs + durationMs, every cell converges cleanly to dx=0, dy=0, scale=1, alpha=1, char=original.
   */
  public evaluate(
    grid: AsciiGridResult,
    config: RevealConfig,
    elapsedMs: number,
    cellWidth: number,
    cellHeight: number,
  ): { frame: DynamicCellFrame; completed: boolean } {
    const cols = grid.columns;
    const rows = grid.rows;
    const count = cols * rows;
    this.ensureBuffers(count);
    this.gridWidth = cols;
    this.gridHeight = rows;

    if (config.mode === "none") {
      this.dx.fill(0);
      this.dy.fill(0);
      this.scale.fill(1);
      this.alpha.fill(1);
      this.glow.fill(0);
      this.charOverrides.fill(undefined);
      return {
        frame: {
          dx: this.dx,
          dy: this.dy,
          scale: this.scale,
          alpha: this.alpha,
          glow: this.glow,
          charOverrides: this.charOverrides,
        },
        completed: true,
      };
    }

    const effectiveElapsed = Math.max(0, elapsedMs - config.delayMs) * config.characterSpeed;
    const globalProgress = clamp(effectiveElapsed / Math.max(120, config.durationMs), 0, 1);

    if (globalProgress >= 1) {
      this.dx.fill(0);
      this.dy.fill(0);
      this.scale.fill(1);
      this.alpha.fill(1);
      this.glow.fill(0);
      this.charOverrides.fill(undefined);
      return {
        frame: {
          dx: this.dx,
          dy: this.dy,
          scale: this.scale,
          alpha: this.alpha,
          glow: this.glow,
          charOverrides: this.charOverrides,
        },
        completed: true,
      };
    }

    const cx = (cols - 1) * 0.5;
    const cy = (rows - 1) * 0.5;
    const maxDist = Math.max(1, Math.hypot(cx, cy));
    const intensity = config.intensity;
    const canvasW = cols * cellWidth;
    const canvasH = rows * cellHeight;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col;
        const origChar = grid.cells[idx] ?? " ";
        if (origChar === " ") {
          this.dx[idx] = 0;
          this.dy[idx] = 0;
          this.scale[idx] = 1;
          this.alpha[idx] = 1;
          this.glow[idx] = 0;
          this.charOverrides[idx] = undefined;
          continue;
        }

        const r1 = hashCell(col, row, 1);
        const r2 = hashCell(col, row, 2);
        const r3 = hashCell(col, row, 3);
        const nx = cols > 1 ? col / (cols - 1) : 0.5;
        const ny = rows > 1 ? row / (rows - 1) : 0.5;
        const distNorm = Math.hypot(col - cx, row - cy) / maxDist;

        // Direction modifier
        let dirBias = 0;
        if (config.direction === "reverse") dirBias = 1 - nx;
        else if (config.direction === "center-out") dirBias = distNorm;
        else if (config.direction === "edges-in") dirBias = 1 - distNorm;
        else dirBias = nx;

        // Density mask controls how aggressively particles disperse vs fade smoothly
        const particleActive = r3 <= config.particleDensity;

        let localStart = 0;
        let localWindow = 0.45;
        let offsetX = 0;
        let offsetY = 0;
        let cellScale = 1;
        let cellAlpha = 1;
        let cellGlow = 0;
        let overrideChar: string | undefined = undefined;

        switch (config.mode) {
          case "particle-assembly": {
            localStart = (r1 * 0.42 + dirBias * 0.22);
            localWindow = 0.36;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            const angle = r2 * Math.PI * 2;
            const spread = (90 + r1 * 180) * intensity * (particleActive ? 1 : 0.25);
            offsetX = Math.cos(angle) * spread * (1 - localT);
            offsetY = Math.sin(angle) * spread * (1 - localT);
            cellScale = 0.4 + 0.6 * localT;
            cellAlpha = clamp(localT * 1.25, 0, 1);
            cellGlow = Math.sin(localT * Math.PI) * 0.5;
            break;
          }
          case "random-assembly": {
            localStart = r1 * 0.65;
            localWindow = 0.35;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            offsetX = (r2 - 0.5) * canvasW * 0.28 * intensity * (1 - localT);
            offsetY = (r3 - 0.5) * canvasH * 0.28 * intensity * (1 - localT);
            cellAlpha = localT;
            cellScale = 1 + (1 - localT) * 0.6;
            if (localT > 0.05 && localT < 0.78) {
              const sIdx = Math.floor((r1 * 100 + globalProgress * 22) % SCRAMBLE_CHARS.length);
              overrideChar = SCRAMBLE_CHARS[sIdx];
            }
            break;
          }
          case "matrix-rain": {
            const colPhase = hashCell(col, 0, 7) * 0.42;
            localStart = clamp(colPhase + ny * 0.35, 0, 0.75);
            localWindow = 0.25;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            offsetY = -canvasH * (0.28 + r2 * 0.25) * intensity * (1 - localT);
            cellAlpha = localT;
            cellGlow = localT > 0.02 && localT < 0.92 ? 0.95 * (1 - localT) : 0;
            if (localT > 0.02 && localT < 0.85) {
              const mIdx = Math.floor((row + globalProgress * 30 + col) % SCRAMBLE_CHARS.length);
              overrideChar = SCRAMBLE_CHARS[mIdx];
            }
            break;
          }
          case "digital-decoding": {
            localStart = dirBias * 0.35 + r1 * 0.25;
            localWindow = 0.4;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            cellAlpha = clamp(localT * 1.6, 0, 1);
            cellGlow = localT > 0.1 && localT < 0.92 ? 0.65 * (1 - localT) : 0;
            if (localT < 0.88 && localT > 0.02) {
              const step = Math.floor(globalProgress * 36 + r2 * 17);
              overrideChar = SCRAMBLE_CHARS[step % SCRAMBLE_CHARS.length];
            }
            break;
          }
          case "horizontal-scan": {
            const sweep = config.direction === "reverse" ? 1 - nx : nx;
            localStart = sweep * 0.78;
            localWindow = 0.22;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            offsetX = (config.direction === "reverse" ? 1 : -1) * 28 * intensity * (1 - localT);
            cellAlpha = localT;
            cellGlow = localT > 0.02 && localT < 0.85 ? 0.8 : 0;
            break;
          }
          case "vertical-scan": {
            const sweep = config.direction === "reverse" ? 1 - ny : ny;
            localStart = sweep * 0.78;
            localWindow = 0.22;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            offsetY = (config.direction === "reverse" ? 1 : -1) * 24 * intensity * (1 - localT);
            cellAlpha = localT;
            cellGlow = localT > 0.02 && localT < 0.85 ? 0.8 : 0;
            break;
          }
          case "center-expansion": {
            const radial = config.direction === "edges-in" ? 1 - distNorm : distNorm;
            localStart = radial * 0.68;
            localWindow = 0.32;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            const dxC = (col - cx) * cellWidth;
            const dyC = (row - cy) * cellHeight;
            offsetX = -dxC * 0.35 * intensity * (1 - localT);
            offsetY = -dyC * 0.35 * intensity * (1 - localT);
            cellScale = 0.25 + 0.75 * localT;
            cellAlpha = localT;
            cellGlow = Math.sin(localT * Math.PI) * 0.6;
            break;
          }
          case "spiral-formation": {
            const angle = Math.atan2(row - cy, col - cx);
            const normAngle = (angle + Math.PI) / (Math.PI * 2);
            const spiralOrder = (distNorm * 0.65 + ((normAngle + distNorm * 1.5) % 1) * 0.35);
            localStart = clamp(spiralOrder * 0.72, 0, 0.72);
            localWindow = 0.28;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            const spinAngle = (1 - localT) * Math.PI * 1.6 * intensity;
            const cosA = Math.cos(spinAngle);
            const sinA = Math.sin(spinAngle);
            const rx = (col - cx) * cellWidth * 0.35;
            const ry = (row - cy) * cellHeight * 0.35;
            offsetX = (rx * cosA - ry * sinA - rx) * (1 - localT);
            offsetY = (rx * sinA + ry * cosA - ry) * (1 - localT);
            cellAlpha = localT;
            cellGlow = (1 - localT) * 0.45;
            break;
          }
          case "wave-formation": {
            const wavePhase = Math.sin(nx * Math.PI * 3.5 + ny * Math.PI * 1.5) * 0.14;
            localStart = clamp(nx * 0.56 + 0.14 + wavePhase, 0, 0.72);
            localWindow = 0.28;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            offsetY = Math.sin(nx * 14 + globalProgress * 12) * 32 * intensity * (1 - localT);
            cellAlpha = localT;
            cellScale = 0.7 + 0.3 * localT;
            break;
          }
          case "glitch-reveal": {
            const band = Math.floor(row / 3);
            const bandHash = hashCell(band, 9, 5);
            localStart = bandHash * 0.55;
            localWindow = 0.45;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            const jitter =
              localT < 0.92
                ? Math.sin(globalProgress * 65 + band * 7) * 24 * intensity * (1 - localT)
                : 0;
            offsetX = jitter;
            cellAlpha = clamp(localT * 1.3, 0, 1);
            cellGlow = localT > 0.05 && localT < 0.85 ? 0.7 : 0;
            if (localT > 0.02 && localT < 0.72 && r2 > 0.6) {
              overrideChar = SCRAMBLE_CHARS[Math.floor((r1 * 20 + globalProgress * 40) % SCRAMBLE_CHARS.length)];
            }
            break;
          }
          case "fade-in": {
            localStart = dirBias * 0.28;
            localWindow = 0.72;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            cellAlpha = localT;
            break;
          }
          case "explosion-reassembly": {
            localStart = r2 * 0.24;
            localWindow = 0.76;
            const localT = applyEasing((globalProgress - localStart) / localWindow, config.easing);
            // Burst outward in first 25%, then snap back to grid
            const blast = Math.sin((1 - localT) * Math.PI) * 1.35 + (1 - localT) * 0.5;
            const dxC = col - cx || (r1 - 0.5);
            const dyC = row - cy || (r2 - 0.5);
            const norm = Math.max(0.2, Math.hypot(dxC, dyC));
            const impulse = (110 + r1 * 140) * intensity * blast * (1 - localT);
            offsetX = (dxC / norm) * impulse;
            offsetY = (dyC / norm) * impulse;
            cellScale = 0.6 + 0.4 * localT + (1 - localT) * 0.45;
            cellAlpha = clamp(0.15 + localT * 0.85, 0, 1);
            cellGlow = (1 - localT) * 0.75;
            break;
          }
        }

        this.dx[idx] = offsetX;
        this.dy[idx] = offsetY;
        this.scale[idx] = cellScale;
        this.alpha[idx] = cellAlpha;
        this.glow[idx] = cellGlow;
        this.charOverrides[idx] = overrideChar;
      }
    }

    return {
      frame: {
        dx: this.dx,
        dy: this.dy,
        scale: this.scale,
        alpha: this.alpha,
        glow: this.glow,
        charOverrides: this.charOverrides,
      },
      completed: false,
    };
  }
}
