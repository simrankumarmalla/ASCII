"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  MousePointerClick,
  Palette,
  ScanFace,
  Sliders,
  Sparkles,
  Type,
  Waves,
} from "lucide-react";
import { StudioSlider } from "@/components/common/StudioSlider";
import { CharacterMotionPanel } from "@/components/editor/CharacterMotionPanel";
import { WaveSettings } from "@/components/editor/WaveSettings";
import { useStudio } from "@/context/StudioProvider";
import {
  BUILT_IN_STYLE_PRESETS,
  CHARACTER_RAMPS,
  COLOR_PALETTES,
  COLUMN_PRESETS,
  FONT_FAMILY_MAP,
  SKIN_TONE_PRESETS,
} from "@/core/presets";
import type {
  CharacterRampId,
  ColorMode,
  ColorPaletteId,
  ConversionAlgorithm,
  CursorEffectMode,
  FontFamilyId,
  MovingFontsStyle,
  RevealConfig,
  RevealDirection,
  RevealEasing,
  RevealMode,
  SkinTonePresetId,
} from "@/types/ascii";

type TabId = "style" | "tone" | "fx";

interface EditorControlsSidebarProps {
  onOpenPresets?: () => void;
  embedded?: boolean;
  defaultTab?: TabId;
}

const QUICK_PRESET_IDS = [
  "classic-monochrome",
  "black-on-white",
  "original-color",
  "matrix-green",
  "cyberpunk-neon",
  "outline-ascii",
];

