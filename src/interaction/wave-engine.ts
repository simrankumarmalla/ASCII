import type { DynamicCellFrame } from "@/rendering/canvas-renderer";
import type { WaveConfig, WaveStyle } from "@/types/ascii";
import { clamp } from "@/utils/escape";

export interface PooledWave {
  active: boolean;
  originX: number;
  originY: number;
  startTimeMs: number;
  style: WaveStyle;
  strengthScale: number;
}

const MAX_POOL_SIZE = 16;

function hashCellAngle(idx: number): number {
  const s = Math.sin(idx * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * Math.PI * 2;
}

/**
 * Object-pooled multi-wave physics engine for touch/click ripples across ASCII cells.
 * Reuses fixed buffers and pre-allocated wave slots so mobile animations run without GC pauses.
 */
export class WaveEngine {
  private pool: PooledWave[] = Array.from({ length: MAX_POOL_SIZE }, () => ({
    active: false,
    originX: 0,
    originY: 0,
    startTimeMs: 0,
    style: "circular-ripple",
    strengthScale: 1,
  }));

  private count = 0;
  private dx = new Float32Array(0);
  private dy = new Float32Array(0);
  private vx = new Float32Array(0);
  private vy = new Float32Array(0);
  private scale = new Float32Array(0);
  private alpha = new Float32Array(0);
  private glow = new Float32Array(0);
  private waveEnergy = new Float32Array(0);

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
      this.waveEnergy = new Float32Array(count);
      this.scale.fill(1);
      this.alpha.fill(1);
    }
  }

  public triggerWave(
    x: number,
    y: number,
    style: WaveStyle,
    strengthScale = 1.0,
    maxActiveWaves = 12,
    nowMs = typeof performance !== "undefined" ? performance.now() : Date.now(),
  ): void {
    const cap = clamp(Math.round(maxActiveWaves), 1, MAX_POOL_SIZE);
    let slot: PooledWave | null = null;
    let activeCount = 0;
    let oldestSlot = this.pool[0]!;

    for (let i = 0; i < MAX_POOL_SIZE; i++) {
      const item = this.pool[i]!;
      if (item.active) {
        activeCount++;
        if (!oldestSlot.active || item.startTimeMs < oldestSlot.startTimeMs) {
          oldestSlot = item;
        }
      } else if (!slot) {
        slot = item;
      }
    }

    const target = activeCount >= cap || !slot ? oldestSlot : slot;
    target.active = true;
    target.originX = x;
    target.originY = y;
    target.startTimeMs = nowMs;
    target.style = style;
    target.strengthScale = clamp(strengthScale, 0.15, 2.0);
  }

  public getActiveWaves(): readonly PooledWave[] {
    return this.pool.filter((w) => w.active);
  }

  public getActiveWaveCount(): number {
    let n = 0;
    for (let i = 0; i < MAX_POOL_SIZE; i++) {
      if (this.pool[i]!.active) n++;
    }
    return n;
  }

  public getWaveEnergyBuffer(): Float32Array {
    return this.waveEnergy;
  }

  public getActiveWaveRings(
    config: WaveConfig,
    nowMs = typeof performance !== "undefined" ? performance.now() : Date.now(),
  ): Array<{ x: number; y: number; radius: number; alpha: number }> {
    if (!config.enabled || config.glowIntensity <= 0.05) return [];
    const duration = Math.max(250, config.durationMs / Math.max(0.25, config.speed));
    const baseRadius = Math.max(36, config.radius);
    const out: Array<{ x: number; y: number; radius: number; alpha: number }> = [];

    for (let i = 0; i < MAX_POOL_SIZE; i++) {
      const w = this.pool[i]!;
      if (!w.active) continue;
      const age = Math.max(0, nowMs - w.startTimeMs);
      if (age >= duration) continue;
      const t = clamp(age / duration, 0, 1);
      const maxR =
        baseRadius * (w.style === "radial-wave" ? 1.35 : w.style === "trail" ? 0.65 : 1.0);
      const alpha = (1 - t) * (1 - t * 0.35) * Math.min(1, config.glowIntensity * 0.45) * w.strengthScale;
      if (alpha > 0.02) {
        out.push({
          x: w.originX,
          y: w.originY,
          radius: Math.max(4, t * maxR),
          alpha,
        });
      }
    }
    return out;
  }

  public clear(): void {
    for (let i = 0; i < MAX_POOL_SIZE; i++) {
      this.pool[i]!.active = false;
    }
    this.dx.fill(0);
    this.dy.fill(0);
    this.vx.fill(0);
    this.vy.fill(0);
    this.scale.fill(1);
    this.alpha.fill(1);
    this.glow.fill(0);
    this.waveEnergy.fill(0);
  }

  public isSettled(): boolean {
    if (this.getActiveWaveCount() > 0) return false;
    for (let i = 0; i < this.count; i += 4) {
      if (
        Math.abs(this.dx[i] ?? 0) > 0.08 ||
        Math.abs(this.dy[i] ?? 0) > 0.08 ||
        Math.abs((this.scale[i] ?? 1) - 1) > 0.015 ||
        (this.glow[i] ?? 0) > 0.015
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
    config: WaveConfig,
    dtMs: number,
    nowMs: number,
  ): DynamicCellFrame & { waveEnergy: Float32Array } {
    const count = cols * rows;
    this.ensureSize(count);

    const duration = Math.max(250, config.durationMs / Math.max(0.25, config.speed));
    let anyActive = false;
    for (let i = 0; i < MAX_POOL_SIZE; i++) {
      const w = this.pool[i]!;
      if (!w.active) continue;
      if (nowMs - w.startTimeMs >= duration) {
        w.active = false;
      } else {
        anyActive = true;
      }
    }

    const dt = clamp(dtMs / 1000, 0.004, 0.05);
    const omega = 12.5;
    const stiffness = omega * omega;
    const damping = Math.exp(-2.0 * omega * dt);
    const scaleLerp = 1 - Math.exp(-18 * dt);
    const glowLerp = 1 - Math.exp(-16 * dt);

    const baseRadius = Math.max(36, config.radius);
    const freq = clamp(config.frequency, 0.4, 4.0);
    const rings = clamp(Math.round(config.rings), 1, 6);
    const intensity = clamp(config.intensity, 0, 2.5);
    const distortAmp = clamp(config.distortion, 0, 2.0);
    const glowAmp = clamp(config.glowIntensity, 0, 2.0);

    for (let row = 0; row < rows; row++) {
      const cy = (row + 0.5) * cellHeight;
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col;
        const cx = (col + 0.5) * cellWidth;

        let forceX = 0;
        let forceY = 0;
        let targetScale = 1;
        let targetGlow = 0;
        let energy = 0;

        if (config.enabled && anyActive) {
          for (let wi = 0; wi < MAX_POOL_SIZE; wi++) {
            const w = this.pool[wi]!;
            if (!w.active) continue;

            const age = Math.max(0, nowMs - w.startTimeMs);
            const t = clamp(age / duration, 0, 1);
            // Smooth fade-out envelope so wave disappears without popping
            const lifeFade = (1 - t) * (1 - t * 0.35);

            const rx = cx - w.originX;
            const ry = cy - w.originY;
            const distSq = rx * rx + ry * ry;
            const maxR =
              baseRadius * (w.style === "radial-wave" ? 1.35 : w.style === "trail" ? 0.65 : 1.0);
            if (distSq > maxR * maxR) continue;

            const dist = Math.max(0.5, Math.sqrt(distSq));
            const nx = rx / dist;
            const ny = ry / dist;
            const frontR = t * maxR;
            const bandW = Math.max(22, (maxR * 0.28) / freq);
            const deltaFront = dist - frontR;

            let waveFactor = 0;
            let dispStrength = 0;
            let radialAngleShift = 0;
            let scaleDelta = 0;
            let glowDelta = 0;

            switch (w.style) {
              case "circular-ripple": {
                const env = Math.exp(-(deltaFront * deltaFront) / (bandW * bandW));
                const osc = Math.cos((deltaFront / bandW) * Math.PI * 1.35);
                waveFactor = env;
                dispStrength = osc * env * 1350;
                scaleDelta = env * 0.32 * distortAmp;
                glowDelta = env * 0.85 * glowAmp;
                break;
              }
              case "radial-wave": {
                const env = Math.exp(-(deltaFront * deltaFront) / (bandW * bandW * 2.1));
                waveFactor = env;
                dispStrength = env * 1750;
                scaleDelta = env * 0.42 * distortAmp;
                glowDelta = env * 0.72 * glowAmp;
                break;
              }
              case "double-ripple": {
                const f2 = Math.max(0, t - 0.18) * maxR;
                const d1 = dist - frontR;
                const d2 = dist - f2;
                const e1 = Math.exp(-(d1 * d1) / (bandW * bandW));
                const e2 = t > 0.18 ? Math.exp(-(d2 * d2) / (bandW * bandW)) * 0.75 : 0;
                waveFactor = Math.min(1, e1 + e2);
                dispStrength = (e1 + e2 * 0.9) * 1400;
                scaleDelta = waveFactor * 0.35 * distortAmp;
                glowDelta = waveFactor * 0.82 * glowAmp;
                break;
              }
              case "concentric": {
                const localBand = bandW * 0.75;
                let sumE = 0;
                for (let rIdx = 0; rIdx < rings; rIdx++) {
                  const delayFrac = rIdx * (0.55 / Math.max(1, rings));
                  if (t <= delayFrac) continue;
                  const ringFront = ((t - delayFrac) / (1 - delayFrac * 0.65)) * maxR;
                  const dr = dist - ringFront;
                  const ringFade = 1 - rIdx * 0.12;
                  sumE += Math.exp(-(dr * dr) / (localBand * localBand)) * ringFade;
                }
                waveFactor = Math.min(1.2, sumE);
                dispStrength = waveFactor * 1200;
                scaleDelta = waveFactor * 0.28 * distortAmp;
                glowDelta = Math.min(1.2, waveFactor * 0.75 * glowAmp);
                break;
              }
              case "displacement": {
                const env = Math.exp(-(deltaFront * deltaFront) / (bandW * bandW * 1.4));
                waveFactor = env;
                dispStrength = env * 2400;
                radialAngleShift = 0.28 * distortAmp;
                scaleDelta = env * 0.2 * distortAmp;
                glowDelta = env * 0.55 * glowAmp;
                break;
              }
              case "brightness": {
                const env = Math.exp(-(deltaFront * deltaFront) / (bandW * bandW * 1.8));
                waveFactor = env;
                dispStrength = env * 280;
                scaleDelta = env * 0.24 * distortAmp;
                glowDelta = env * 1.15 * glowAmp;
                break;
              }
              case "distortion": {
                const env = Math.exp(-(deltaFront * deltaFront) / (bandW * bandW * 1.5));
                const phase = Math.sin(dist * 0.16 * freq - t * 14);
                waveFactor = env;
                dispStrength = phase * env * 1550 * Math.max(0.4, distortAmp);
                radialAngleShift = phase * 0.65 * distortAmp;
                scaleDelta = phase * env * 0.45 * distortAmp;
                glowDelta = env * 0.7 * glowAmp;
                break;
              }
              case "trail": {
                const env = Math.exp(-(deltaFront * deltaFront) / (bandW * bandW * 0.9));
                waveFactor = env;
                dispStrength = env * 1150;
                scaleDelta = env * 0.25 * distortAmp;
                glowDelta = env * 0.78 * glowAmp;
                break;
              }
              case "scattering": {
                const env = Math.exp(-(deltaFront * deltaFront) / (bandW * bandW * 1.3));
                const ang = hashCellAngle(idx);
                waveFactor = env;
                const sAmp = env * 1950 * intensity * w.strengthScale * lifeFade;
                forceX += Math.cos(ang) * sAmp;
                forceY += Math.sin(ang) * sAmp;
                scaleDelta = env * 0.35 * distortAmp;
                glowDelta = env * 0.9 * glowAmp;
                break;
              }
            }

            const weight = intensity * w.strengthScale * lifeFade;
            if (dispStrength !== 0 && w.style !== "scattering") {
              const cosS = Math.cos(radialAngleShift);
              const sinS = Math.sin(radialAngleShift);
              const dirX = nx * cosS - ny * sinS;
              const dirY = nx * sinS + ny * cosS;
              forceX += dirX * dispStrength * weight;
              forceY += dirY * dispStrength * weight;
            }

            targetScale = Math.max(0.45, targetScale + scaleDelta * weight);
            targetGlow = Math.max(targetGlow, glowDelta * weight);
            energy = Math.min(1, energy + waveFactor * weight);
          }
        }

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
        this.scale[idx] = curScale + (targetScale - curScale) * scaleLerp;
        const curGlow = this.glow[idx] ?? 0;
        this.glow[idx] = curGlow + (Math.min(1.3, targetGlow) - curGlow) * glowLerp;
        this.alpha[idx] = 1;
        this.waveEnergy[idx] = energy;
      }
    }

    return {
      dx: this.dx,
      dy: this.dy,
      scale: this.scale,
      alpha: this.alpha,
      glow: this.glow,
      waveEnergy: this.waveEnergy,
    };
  }
}
