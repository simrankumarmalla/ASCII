"use client";

import React from "react";
import { Waves } from "lucide-react";
import { StudioSlider } from "@/components/common/StudioSlider";
import { DEFAULT_WAVE_CONFIG } from "@/core/presets";
import { useStudio } from "@/context/StudioProvider";
import type { WaveStyle } from "@/types/ascii";

const WAVE_STYLES: Array<{ value: WaveStyle; label: string }> = [
  { value: "circular-ripple", label: "Circular Ripple" },
  { value: "radial-wave", label: "Expanding Radial Wave" },
  { value: "double-ripple", label: "Double Ripple" },
  { value: "concentric", label: "Concentric Waves" },
  { value: "displacement", label: "Character Displacement" },
  { value: "brightness", label: "Brightness Pulse" },
  { value: "distortion", label: "Liquid Distortion" },
  { value: "trail", label: "Continuous Drag Trail" },
  { value: "scattering", label: "Scattering & Reassembly" },
];

export function WaveSettings() {
  const { waveConfig, updateWaveConfig } = useStudio();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-zinc-100 font-medium text-xs">
          <Waves className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          Touch & Tap Waves
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateWaveConfig(DEFAULT_WAVE_CONFIG)}
            className="text-[11px] text-zinc-400 hover:text-zinc-200 underline underline-offset-2"
          >
            Reset
          </button>
          <input
            type="checkbox"
            aria-label="Enable touch wave effect"
            checked={waveConfig.enabled}
            onChange={(e) => updateWaveConfig({ enabled: e.target.checked })}
            className="h-4 w-4 accent-cyan-400 cursor-pointer"
          />
        </div>
      </div>

      <p className="text-[11px] text-zinc-400 leading-relaxed">
        Tap anywhere on the ASCII portrait to launch an expanding digital ripple directly from your pointer.
      </p>

      {waveConfig.enabled && (
        <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#090a0d] p-3">
          <label className="block">
            <span className="text-[11px] text-zinc-400 block mb-1">Wave Style</span>
            <select
              aria-label="Wave style"
              value={waveConfig.style}
              onChange={(e) => updateWaveConfig({ style: e.target.value as WaveStyle })}
              className="w-full min-h-[40px] rounded-lg border border-white/[0.1] bg-[#101217] px-2.5 py-1.5 text-xs text-zinc-100"
            >
              {WAVE_STYLES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#101217] px-3 py-2 text-xs">
            <span className="text-zinc-300">Drag creates wave trail</span>
            <input
              type="checkbox"
              aria-label="Drag creates wave trail"
              checked={waveConfig.trailOnDrag}
              onChange={(e) => updateWaveConfig({ trailOnDrag: e.target.checked })}
              className="h-4 w-4 accent-cyan-400 cursor-pointer"
            />
          </label>

          <StudioSlider
            label="Wave Speed"
            value={waveConfig.speed}
            min={0.3}
            max={3.0}
            step={0.1}
            unit="x"
            onChange={(v) => updateWaveConfig({ speed: v })}
          />
          <StudioSlider
            label="Wave Radius"
            value={waveConfig.radius}
            min={60}
            max={420}
            step={10}
            unit="px"
            onChange={(v) => updateWaveConfig({ radius: v })}
          />
          <StudioSlider
            label="Wave Intensity"
            value={waveConfig.intensity}
            min={0.1}
            max={2.0}
            step={0.05}
            onChange={(v) => updateWaveConfig({ intensity: v })}
          />
          <StudioSlider
            label="Wave Duration"
            value={waveConfig.durationMs}
            min={400}
            max={3000}
            step={100}
            unit="ms"
            onChange={(v) => updateWaveConfig({ durationMs: v })}
          />
          <StudioSlider
            label="Wave Rings"
            value={waveConfig.rings}
            min={1}
            max={5}
            step={1}
            onChange={(v) => updateWaveConfig({ rings: v })}
          />
          <StudioSlider
            label="Distortion Strength"
            value={waveConfig.distortion}
            min={0}
            max={1.8}
            step={0.05}
            onChange={(v) => updateWaveConfig({ distortion: v })}
          />
          <StudioSlider
            label="Glow Intensity"
            value={waveConfig.glowIntensity}
            min={0}
            max={1.8}
            step={0.05}
            onChange={(v) => updateWaveConfig({ glowIntensity: v })}
          />
          <StudioSlider
            label="Wave Frequency"
            value={waveConfig.frequency}
            min={0.5}
            max={3.5}
            step={0.1}
            onChange={(v) => updateWaveConfig({ frequency: v })}
          />
        </div>
      )}
    </div>
  );
}