export function EditorControlsSidebar({
  onOpenPresets,
  embedded = false,
  defaultTab = "style",
}: EditorControlsSidebarProps) {
  const {
    settings,
    updateSettings,
    applyPreset,
    grid,
    revealConfig,
    updateRevealConfig,
    triggerRevealPlayback,
    cursorConfig,
    updateCursorConfig,
  } = useStudio();

  const [tab, setTab] = useState<TabId>(defaultTab);
  const [showAdvancedGrid, setShowAdvancedGrid] = useState(false);
  const [showPrecisionTone, setShowPrecisionTone] = useState(false);

  const quickPresets = BUILT_IN_STYLE_PRESETS.filter((p) =>
    QUICK_PRESET_IDS.includes(p.id),
  );

  const tabs: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "style", label: "Style", icon: Type },
    { id: "tone", label: "Tone", icon: Sliders },
    { id: "fx", label: "Effects", icon: Sparkles },
  ];

  const selectSkinPreset = (presetId: SkinTonePresetId) => {
    if (presetId === "original") {
      updateSettings(
        {
          skinTonePreset: "original",
          skinToneStrength: 0,
        },
        { immediate: true },
      );
      return;
    }
    const preset = SKIN_TONE_PRESETS[presetId];
    updateSettings(
      {
        skinTonePreset: presetId,
        skinToneColor: presetId === "custom" ? settings.skinToneColor : preset.color,
        skinToneStrength: Math.max(55, settings.skinToneStrength || 70),
        colorMode: settings.colorMode === "monochrome" ? "original" : settings.colorMode,
      },
      { immediate: true },
    );
  };

  return (
    <aside
      aria-label={embedded ? "Mobile ASCII conversion controls" : "ASCII conversion controls"}
      className={
        embedded
          ? "flex flex-col"
          : "flex flex-col rounded-2xl border border-white/[0.08] bg-[#101217] overflow-hidden"
      }
    >
      {/* Quick Style Presets Strip */}
      <div className="border-b border-white/[0.07] bg-[#13161d] px-3.5 py-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-zinc-400">Quick Styles</span>
          {onOpenPresets && (
            <button
              type="button"
              onClick={onOpenPresets}
              className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300"
            >
              All {BUILT_IN_STYLE_PRESETS.length}+ Styles →
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {quickPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-300 hover:border-white/20 hover:text-white transition"
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: preset.previewAccent }}
              />
              <span>
                {preset.name
                  .replace(" ASCII", "")
                  .replace(" Monochrome", "")
                  .replace("Green", "Matrix")
                  .replace("Matrix Matrix", "Matrix")}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 3 Clean Tabs */}
      <div className="grid grid-cols-3 border-b border-white/[0.07] bg-[#0c0e12]">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition ${
                active
                  ? "border-cyan-400 text-white bg-white/[0.03]"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div
        className={
          embedded
            ? "p-1 space-y-5 text-xs"
            : "p-4 space-y-5 overflow-y-auto max-h-[calc(100vh-240px)] text-xs"
        }
      >
        {tab === "style" && (
          <>
            {/* Detail / Resolution */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-zinc-200">Detail & Grid</span>
                {grid && (
                  <span className="text-[11px] font-mono-studio text-zinc-500">
                    {grid.columns}×{grid.rows}
                  </span>
                )}
              </div>

              <StudioSlider
                label="Character Width (Columns)"
                value={settings.columns}
                min={20}
                max={420}
                step={2}
                onChange={(v) => updateSettings({ columns: v })}
              />

              <div className="flex flex-wrap gap-1">
                {COLUMN_PRESETS.map((presetCols) => (
                  <button
                    key={presetCols}
                    type="button"
                    onClick={() =>
                      updateSettings({ columns: presetCols }, { immediate: true })
                    }
                    className={`rounded-md px-2 py-0.5 text-[10px] font-mono-studio border transition ${
                      settings.columns === presetCols
                        ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
                        : "border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {presetCols}
                  </button>
                ))}
              </div>

              <label className="block pt-1">
                <span className="text-zinc-300 font-medium block mb-1.5">
                  Conversion Algorithm
                </span>
                <select
                  aria-label="Conversion Algorithm"
                  value={settings.algorithm}
                  onChange={(e) =>
                    updateSettings(
                      { algorithm: e.target.value as ConversionAlgorithm },
                      { immediate: true },
                    )
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-2 text-xs text-zinc-100"
                >
                  <option value="standard">Standard Luminance</option>
                  <option value="adaptive">Adaptive Contrast</option>
                  <option value="edge-aware">Edge-Aware Outline</option>
                  <option value="dithering">Floyd–Steinberg Dithering</option>
                  <option value="portrait">Portrait Enhancement</option>
                  <option value="glyph">Glyph Shape Matching</option>
                  <option value="color">Full Color ASCII</option>
                  <option value="high-detail">High-Detail Micro</option>
                </select>
              </label>
            </div>

            {/* Character Set */}
            <div className="space-y-2.5 border-t border-white/[0.07] pt-3.5">
              <label className="block">
                <span className="text-zinc-300 font-medium block mb-1.5">Character Set</span>
                <select
                  aria-label="Character Set"
                  value={settings.rampId}
                  onChange={(e) =>
                    updateSettings(
                      { rampId: e.target.value as CharacterRampId },
                      { immediate: true },
                    )
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-2 text-zinc-100"
                >
                  <option value="default">Default ( .:-=+*#%@)</option>
                  <option value="basic">Basic Density</option>
                  <option value="detailed">Detailed 70-Glyph</option>
                  <option value="extended">Extended Block Glyphs</option>
                  <option value="blocks">Vertical Shade Blocks</option>
                  <option value="binary">Binary (0 / 1)</option>
                  <option value="numeric">Numeric (0–9)</option>
                  <option value="alphabetic">Alphabetic (a–Z)</option>
                  <option value="custom">Custom Characters</option>
                </select>
              </label>

              {settings.rampId === "custom" ? (
                <label className="block">
                  <span className="text-zinc-400 block mb-1">Custom Character Ramp</span>
                  <input
                    type="text"
                    value={settings.customCharset}
                    onChange={(e) => updateSettings({ customCharset: e.target.value })}
                    placeholder="Light to dark, e.g.  .:-=+*#%@"
                    className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-1.5 font-mono-studio text-zinc-100"
                  />
                </label>
              ) : (
                <p className="rounded-md border border-white/[0.06] bg-[#090a0d] px-2.5 py-1.5 font-mono-studio text-[10px] text-zinc-500 break-all">
                  {CHARACTER_RAMPS[settings.rampId]}
                </p>
              )}
            </div>

            {/* Color */}
            <div className="space-y-3 border-t border-white/[0.07] pt-3.5">
              <div className="flex items-center gap-1.5 text-zinc-200 font-medium">
                <Palette className="h-3.5 w-3.5 text-cyan-400" />
                <span>Color & Theme</span>
              </div>

              <label className="block">
                <span className="text-zinc-400 block mb-1">Color Mode</span>
                <select
                  aria-label="Color Mode"
                  value={settings.colorMode}
                  onChange={(e) =>
                    updateSettings(
                      { colorMode: e.target.value as ColorMode },
                      { immediate: true },
                    )
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-2 text-zinc-100"
                >
                  <option value="monochrome">Monochrome Ink</option>
                  <option value="original">Original Photo Colors</option>
                  <option value="palette">Gradient Palette</option>
                  <option value="grayscale">Grayscale Shading</option>
                </select>
              </label>

              {settings.colorMode === "palette" && (
                <div className="space-y-2">
                  <select
                    aria-label="Color Palette"
                    value={settings.paletteId}
                    onChange={(e) => {
                      const pid = e.target.value as ColorPaletteId;
                      const bgPatch =
                        pid !== "custom"
                          ? { backgroundColor: COLOR_PALETTES[pid].background }
                          : {};
                      updateSettings(
                        { paletteId: pid, ...bgPatch },
                        { immediate: true },
                      );
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-1.5 text-zinc-100"
                  >
                    {Object.entries(COLOR_PALETTES).map(([id, pal]) => (
                      <option key={id} value={id}>
                        {pal.label}
                      </option>
                    ))}
                    <option value="custom">Custom Palette</option>
                  </select>

                  {settings.paletteId === "custom" && (
                    <div className="flex items-center gap-2">
                      {settings.customPalette.map((hex, idx) => (
                        <input
                          key={idx}
                          type="color"
                          aria-label={`Palette stop ${idx + 1}`}
                          value={hex}
                          onChange={(e) => {
                            const next = [...settings.customPalette];
                            next[idx] = e.target.value;
                            updateSettings({ customPalette: next });
                          }}
                          className="h-7 w-8 cursor-pointer rounded bg-transparent border border-white/10"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#090a0d] px-2.5 py-1.5">
                  <span className="text-zinc-300">Ink</span>
                  <input
                    type="color"
                    aria-label="Foreground color"
                    value={settings.foregroundColor}
                    onChange={(e) => updateSettings({ foregroundColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer bg-transparent border-0"
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#090a0d] px-2.5 py-1.5">
                  <span className="text-zinc-300">Backdrop</span>
                  <input
                    type="color"
                    aria-label="Background color"
                    value={settings.backgroundColor}
                    onChange={(e) => updateSettings({ backgroundColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer bg-transparent border-0"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#090a0d] px-3 py-2">
                <span className="text-zinc-300">Invert Light / Dark</span>
                <input
                  type="checkbox"
                  checked={settings.invertColors}
                  onChange={(e) =>
                    updateSettings(
                      { invertColors: e.target.checked },
                      { immediate: true },
                    )
                  }
                  className="accent-cyan-400"
                />
              </label>
            </div>

            {/* Collapsible Advanced Typography & Grid */}
            <div className="border-t border-white/[0.07] pt-3">
              <button
                type="button"
                onClick={() => setShowAdvancedGrid((v) => !v)}
                className="flex w-full items-center justify-between py-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-200"
              >
                <span>Typography, Spacing & Grid Details</span>
                {showAdvancedGrid ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>

              {showAdvancedGrid && (
                <div className="mt-3 space-y-3.5">
                  <label className="block">
                    <span className="text-zinc-300 block mb-1">Font Family</span>
                    <select
                      value={settings.fontFamily}
                      onChange={(e) =>
                        updateSettings(
                          { fontFamily: e.target.value as FontFamilyId },
                          { immediate: true },
                        )
                      }
                      className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-1.5 text-zinc-100"
                    >
                      {Object.entries(FONT_FAMILY_MAP).map(([id, spec]) => (
                        <option key={id} value={id}>
                          {spec.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <StudioSlider
                    label="Font Size"
                    value={settings.fontSize}
                    min={6}
                    max={32}
                    step={0.5}
                    unit="px"
                    onChange={(v) => updateSettings({ fontSize: v })}
                  />
                  <StudioSlider
                    label="Character Density Bias"
                    value={settings.characterDensity}
                    min={-50}
                    max={50}
                    onChange={(v) => updateSettings({ characterDensity: v })}
                  />
                  <StudioSlider
                    label="Letter Spacing"
                    value={settings.letterSpacing}
                    min={-2}
                    max={8}
                    step={0.5}
                    unit="px"
                    onChange={(v) => updateSettings({ letterSpacing: v })}
                  />
                  <StudioSlider
                    label="Line Spacing"
                    value={settings.lineSpacing}
                    min={0.75}
                    max={1.85}
                    step={0.05}
                    unit="×"
                    onChange={(v) => updateSettings({ lineSpacing: v })}
                  />
                  <StudioSlider
                    label="Character Opacity"
                    value={settings.characterOpacity}
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    onChange={(v) => updateSettings({ characterOpacity: v })}
                  />

                  <label className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#090a0d] px-3 py-2">
                    <span className="text-zinc-300">Auto Aspect Ratio</span>
                    <input
                      type="checkbox"
                      checked={settings.autoAspectRatio}
                      onChange={(e) =>
                        updateSettings(
                          { autoAspectRatio: e.target.checked },
                          { immediate: true },
                        )
                      }
                      className="accent-cyan-400"
                    />
                  </label>

                  {!settings.autoAspectRatio && (
                    <StudioSlider
                      label="Character Rows"
                      value={settings.rows}
                      min={10}
                      max={320}
                      step={1}
                      onChange={(v) => updateSettings({ rows: v })}
                    />
                  )}

                  <StudioSlider
                    label="Aspect Ratio Calibration"
                    value={settings.aspectRatioCorrection}
                    min={0.4}
                    max={0.85}
                    step={0.01}
                    onChange={(v) => updateSettings({ aspectRatioCorrection: v })}
                  />

                  <StudioSlider
                    label="Cell Width (0=auto)"
                    value={settings.cellWidthOverride}
                    min={0}
                    max={28}
                    step={0.5}
                    unit="px"
                    onChange={(v) => updateSettings({ cellWidthOverride: v })}
                  />
                  <StudioSlider
                    label="Cell Height (0=auto)"
                    value={settings.cellHeightOverride}
                    min={0}
                    max={36}
                    step={0.5}
                    unit="px"
                    onChange={(v) => updateSettings({ cellHeightOverride: v })}
                  />

                  <label className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#090a0d] px-3 py-2">
                    <span className="text-zinc-300">Transparent Canvas</span>
                    <input
                      type="checkbox"
                      checked={settings.transparentBackground}
                      onChange={(e) =>
                        updateSettings({ transparentBackground: e.target.checked })
                      }
                      className="accent-cyan-400"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#090a0d] px-3 py-2">
                    <span className="text-zinc-300">Preserve Image Alpha</span>
                    <input
                      type="checkbox"
                      checked={settings.preserveTransparency}
                      onChange={(e) =>
                        updateSettings(
                          { preserveTransparency: e.target.checked },
                          { immediate: true },
                        )
                      }
                      className="accent-cyan-400"
                    />
                  </label>
                </div>
              )}
            </div>
          </>
        )}

        {tab === "tone" && (
          <div className="space-y-4">
            <div className="space-y-3.5">
              <StudioSlider
                label="Brightness"
                value={settings.brightness}
                min={-100}
                max={100}
                onChange={(v) => updateSettings({ brightness: v })}
              />
              <StudioSlider
                label="Contrast"
                value={settings.contrast}
                min={-95}
                max={100}
                onChange={(v) => updateSettings({ contrast: v })}
              />
              <StudioSlider
                label="Sharpness"
                value={settings.sharpness}
                min={0}
                max={100}
                onChange={(v) => updateSettings({ sharpness: v })}
              />
              <StudioSlider
                label="Saturation"
                value={settings.saturation}
                min={-100}
                max={100}
                onChange={(v) => updateSettings({ saturation: v })}
              />
            </div>

            {/* Skin Tone Customization */}
            <div className="space-y-3 border-t border-white/[0.07] pt-3.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-zinc-200">Portrait Skin Tone</span>
                <span className="text-[10px] text-zinc-400">
                  {SKIN_TONE_PRESETS[settings.skinTonePreset]?.label ?? "Custom"}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  Object.entries(SKIN_TONE_PRESETS) as Array<
                    [SkinTonePresetId, { label: string; color: string }]
                  >
                )
                  .filter(([id]) => id !== "custom")
                  .map(([id, spec]) => {
                    const active = settings.skinTonePreset === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectSkinPreset(id)}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] transition ${
                          active
                            ? "border-cyan-400 bg-cyan-500/15 text-white"
                            : "border-white/[0.08] bg-[#090a0d] text-zinc-300 hover:border-white/20"
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full shrink-0 border border-white/25"
                          style={{
                            background:
                              id === "original"
                                ? "linear-gradient(135deg, #52525b 45%, #a1a1aa 55%)"
                                : spec.color,
                          }}
                        />
                        <span className="truncate">{spec.label}</span>
                      </button>
                    );
                  })}

                <label
                  className={`flex items-center justify-between rounded-lg border px-2 py-1 text-[10px] cursor-pointer ${
                    settings.skinTonePreset === "custom"
                      ? "border-cyan-400 bg-cyan-500/15 text-white"
                      : "border-white/[0.08] bg-[#090a0d] text-zinc-300 hover:border-white/20"
                  }`}
                >
                  <span>Custom</span>
                  <input
                    type="color"
                    aria-label="Custom skin tone color"
                    value={settings.skinToneColor}
                    onChange={(e) =>
                      updateSettings({
                        skinTonePreset: "custom",
                        skinToneColor: e.target.value,
                        skinToneStrength: Math.max(55, settings.skinToneStrength || 70),
                        colorMode:
                          settings.colorMode === "monochrome"
                            ? "original"
                            : settings.colorMode,
                      })
                    }
                    className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>

              {settings.skinTonePreset !== "original" && (
                <StudioSlider
                  label="Skin Tone Blend"
                  value={settings.skinToneStrength}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateSettings({ skinToneStrength: v })}
                />
              )}

              <StudioSlider
                label="Skin Warmth & Glow"
                value={settings.skinToneWarmth}
                min={-30}
                max={30}
                onChange={(v) => updateSettings({ skinToneWarmth: v })}
              />
            </div>

            <div className="border-t border-white/[0.07] pt-3">
              <button
                type="button"
                onClick={() => setShowPrecisionTone((v) => !v)}
                className="flex w-full items-center justify-between py-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-200"
              >
                <span>Precision Tone & Edge Controls</span>
                {showPrecisionTone ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>

              {showPrecisionTone && (
                <div className="mt-3 space-y-3.5">
                  <StudioSlider
                    label="Gamma"
                    value={settings.gamma}
                    min={0.25}
                    max={2.8}
                    step={0.05}
                    onChange={(v) => updateSettings({ gamma: v })}
                  />
                  <StudioSlider
                    label="Exposure"
                    value={settings.exposure}
                    min={-2.0}
                    max={2.0}
                    step={0.05}
                    unit=" EV"
                    onChange={(v) => updateSettings({ exposure: v })}
                  />
                  <StudioSlider
                    label="Noise Reduction"
                    value={settings.noiseReduction}
                    min={0}
                    max={100}
                    onChange={(v) => updateSettings({ noiseReduction: v })}
                  />
                  <StudioSlider
                    label="Edge Sensitivity"
                    value={settings.edgeSensitivity}
                    min={0}
                    max={100}
                    onChange={(v) => updateSettings({ edgeSensitivity: v })}
                  />
                  <StudioSlider
                    label="Dithering Strength"
                    value={settings.ditheringStrength}
                    min={0}
                    max={100}
                    onChange={(v) => updateSettings({ ditheringStrength: v })}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "fx" && (
          <>
            {/* Character Motion (Glyph Cycling) */}
            <CharacterMotionPanel />

            {/* Touch-Responsive ASCII Waves */}
            <div className="border-t border-white/[0.07] pt-3.5">
              <WaveSettings />
            </div>

            {/* Moving Fonts */}
            <div className="space-y-3 border-t border-white/[0.07] pt-3.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
                  <Waves className="h-3.5 w-3.5 text-cyan-400" />
                  Moving Fonts
                </span>
                <input
                  type="checkbox"
                  aria-label="Enable moving fonts"
                  checked={revealConfig.movingFonts}
                  onChange={(e) =>
                    updateRevealConfig({ movingFonts: e.target.checked })
                  }
                  className="accent-cyan-400"
                />
              </div>

              <label className="block">
                <span className="text-zinc-400 block mb-1">Motion Style</span>
                <select
                  aria-label="Moving fonts style"
                  value={revealConfig.movingFontsStyle}
                  onChange={(e) =>
                    updateRevealConfig({
                      movingFontsStyle: e.target.value as MovingFontsStyle,
                      movingFonts: true,
                    })
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-2 text-zinc-100"
                >
                  <option value="wave">Flowing Wave</option>
                  <option value="pulse">Rhythmic Pulse</option>
                  <option value="float">Gentle Drift</option>
                  <option value="shimmer">Light Shimmer</option>
                </select>
              </label>

              <StudioSlider
                label="Moving Fonts Speed"
                value={revealConfig.movingFontsSpeed}
                min={0.3}
                max={2.5}
                step={0.1}
                unit="×"
                onChange={(v) => updateRevealConfig({ movingFontsSpeed: v })}
              />
            </div>

            {/* Interactive Cursor */}
            <div className="space-y-3 border-t border-white/[0.07] pt-3.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
                  <MousePointerClick className="h-3.5 w-3.5 text-cyan-400" />
                  Interactive Cursor FX
                </span>
                <input
                  type="checkbox"
                  aria-label="Enable interactive cursor effects"
                  checked={cursorConfig.enabled}
                  onChange={(e) => updateCursorConfig({ enabled: e.target.checked })}
                  className="accent-cyan-400"
                />
              </div>

              <label className="block">
                <span className="text-zinc-400 block mb-1">Interaction Mode</span>
                <select
                  value={cursorConfig.mode}
                  onChange={(e) =>
                    updateCursorConfig({
                      mode: e.target.value as CursorEffectMode,
                      enabled: e.target.value !== "none",
                    })
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-2 text-zinc-100"
                >
                  <option value="repulsion">Smooth Repulsion</option>
                  <option value="attraction">Attraction</option>
                  <option value="ripple">Ripple Wave</option>
                  <option value="wave">Flow Wave</option>
                  <option value="glow">Cursor Glow</option>
                  <option value="magnification">Magnification Lens</option>
                  <option value="scattering">Scattering</option>
                  <option value="explosion">Click Explosion</option>
                  <option value="none">Disabled</option>
                </select>
              </label>

              <StudioSlider
                label="Radius"
                value={cursorConfig.radius}
                min={40}
                max={320}
                step={5}
                unit="px"
                onChange={(v) => updateCursorConfig({ radius: v })}
              />
              <StudioSlider
                label="Strength"
                value={cursorConfig.intensity}
                min={0.2}
                max={2.0}
                step={0.1}
                onChange={(v) => updateCursorConfig({ intensity: v })}
              />
              <StudioSlider
                label="Spring Speed"
                value={cursorConfig.speed}
                min={0.3}
                max={3.0}
                step={0.1}
                unit="×"
                onChange={(v) => updateCursorConfig({ speed: v })}
              />
              <StudioSlider
                label="Recovery Time"
                value={cursorConfig.recoveryTimeMs}
                min={150}
                max={2500}
                step={50}
                unit="ms"
                onChange={(v) => updateCursorConfig({ recoveryTimeMs: v })}
              />
            </div>

            {/* Cinematic Reveal */}
            <div className="space-y-3 border-t border-white/[0.07] pt-3.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                  Cinematic Reveal
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (revealConfig.mode === "none") {
                      updateRevealConfig({ mode: "particle-assembly" });
                    }
                    triggerRevealPlayback();
                  }}
                  className="rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-white"
                >
                  Play Reveal
                </button>
              </div>

              <label className="block">
                <span className="text-zinc-400 block mb-1">Reveal Style</span>
                <select
                  value={revealConfig.mode}
                  onChange={(e) =>
                    updateRevealConfig({ mode: e.target.value as RevealMode })
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-2 text-zinc-100"
                >
                  <option value="none">Instant (No Animation)</option>
                  <option value="particle-assembly">Particle Assembly</option>
                  <option value="random-assembly">Random Assembly</option>
                  <option value="matrix-rain">Matrix Rain</option>
                  <option value="digital-decoding">Digital Decoding</option>
                  <option value="horizontal-scan">Horizontal Scan</option>
                  <option value="vertical-scan">Vertical Scan</option>
                  <option value="center-expansion">Center Expansion</option>
                  <option value="spiral-formation">Spiral Formation</option>
                  <option value="wave-formation">Wave Formation</option>
                  <option value="glitch-reveal">Glitch Reveal</option>
                  <option value="fade-in">Fade-In</option>
                  <option value="explosion-reassembly">Explosion & Reassembly</option>
                </select>
              </label>

              <StudioSlider
                label="Duration"
                value={revealConfig.durationMs}
                min={600}
                max={6000}
                step={100}
                unit="ms"
                onChange={(v) => updateRevealConfig({ durationMs: v })}
              />
              <StudioSlider
                label="Character Speed"
                value={revealConfig.characterSpeed}
                min={0.4}
                max={2.5}
                step={0.1}
                unit="×"
                onChange={(v) => updateRevealConfig({ characterSpeed: v })}
              />
              <StudioSlider
                label="Particle Density"
                value={revealConfig.particleDensity}
                min={0.2}
                max={1.0}
                step={0.05}
                onChange={(v) => updateRevealConfig({ particleDensity: v })}
              />

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-zinc-400 block mb-1">Direction</span>
                  <select
                    value={revealConfig.direction}
                    onChange={(e) =>
                      updateRevealConfig({ direction: e.target.value as RevealDirection })
                    }
                    className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2 py-1.5 text-zinc-100"
                  >
                    <option value="forward">Forward</option>
                    <option value="reverse">Reverse</option>
                    <option value="center-out">Center Out</option>
                    <option value="edges-in">Edges In</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-zinc-400 block mb-1">Easing</span>
                  <select
                    value={revealConfig.easing}
                    onChange={(e) =>
                      updateRevealConfig({ easing: e.target.value as RevealEasing })
                    }
                    className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2 py-1.5 text-zinc-100"
                  >
                    <option value="easeOutCubic">Ease Out</option>
                    <option value="easeInOutQuad">Ease In-Out</option>
                    <option value="easeOutExpo">Expo</option>
                    <option value="spring">Spring</option>
                    <option value="linear">Linear</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-zinc-400 block mb-1">Canvas Backdrop FX</span>
                <select
                  value={revealConfig.backgroundEffect}
                  onChange={(e) =>
                    updateRevealConfig({
                      backgroundEffect: e.target.value as RevealConfig["backgroundEffect"],
                    })
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090a0d] px-2.5 py-1.5 text-zinc-100"
                >
                  <option value="none">Clean Matte</option>
                  <option value="scanlines">CRT Scanlines</option>
                  <option value="grid">Subtle Grid</option>
                  <option value="phosphor">Phosphor Bloom</option>
                </select>
              </label>
            </div>

            {/* Simplified Portrait Enhancement */}
            <div className="space-y-2.5 border-t border-white/[0.07] pt-3.5">
              <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
                <ScanFace className="h-3.5 w-3.5 text-cyan-400" />
                Portrait Detail Boost
              </span>

              <label className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#090a0d] px-3 py-2">
                <span className="text-zinc-300">Enhance Eyes, Nose & Lips</span>
                <input
                  type="checkbox"
                  checked={settings.portraitEnhancement}
                  onChange={(e) =>
                    updateSettings(
                      { portraitEnhancement: e.target.checked },
                      { immediate: true },
                    )
                  }
                  className="accent-cyan-400"
                />
              </label>

              {settings.portraitEnhancement && (
                <StudioSlider
                  label="Portrait Detail Strength"
                  value={settings.portraitStrength}
                  min={0}
                  max={100}
                  onChange={(v) => updateSettings({ portraitStrength: v })}
                />
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
