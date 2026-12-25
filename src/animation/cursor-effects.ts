import type { DynamicCellFrame } from "@/rendering/canvas-renderer";
import type { CursorConfig } from "@/types/ascii";
import { clamp } from "@/utils/escape";

export interface PointerState {
  active: boolean;
  x: number; // logical canvas px
  y: number; // logical canvas px
  vx: number;
  vy: number;
}

export class CursorEffectsEngine {
  private count = 0;
  private dx = new Float32Array(0);
  private dy = new Float32Array(0);
  private vx = new Float32Array(0);
  private vy = new Float32Array(0);
  private scale = new Float32Array(0);
  private alpha = new Float32Array(0);
  private glow = new Float32Array(0);

  private explosionTimer = 0;
  private explosionX = 0;
  private explosionY = 0;
  private rippleTimer = 0;
  private rippleX = 0;
  private rippleY = 0;

  private ensureSize(count: number): void {
    if (this.count !== count) {
      this.count = count;
      this.dx = new Float32Array(count);
      this.dy = new Float32Array(count);
      this.vx = new Float32Array(count);
      this.vy = new Float32Array(count);
      this.scale = new Float32Array(count);
      this.alpha = new Float32Array(count);
      this.glow = new Float32Array(count);
      this.scale.fill(1);
      this.alpha.fill(1);
    }
  }

  public triggerExplosion(x: number, y: number): void {
    this.explosionX = x;
    this.explosionY = y;
    this.explosionTimer = 1.0;
    this.rippleX = x;
    this.rippleY = y;
    this.rippleTimer = 1.0;
  }

  public triggerReassembly(): void {
    this.explosionTimer = 0;
    this.rippleTimer = 0;
    // Apply strong restoring impulse toward origin
    for (let i = 0; i < this.count; i++) {
      this.vx[i] = -(this.dx[i] ?? 0) * 6;
      this.vy[i] = -(this.dy[i] ?? 0) * 6;
    }
  }

  public reset(): void {
    this.dx.fill(0);
    this.dy.fill(0);
    this.vx.fill(0);
    this.vy.fill(0);
    this.scale.fill(1);
    this.alpha.fill(1);
    this.glow.fill(0);
    this.explosionTimer = 0;
    this.rippleTimer = 0;
  }

  public isSettled(): boolean {
    if (this.explosionTimer > 0.01 || this.rippleTimer > 0.01) return false;
    for (let i = 0; i < this.count; i += 4) {
      if (
        Math.abs(this.dx[i] ?? 0) > 0.08 ||
        Math.abs(this.dy[i] ?? 0) > 0.08 ||
        Math.abs((this.scale[i] ?? 1) - 1) > 0.02 ||
        (this.glow[i] ?? 0) > 0.02
      ) {
        return false;
      }
    }
    return true;
  }

