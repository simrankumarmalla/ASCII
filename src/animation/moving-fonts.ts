import type { DynamicCellFrame } from "@/rendering/canvas-renderer";
import type { AsciiGridResult, MovingFontsStyle } from "@/types/ascii";

/**
 * Real-time kinetic typography engine ("Moving Fonts").
 * Applies smooth, continuous harmonic motion, breathing scale, and subtle glyph shimmer
 * to visible ASCII characters without mutating the underlying conversion grid.
 */
export class MovingFontsEngine {
  private dx = new Float32Array(0);
  private dy = new Float32Array(0);
  private scale = new Float32Array(0);
  private alpha = new Float32Array(0);
  private glow = new Float32Array(0);

  private ensureSize(count: number): void {
    if (this.dx.length !== count) {
      this.dx = new Float32Array(count);
      this.dy = new Float32Array(count);
      this.scale = new Float32Array(count);
      this.alpha = new Float32Array(count);
      this.glow = new Float32Array(count);
    }
  }

  public evaluate(
    grid: AsciiGridResult,
    style: MovingFontsStyle,
    speed: number,
    timeSec: number,
  ): DynamicCellFrame {
    const cols = grid.columns;
    const rows = grid.rows;
    const count = cols * rows;
    this.ensureSize(count);

    const t = timeSec * Math.max(0.25, speed) * 2.2;

    for (let row = 0; row < rows; row++) {
      const ny = rows > 1 ? row / (rows - 1) : 0.5;
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col;
        const ch = grid.cells[idx] ?? " ";
        if (ch === " ") {
          this.dx[idx] = 0;
          this.dy[idx] = 0;
          this.scale[idx] = 1;
          this.alpha[idx] = 1;
          this.glow[idx] = 0;
          continue;
        }

        const nx = cols > 1 ? col / (cols - 1) : 0.5;
        let ox = 0;
        let oy = 0;
        let sc = 1;
        let gl = 0;
        let al = 1;

        switch (style) {
          case "wave": {
            ox = Math.sin(t * 1.4 + row * 0.24 + col * 0.08) * 2.2;
            oy = Math.cos(t * 1.15 + col * 0.22 - row * 0.06) * 2.4;
            sc = 1 + Math.sin(t * 1.8 + (nx + ny) * 6) * 0.08;
            break;
          }
          case "pulse": {
            const p = Math.sin(t * 2.1 + Math.hypot(nx - 0.5, ny - 0.5) * 10);
            sc = 1 + p * 0.16;
            gl = Math.max(0, p * 0.35);
            oy = p * 1.1;
            break;
          }
          case "float": {
            const phase = col * 0.67 + row * 0.43;
            ox = Math.sin(t * 0.95 + phase) * 2.8;
            oy = Math.cos(t * 0.85 + phase * 1.3) * 2.8;
            al = 0.86 + 0.14 * Math.sin(t * 1.5 + phase);
            break;
          }
          case "shimmer": {
            const band = Math.sin(t * 2.8 - nx * 9 + ny * 3);
            gl = Math.max(0, band) * 0.62;
            sc = 1 + Math.max(0, band) * 0.14;
            ox = band * 1.2;
            break;
          }
        }

        this.dx[idx] = ox;
        this.dy[idx] = oy;
        this.scale[idx] = sc;
        this.alpha[idx] = al;
        this.glow[idx] = gl;
      }
    }

    return {
      dx: this.dx,
      dy: this.dy,
      scale: this.scale,
      alpha: this.alpha,
      glow: this.glow,
    };
  }
}
