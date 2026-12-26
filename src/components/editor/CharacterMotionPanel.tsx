"use client";

import React from "react";
import { Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import { StudioSlider } from "@/components/common/StudioSlider";
import { useStudio } from "@/context/StudioProvider";
import { resolveCharacterRamp } from "@/core/character-density";
import { CHARACTER_RAMPS, DEFAULT_CHARACTER_MOTION_CONFIG } from "@/core/presets";
import type { CharacterMotionMode, CharacterRampId } from "@/types/ascii";

const MOTION_MODES: Array<{ value: CharacterMotionMode; label: string; hint: string }> = [
  {
    value: "luminance-preserved",
    label: "Luminance-Preserved Morph",
    hint: "Cycles among similar-density characters so portrait structure stays crisp.",
  },
  {
    value: "sequential",
    label: "Sequential Character Cycling",
    hint: "Steps smoothly through every glyph in your selected character set.",
  },
  {
    value: "randomized",
    label: "Controlled Random Morph",
    hint: "Staggered per-cell pseudo-random glyph changes without harsh flicker.",
  },
  {
    value: "wave-reactive",
    label: "Wave-Based Character Cycling",
    hint: "Traveling digital wave of glyph morphing boosted on every tap ripple.",
  },
  {
    value: "global-flow",
    label: "Global Character Flow",
    hint: "Continuous multi-region flow across highlights, midtones, and shadows.",
  },
];

interface CharacterMotionPanelProps {
  onResetMotion?: () => void;
}

export function CharacterMotionPanel({ onResetMotion }: CharacterMotionPanelProps) {
  const {
    characterMotionConfig,
    updateCharacterMotionConfig,
    settings,
    updateSettings,
  } = useStudio();

  const activeChars = resolveCharacterRamp(settings.rampId, settings.customCharset);
  const currentModeInfo = MOTION_MODES.find((m) => m.value === characterMotionConfig.mode);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-zinc-100 font-medium text-xs">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          Character Motion
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateCharacterMotionConfig(DEFAULT_CHARACTER_MOTION_CONFIG)}
            className="text-[11px] text-zinc-400 hover:text-zinc-200 underline underline-offset-2"
          >
            Reset
          </button>
          <input
            type="checkbox"
            aria-label="Enable Character Motion"
            checked={characterMotionConfig.enabled}
            onChange={(e) =>
              updateCharacterMotionConfig({
                enabled: e.target.checked,
                playing: e.target.checked ? true : characterMotionConfig.playing,
              })
            }
            className="h-4 w-4 accent-emerald-400 cursor-pointer"
          />
        </div>
      </div>

      <p className="text-[11px] text-zinc-400 leading-relaxed">
        Continuously cycle actual portrait glyphs across your selected character set while preserving grid alignment.
      </p>

      {characterMotionConfig.enabled && (
        <div className="space-y-3 rounded-xl border border-emerald-500/20 bg-[#090a0d] p-3">
          {/* Play / Pause / Reset Playback Row */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateCharacterMotionConfig({ playing: !characterMotionConfig.playing })
              }
              aria-label={
                characterMotionConfig.playing
                  ? "Pause Character Motion"
                  : "Resume Character Motion"
              }
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
            >
              {characterMotionConfig.playing ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Resume</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onResetMotion?.();
                updateCharacterMotionConfig({ playing: true });
              }}
              aria-label="Restart Character Motion cycle"
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#101217] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              onClick={() => updateCharacterMotionConfig({ enabled: false })}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-white/[0.08] bg-[#101217] px-2 py-1.5 text-xs text-zinc-400 hover:text-white"
            >
              Static
            </button>
          </div>

          <label className="block">
            <span className="text-[11px] text-zinc-400 block mb-1">Cycling Algorithm</span>
            <select
              aria-label="Character Motion mode"
              value={characterMotionConfig.mode}
              onChange={(e) =>
                updateCharacterMotionConfig({
                  mode: e.target.value as CharacterMotionMode,
                })
              }
              className="w-full min-h-[40px] rounded-lg border border-white/[0.1] bg-[#101217] px-2.5 py-1.5 text-xs text-zinc-100"
            >
              {MOTION_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            {currentModeInfo && (
              <span className="mt-1 block text-[10px] text-zinc-500">{currentModeInfo.hint}</span>
            )}
          </label>

          {/* Character set sync inside Character Motion */}
          <div className="space-y-1.5 border-t border-white/[0.06] pt-2.5">
            <label className="block">
              <span className="text-[11px] text-zinc-400 block mb-1">Active Glyph Set</span>
              <select
                aria-label="Character Motion glyph set"
                value={settings.rampId}
                onChange={(e) =>
                  updateSettings(
                    { rampId: e.target.value as CharacterRampId },
                    { immediate: true },
                  )
                }
                className="w-full min-h-[38px] rounded-lg border border-white/[0.1] bg-[#101217] px-2.5 py-1.5 text-xs text-zinc-100"
              >
                <option value="default">Default ( .:-=+*#%@)</option>
                <option value="basic">Basic Density</option>
                <option value="detailed">Detailed 70-Glyph</option>
                <option value="extended">Extended Block Glyphs</option>
                <option value="blocks">Vertical Shade Blocks</option>
                <option value="binary">Binary (0 / 1)</option>
                <option value="numeric">Numeric (0-9)</option>
                <option value="alphabetic">Alphabetic (a-Z)</option>
                <option value="custom">Custom Characters</option>
              </select>
            </label>

            {settings.rampId === "custom" ? (
              <input
                type="text"
                aria-label="Custom Character Motion sequence"
                value={settings.customCharset}
                onChange={(e) => updateSettings({ customCharset: e.target.value })}
                placeholder={CHARACTER_RAMPS.default}
                className="w-full min-h-[38px] rounded-lg border border-white/[0.1] bg-[#101217] px-2.5 py-1.5 font-mono-studio text-xs text-zinc-100"
              />
            ) : (
              <p className="rounded border border-white/[0.06] bg-black/40 px-2 py-1 font-mono-studio text-[10px] text-emerald-300/80 break-all">
                Cycle ({activeChars.length}): {activeChars.join("")}
              </p>
            )}
          </div>

          <label className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#101217] px-3 py-2 text-xs">
            <span className="text-zinc-300">Accelerate on touch wave</span>
            <input
              type="checkbox"
              aria-label="Accelerate glyph cycling on touch wave"
              checked={characterMotionConfig.reactToWave}
              onChange={(e) => updateCharacterMotionConfig({ reactToWave: e.target.checked })}
              className="h-4 w-4 accent-emerald-400 cursor-pointer"
            />
          </label>

          <StudioSlider
            label="Motion Speed"
            value={characterMotionConfig.speed}
            min={0.2}
            max={3.0}
            step={0.1}
            unit="x"
            onChange={(v) => updateCharacterMotionConfig({ speed: v })}
          />
          <StudioSlider
            label="Cycle Frequency"
            value={characterMotionConfig.changeFrequency}
            min={0.5}
            max={12.0}
            step={0.5}
            unit="/s"
            onChange={(v) => updateCharacterMotionConfig({ changeFrequency: v })}
          />
          <StudioSlider
            label="Cycling Intensity"
            value={characterMotionConfig.intensity}
            min={0.1}
            max={1.0}
            step={0.05}
            onChange={(v) => updateCharacterMotionConfig({ intensity: v })}
          />
        </div>
      )}
    </div>
  );
}