  public step(
    cols: number,
    rows: number,
    cellWidth: number,
    cellHeight: number,
    config: CursorConfig,
    pointer: PointerState,
    dtMs: number,
    timeSec: number,
  ): DynamicCellFrame {
    const count = cols * rows;
    this.ensureSize(count);

    const dt = clamp(dtMs / 1000, 0.004, 0.05);
    const recoverySec = clamp(config.recoveryTimeMs / 1000, 0.12, 3.0);
    const stiffness = (14 / recoverySec) * config.speed;
    const damping = Math.exp(-8.5 * dt);

    if (this.explosionTimer > 0) {
      this.explosionTimer = Math.max(0, this.explosionTimer - dt * 1.4);
    }
    if (this.rippleTimer > 0) {
      this.rippleTimer = Math.max(0, this.rippleTimer - dt * 1.1);
    }

    const radius = Math.max(24, config.radius);
    const radiusSq = radius * radius;
    const intensity = config.intensity;

    for (let row = 0; row < rows; row++) {
      const cy = (row + 0.5) * cellHeight;
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col;
        const cx = (col + 0.5) * cellWidth;

        let forceX = 0;
        let forceY = 0;
        let targetScale = 1;
        let targetGlow = 0;

        if (config.enabled && pointer.active && config.mode !== "none") {
          const rx = cx - pointer.x;
          const ry = cy - pointer.y;
          const distSq = rx * rx + ry * ry;

          if (distSq < radiusSq) {
            const dist = Math.max(1, Math.sqrt(distSq));
            const falloff = 1 - dist / radius;
            const nx = rx / dist;
            const ny = ry / dist;

            switch (config.mode) {
              case "attraction":
                forceX -= nx * falloff * 520 * intensity;
                forceY -= ny * falloff * 520 * intensity;
                targetGlow = falloff * 0.65;
                break;
              case "repulsion":
                forceX += nx * falloff * 680 * intensity;
                forceY += ny * falloff * 680 * intensity;
                targetGlow = falloff * 0.55;
                break;
              case "ripple": {
                const wave = Math.sin(dist * 0.14 - timeSec * 9 * config.speed);
                forceX += nx * wave * falloff * 340 * intensity;
                forceY += ny * wave * falloff * 340 * intensity;
                targetScale = 1 + wave * falloff * 0.35 * intensity;
                targetGlow = Math.max(0, wave * falloff * 0.7);
                break;
              }
              case "scattering": {
                const pseudo = Math.sin(idx * 12.9898) * 43758.5453;
                const ang = (pseudo - Math.floor(pseudo)) * Math.PI * 2;
                forceX += (Math.cos(ang) * 580 + pointer.vx * 18) * falloff * intensity;
                forceY += (Math.sin(ang) * 580 + pointer.vy * 18) * falloff * intensity;
                targetGlow = falloff * 0.6;
                break;
              }
              case "glow":
                targetGlow = falloff * Math.min(1.2, intensity);
                targetScale = 1 + falloff * 0.18 * intensity;
                break;
              case "magnification":
                targetScale = 1 + falloff * 0.95 * intensity;
                forceX += nx * falloff * 140 * intensity;
                forceY += ny * falloff * 140 * intensity;
                targetGlow = falloff * 0.4;
                break;
              case "wave": {
                const w = Math.sin(cx * 0.045 + timeSec * 7 * config.speed);
                const h = Math.cos(cy * 0.045 + timeSec * 6 * config.speed);
                forceX += w * falloff * 280 * intensity;
                forceY += h * falloff * 280 * intensity;
                targetGlow = falloff * 0.45;
                break;
              }
              case "explosion":
                // Hover adds gentle charge glow; click triggers full blast below
                targetGlow = falloff * 0.45;
                break;
            }
          }
        }

        // Click explosion impulse
        if (config.enabled && this.explosionTimer > 0.05) {
          const ex = cx - this.explosionX;
          const ey = cy - this.explosionY;
          const eDist = Math.max(1, Math.hypot(ex, ey));
          const blastRadius = radius * 1.9;
          if (eDist < blastRadius) {
            const eFall = (1 - eDist / blastRadius) * this.explosionTimer;
            forceX += (ex / eDist) * eFall * 1850 * intensity;
            forceY += (ey / eDist) * eFall * 1850 * intensity;
            targetGlow = Math.max(targetGlow, eFall);
          }
        }

        // Spring return toward origin (0, 0)
        const curDx = this.dx[idx] ?? 0;
        const curDy = this.dy[idx] ?? 0;
        const springFx = -curDx * stiffness;
        const springFy = -curDy * stiffness;

        const nextVx = ((this.vx[idx] ?? 0) + (forceX + springFx) * dt) * damping;
        const nextVy = ((this.vy[idx] ?? 0) + (forceY + springFy) * dt) * damping;

        this.vx[idx] = nextVx;
        this.vy[idx] = nextVy;
        this.dx[idx] = clamp(curDx + nextVx * dt, -260, 260);
        this.dy[idx] = clamp(curDy + nextVy * dt, -260, 260);

        const curScale = this.scale[idx] ?? 1;
        this.scale[idx] = curScale + (targetScale - curScale) * Math.min(1, dt * 14);
        const curGlow = this.glow[idx] ?? 0;
        this.glow[idx] = curGlow + (targetGlow - curGlow) * Math.min(1, dt * 12);
        this.alpha[idx] = 1;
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
