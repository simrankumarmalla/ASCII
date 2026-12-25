"use client";

import React, { useState } from "react";
import {
  Cpu,
  Eye,
  MousePointerClick,
  Palette,
  ScanFace,
  Sliders,
  Sparkles,
  Type,
} from "lucide-react";
import { useStudio } from "@/context/StudioProvider";
import {
  CHARACTER_RAMPS,
  COLOR_PALETTES,
  COLUMN_PRESETS,
  FONT_FAMILY_MAP,
} from "@/core/presets";
import type {
  CharacterRampId,
  ColorMode,
  ColorPaletteId,
  ConversionAlgorithm,
  CursorEffectMode,
  FontFamilyId,
  RevealConfig,
  RevealDirection,
  RevealEasing,
  RevealMode,
} from "@/types/ascii";

type TabId = "engine" | "adjust" | "style" | "fx";

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  title?: string;
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  title,
}: SliderRowProps) {
  return (
    <label className="block space-y-1" title={title}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono-studio text-cyan-300">
          {Number.isInteger(step) ? value : value.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider w-full"
      />
    </label>
  );
}

export function EditorControlsSidebar() {
  const {
    settings,
    updateSettings,
    grid,
    landmarks,
    isDetectingLandmarks,
    runFacialDetection,
    showLandmarksOverlay,
    setShowLandmarksOverlay,
    appSettings,
    updateAppSettings,
    revealConfig,
    updateRevealConfig,
    triggerRevealPlayback,
    cursorConfig,
    updateCursorConfig,
  } = useStudio();

  const [tab, setTab] = useState<TabId>("engine");

  const tabs: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "engine", label: "Engine", icon: Cpu },
    { id: "adjust", label: "Tone", icon: Sliders },
    { id: "style", label: "Glyphs", icon: Type },
    { id: "fx", label: "FX", icon: Sparkles },
  ];

  return (
    <aside
      aria-label="ASCII conversion controls"
      className="flex flex-col rounded-2xl border border-slate-800/90 bg-[#0b0e14] overflow-hidden"
    >
      {/* Tab Navigation */}
      <div className="grid grid-cols-4 border-b border-slate-800 bg-[#080a0f]">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium border-b-2 transition ${
                active
                  ? "border-cyan-400 text-cyan-300 bg-cyan-500/8"
                  : "border-transparent text-slate-400 hover:text-zinc-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-4 space-y-5 overflow-y-auto max-h-[calc(100vh-210px)] text-xs">
        {tab === "engine" && (
          <>
            {/* Algorithm */}
            <div className="space-y-2">
              <label className="block">
                <span className="text-slate-200 font-medium block mb-1.5">
                  Conversion Algorithm
                </span>
                <select
                  value={settings.algorithm}
                  onChange={(e) =>
                    updateSettings(
                      { algorithm: e.target.value as ConversionAlgorithm },
                      { immediate: true },
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-2 text-xs text-zinc-100"
                >
                  <option value="standard">A. Standard Luminance Mapping</option>
                  <option value="adaptive">B. Adaptive Contrast Mapping</option>
                  <option value="edge-aware">C. Edge-Aware Contour Mapping</option>
                  <option value="dithering">D. Floyd–Steinberg Dithering</option>
                  <option value="portrait">E. Portrait Enhancement</option>
                  <option value="glyph">F. Glyph-Based Shape Mapping</option>
                  <option value="color">G. Full Color ASCII</option>
                  <option value="high-detail">H. High-Detail Micro Mapping</option>
                </select>
              </label>
            </div>

            {/* Resolution */}
            <div className="space-y-3 border-t border-slate-800/80 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-200 font-medium">Grid Resolution</span>
                {grid && (
                  <span className="text-[11px] font-mono-studio text-slate-400">
                    {grid.columns}×{grid.rows}
                  </span>
                )}
              </div>

              <SliderRow
                label="Character Columns"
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
                    className={`rounded px-2 py-0.5 text-[10px] font-mono-studio border transition ${
                      settings.columns === presetCols
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-300"
                        : "border-slate-800 bg-black/50 text-slate-400 hover:text-zinc-200"
                    }`}
                  >
                    {presetCols}
                  </button>
                ))}
              </div>

              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2">
                <span className="text-slate-300">Auto Aspect Ratio</span>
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
                <SliderRow
                  label="Character Rows"
                  value={settings.rows}
                  min={10}
                  max={320}
                  step={1}
                  onChange={(v) => updateSettings({ rows: v })}
                />
              )}

              <SliderRow
                label="Character Aspect Ratio"
                value={settings.aspectRatioCorrection}
                min={0.4}
                max={0.85}
                step={0.01}
                onChange={(v) => updateSettings({ aspectRatioCorrection: v })}
                title="Compensates for tall rectangular monospace character cells"
              />

              <div className="grid grid-cols-2 gap-2">
                <SliderRow
                  label="Cell Width (0=auto)"
                  value={settings.cellWidthOverride}
                  min={0}
                  max={28}
                  step={0.5}
                  unit="px"
                  onChange={(v) => updateSettings({ cellWidthOverride: v })}
                />
                <SliderRow
                  label="Cell Height (0=auto)"
                  value={settings.cellHeightOverride}
                  min={0}
                  max={36}
                  step={0.5}
                  unit="px"
                  onChange={(v) => updateSettings({ cellHeightOverride: v })}
                />
              </div>
            </div>

            {/* Facial Landmarks & Portrait Fidelity */}
            <div className="space-y-2.5 border-t border-slate-800/80 pt-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-200 font-medium">
                  <ScanFace className="h-3.5 w-3.5 text-cyan-400" />
                  Portrait & Facial Landmarks
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    landmarks.source === "mediapipe"
                      ? "bg-cyan-500/20 text-cyan-300"
                      : landmarks.source === "estimated"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {landmarks.source === "mediapipe"
                    ? "Detected (478pt)"
                    : landmarks.source === "estimated"
                      ? "Estimated"
                      : "Standard"}
                </span>
              </div>

              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2">
                <span className="text-slate-300">Portrait Local Contrast Boost</span>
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
                <SliderRow
                  label="Portrait Detail Strength"
                  value={settings.portraitStrength}
                  min={0}
                  max={100}
                  onChange={(v) => updateSettings({ portraitStrength: v })}
                />
              )}

              <label className="flex items-start gap-2 rounded-lg border border-slate-800 bg-black/40 p-2.5">
                <input
                  type="checkbox"
                  checked={appSettings.enableFacialLandmarks}
                  onChange={(e) =>
                    updateAppSettings({ enableFacialLandmarks: e.target.checked })
                  }
                  className="accent-cyan-400 mt-0.5"
                />
                <span className="text-[11px] text-slate-300 leading-relaxed">
                  Enable MediaPipe Face Landmarker (downloads ~3.8MB model from Google Storage once; photos remain 100% local).
                </span>
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isDetectingLandmarks}
                  onClick={() => void runFacialDetection({ allowEstimateFallback: true })}
                  className="flex-1 rounded-lg border border-cyan-500/35 bg-cyan-500/12 px-2.5 py-1.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                >
                  {isDetectingLandmarks ? "Scanning..." : "Detect Features"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowLandmarksOverlay(!showLandmarksOverlay)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                    showLandmarksOverlay
                      ? "border-cyan-400 bg-cyan-500/15 text-cyan-300"
                      : "border-slate-700 text-slate-300"
                  }`}
                >
                  <Eye className="h-3 w-3" /> Overlay
                </button>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">{landmarks.message}</p>
            </div>
          </>
        )}

        {tab === "adjust" && (
          <div className="space-y-3.5">
            <SliderRow
              label="Brightness"
              value={settings.brightness}
              min={-100}
              max={100}
              onChange={(v) => updateSettings({ brightness: v })}
            />
            <SliderRow
              label="Contrast"
              value={settings.contrast}
              min={-95}
              max={100}
              onChange={(v) => updateSettings({ contrast: v })}
            />
            <SliderRow
              label="Gamma"
              value={settings.gamma}
              min={0.25}
              max={2.8}
              step={0.05}
              onChange={(v) => updateSettings({ gamma: v })}
            />
            <SliderRow
              label="Exposure"
              value={settings.exposure}
              min={-2.0}
              max={2.0}
              step={0.05}
              unit=" EV"
              onChange={(v) => updateSettings({ exposure: v })}
            />
            <SliderRow
              label="Sharpness"
              value={settings.sharpness}
              min={0}
              max={100}
              onChange={(v) => updateSettings({ sharpness: v })}
            />
            <SliderRow
              label="Saturation"
              value={settings.saturation}
              min={-100}
              max={100}
              onChange={(v) => updateSettings({ saturation: v })}
            />
            <SliderRow
              label="Noise Reduction"
              value={settings.noiseReduction}
              min={0}
              max={100}
              onChange={(v) => updateSettings({ noiseReduction: v })}
            />
            <SliderRow
              label="Edge Sensitivity"
              value={settings.edgeSensitivity}
              min={0}
              max={100}
              onChange={(v) => updateSettings({ edgeSensitivity: v })}
            />
            <SliderRow
              label="Dithering Strength"
              value={settings.ditheringStrength}
              min={0}
              max={100}
              onChange={(v) => updateSettings({ ditheringStrength: v })}
            />
          </div>
        )}

        {tab === "style" && (
          <>
            <div className="space-y-3">
              <label className="block">
                <span className="text-slate-200 font-medium block mb-1">Character Ramp</span>
                <select
                  value={settings.rampId}
                  onChange={(e) =>
                    updateSettings(
                      { rampId: e.target.value as CharacterRampId },
                      { immediate: true },
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-2 text-zinc-100"
                >
                  <option value="default">Default ( .:-=+*#%@)</option>
                  <option value="basic">Basic Density</option>
                  <option value="detailed">Detailed 70-Glyph Ramp</option>
                  <option value="extended">Extended Block Glyphs</option>
                  <option value="blocks">Vertical Shade Blocks</option>
                  <option value="binary">Binary (0 / 1)</option>
                  <option value="numeric">Numeric (0–9)</option>
                  <option value="alphabetic">Alphabetic (a–Z)</option>
                  <option value="custom">Custom User Character Set</option>
                </select>
              </label>

              {settings.rampId === "custom" ? (
                <label className="block">
                  <span className="text-slate-300 block mb-1">Custom Character Set</span>
                  <input
                    type="text"
                    value={settings.customCharset}
                    onChange={(e) => updateSettings({ customCharset: e.target.value })}
                    placeholder="Light to dark chars, e.g.  .:-=+*#%@"
                    className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-1.5 font-mono-studio text-zinc-100"
                  />
                </label>
              ) : (
                <p className="rounded border border-slate-800 bg-black/50 px-2.5 py-1.5 font-mono-studio text-[10px] text-slate-400 break-all">
                  {CHARACTER_RAMPS[settings.rampId]}
                </p>
              )}

              <label className="block">
                <span className="text-slate-200 font-medium block mb-1">Font Family</span>
                <select
                  value={settings.fontFamily}
                  onChange={(e) =>
                    updateSettings(
                      { fontFamily: e.target.value as FontFamilyId },
                      { immediate: true },
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-2 text-zinc-100"
                >
                  {Object.entries(FONT_FAMILY_MAP).map(([id, spec]) => (
                    <option key={id} value={id}>
                      {spec.label}
                    </option>
                  ))}
                </select>
              </label>

              <SliderRow
                label="Font Size"
                value={settings.fontSize}
                min={6}
                max={32}
                step={0.5}
                unit="px"
                onChange={(v) => updateSettings({ fontSize: v })}
              />
              <SliderRow
                label="Character Density Bias"
                value={settings.characterDensity}
                min={-50}
                max={50}
                onChange={(v) => updateSettings({ characterDensity: v })}
              />
              <SliderRow
                label="Letter Spacing"
                value={settings.letterSpacing}
                min={-2}
                max={8}
                step={0.5}
                unit="px"
                onChange={(v) => updateSettings({ letterSpacing: v })}
              />
              <SliderRow
                label="Line Spacing"
                value={settings.lineSpacing}
                min={0.75}
                max={1.85}
                step={0.05}
                unit="×"
                onChange={(v) => updateSettings({ lineSpacing: v })}
              />
              <SliderRow
                label="Character Opacity"
                value={settings.characterOpacity}
                min={0.1}
                max={1.0}
                step={0.05}
                onChange={(v) => updateSettings({ characterOpacity: v })}
              />
            </div>

            <div className="space-y-3 border-t border-slate-800/80 pt-3">
              <div className="flex items-center gap-1.5 text-slate-200 font-medium">
                <Palette className="h-3.5 w-3.5 text-cyan-400" />
                <span>Color & Polarity</span>
              </div>

              <label className="block">
                <span className="text-slate-300 block mb-1">Color Mode</span>
                <select
                  value={settings.colorMode}
                  onChange={(e) =>
                    updateSettings(
                      { colorMode: e.target.value as ColorMode },
                      { immediate: true },
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-2 text-zinc-100"
                >
                  <option value="monochrome">Monochrome (Foreground Color)</option>
                  <option value="original">Original Photo Colors</option>
                  <option value="palette">Custom Gradient Palette</option>
                  <option value="grayscale">Per-Cell Luminance Grayscale</option>
                </select>
              </label>

              {settings.colorMode === "palette" && (
                <div className="space-y-2">
                  <label className="block">
                    <span className="text-slate-300 block mb-1">Color Palette</span>
                    <select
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
                      className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-1.5 text-zinc-100"
                    >
                      {Object.entries(COLOR_PALETTES).map(([id, pal]) => (
                        <option key={id} value={id}>
                          {pal.label}
                        </option>
                      ))}
                      <option value="custom">Custom Palette Stops</option>
                    </select>
                  </label>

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
                          className="h-7 w-8 cursor-pointer rounded bg-transparent border border-slate-700"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-2.5 py-1.5">
                  <span className="text-slate-300">Foreground</span>
                  <input
                    type="color"
                    aria-label="Foreground color"
                    value={settings.foregroundColor}
                    onChange={(e) => updateSettings({ foregroundColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer bg-transparent border-0"
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-2.5 py-1.5">
                  <span className="text-slate-300">Background</span>
                  <input
                    type="color"
                    aria-label="Background color"
                    value={settings.backgroundColor}
                    onChange={(e) => updateSettings({ backgroundColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer bg-transparent border-0"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2">
                <span className="text-slate-300">Invert Luminance / Density</span>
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

              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2">
                <span className="text-slate-300">Transparent Canvas Background</span>
                <input
                  type="checkbox"
                  checked={settings.transparentBackground}
                  onChange={(e) =>
                    updateSettings({ transparentBackground: e.target.checked })
                  }
                  className="accent-cyan-400"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2">
                <span className="text-slate-300">Preserve Image Alpha Mask</span>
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
          </>
        )}

        {tab === "fx" && (
          <>
            {/* Cinematic Reveal Engine */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-200 font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  Cinematic Reveal Engine
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (revealConfig.mode === "none") {
                      updateRevealConfig({ mode: "particle-assembly" });
                    }
                    triggerRevealPlayback();
                  }}
                  className="rounded-md bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
                >
                  Play Reveal
                </button>
              </div>

              <label className="block">
                <span className="text-slate-300 block mb-1">Reveal Mode</span>
                <select
                  value={revealConfig.mode}
                  onChange={(e) =>
                    updateRevealConfig({ mode: e.target.value as RevealMode })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-2 text-zinc-100"
                >
                  <option value="none">Disabled (Instant Render)</option>
                  <option value="particle-assembly">1. Particle Assembly</option>
                  <option value="random-assembly">2. Random Character Assembly</option>
                  <option value="matrix-rain">3. Matrix Rain</option>
                  <option value="digital-decoding">4. Digital Decoding</option>
                  <option value="horizontal-scan">5. Horizontal Scanning</option>
                  <option value="vertical-scan">6. Vertical Scanning</option>
                  <option value="center-expansion">7. Center Expansion</option>
                  <option value="spiral-formation">8. Spiral Formation</option>
                  <option value="wave-formation">9. Wave Formation</option>
                  <option value="glitch-reveal">10. Glitch Reveal</option>
                  <option value="fade-in">11. Fade-In</option>
                  <option value="explosion-reassembly">12. Character Explosion & Reassembly</option>
                </select>
              </label>

              <SliderRow
                label="Reveal Duration"
                value={revealConfig.durationMs}
                min={600}
                max={6000}
                step={100}
                unit="ms"
                onChange={(v) => updateRevealConfig({ durationMs: v })}
              />
              <SliderRow
                label="Character Speed"
                value={revealConfig.characterSpeed}
                min={0.4}
                max={2.5}
                step={0.1}
                unit="×"
                onChange={(v) => updateRevealConfig({ characterSpeed: v })}
              />
              <SliderRow
                label="Particle Density"
                value={revealConfig.particleDensity}
                min={0.2}
                max={1.0}
                step={0.05}
                onChange={(v) => updateRevealConfig({ particleDensity: v })}
              />
              <SliderRow
                label="Effect Intensity"
                value={revealConfig.intensity}
                min={0.2}
                max={2.0}
                step={0.1}
                onChange={(v) => updateRevealConfig({ intensity: v })}
              />
              <SliderRow
                label="Start Delay"
                value={revealConfig.delayMs}
                min={0}
                max={1500}
                step={50}
                unit="ms"
                onChange={(v) => updateRevealConfig({ delayMs: v })}
              />

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-slate-400 block mb-1">Direction</span>
                  <select
                    value={revealConfig.direction}
                    onChange={(e) =>
                      updateRevealConfig({ direction: e.target.value as RevealDirection })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-black px-2 py-1.5 text-zinc-100"
                  >
                    <option value="forward">Forward</option>
                    <option value="reverse">Reverse</option>
                    <option value="center-out">Center Out</option>
                    <option value="edges-in">Edges In</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-slate-400 block mb-1">Easing</span>
                  <select
                    value={revealConfig.easing}
                    onChange={(e) =>
                      updateRevealConfig({ easing: e.target.value as RevealEasing })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-black px-2 py-1.5 text-zinc-100"
                  >
                    <option value="easeOutCubic">Ease Out Cubic</option>
                    <option value="easeInOutQuad">Ease In-Out</option>
                    <option value="easeOutExpo">Ease Out Expo</option>
                    <option value="spring">Spring</option>
                    <option value="linear">Linear</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-slate-400 block mb-1">Background FX Overlay</span>
                <select
                  value={revealConfig.backgroundEffect}
                  onChange={(e) =>
                    updateRevealConfig({
                      backgroundEffect: e.target.value as RevealConfig["backgroundEffect"],
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-1.5 text-zinc-100"
                >
                  <option value="none">Clean Obsidian</option>
                  <option value="scanlines">CRT Scanlines</option>
                  <option value="grid">Cyber Grid</option>
                  <option value="phosphor">Phosphor Bloom</option>
                </select>
              </label>
            </div>

            {/* Interactive Cursor Physics */}
            <div className="space-y-3 border-t border-slate-800/80 pt-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-200 font-medium">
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
                <span className="text-slate-300 block mb-1">Cursor Interaction Mode</span>
                <select
                  value={cursorConfig.mode}
                  onChange={(e) =>
                    updateCursorConfig({
                      mode: e.target.value as CursorEffectMode,
                      enabled: e.target.value !== "none",
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-2 text-zinc-100"
                >
                  <option value="repulsion">Character Repulsion</option>
                  <option value="attraction">Character Attraction</option>
                  <option value="ripple">Ripple Distortion</option>
                  <option value="scattering">Character Scattering</option>
                  <option value="glow">Cursor Glow</option>
                  <option value="magnification">Magnification Lens</option>
                  <option value="wave">Wave Distortion</option>
                  <option value="explosion">Click Explosion & Reassembly</option>
                  <option value="none">None</option>
                </select>
              </label>

              <SliderRow
                label="Interaction Radius"
                value={cursorConfig.radius}
                min={40}
                max={320}
                step={5}
                unit="px"
                onChange={(v) => updateCursorConfig({ radius: v })}
              />
              <SliderRow
                label="Effect Intensity"
                value={cursorConfig.intensity}
                min={0.2}
                max={2.0}
                step={0.1}
                onChange={(v) => updateCursorConfig({ intensity: v })}
              />
              <SliderRow
                label="Spring Speed"
                value={cursorConfig.speed}
                min={0.3}
                max={3.0}
                step={0.1}
                unit="×"
                onChange={(v) => updateCursorConfig({ speed: v })}
              />
              <SliderRow
                label="Recovery Time"
                value={cursorConfig.recoveryTimeMs}
                min={150}
                max={2500}
                step={50}
                unit="ms"
                onChange={(v) => updateCursorConfig({ recoveryTimeMs: v })}
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
