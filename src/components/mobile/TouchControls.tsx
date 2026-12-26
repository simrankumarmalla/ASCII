"use client";

import React from "react";
import {
  Camera,
  Download,
  Maximize2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Waves,
} from "lucide-react";
import type { CharacterMotionConfig, WaveConfig } from "@/types/ascii";

export type MobileSheetSection = "style" | "tone" | "fx" | "waves" | "motion";

interface TouchControlsProps {
  onUploadClick: () => void;
  onCameraClick: () => void;
  onConvertClick: () => void;
  onOpenSheet: (section: MobileSheetSection) => void;
  onOpenFullscreen: () => void;
  onOpenExport: () => void;
  waveConfig: WaveConfig;
  onToggleWave: () => void;
  characterMotionConfig: CharacterMotionConfig;
  onToggleCharacterMotion: () => void;
  isConverting: boolean;
}

export function TouchControls({
  onUploadClick,
  onCameraClick,
  onConvertClick,
  onOpenSheet,
  onOpenFullscreen,
  onOpenExport,
  waveConfig,
  onToggleWave,
  characterMotionConfig,
  onToggleCharacterMotion,
  isConverting,
}: TouchControlsProps) {
  return (
    <div
      aria-label="Mobile quick controls"
      className="lg:hidden rounded-2xl border border-white/[0.08] bg-[#101217] p-2.5 space-y-2"
    >
      {/* Primary finger action grid */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={onUploadClick}
          className="inline-flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-1.5 py-1.5 text-[11px] font-medium text-zinc-100 active:scale-[0.97]"
        >
          <Upload className="h-4 w-4 text-cyan-400" />
          <span>Upload</span>
        </button>

        <button
          type="button"
          onClick={onCameraClick}
          aria-label="Mobile camera import"
          className="inline-flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-1.5 py-1.5 text-[11px] font-medium text-zinc-100 active:scale-[0.97]"
        >
          <Camera className="h-4 w-4 text-cyan-400" />
          <span>Camera</span>
        </button>

        <button
          type="button"
          onClick={onConvertClick}
          className="inline-flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl border border-cyan-500/35 bg-cyan-500/12 px-1.5 py-1.5 text-[11px] font-medium text-cyan-200 active:scale-[0.97]"
        >
          <RefreshCw className={`h-4 w-4 ${isConverting ? "animate-spin" : ""}`} />
          <span>Convert</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl bg-zinc-100 px-1.5 py-1.5 text-[11px] font-semibold text-zinc-950 active:scale-[0.97]"
        >
          <Download className="h-4 w-4" />
          <span>Export</span>
        </button>
      </div>

      {/* Motion, Wave, Fullscreen, and Settings Drawer triggers */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={onToggleWave}
          aria-pressed={waveConfig.enabled}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-medium transition ${
            waveConfig.enabled
              ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
              : "border-white/[0.08] bg-[#090a0d] text-zinc-400"
          }`}
        >
          <Waves className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Wave</span>
        </button>

        <button
          type="button"
          onClick={onToggleCharacterMotion}
          aria-pressed={characterMotionConfig.enabled}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-medium transition ${
            characterMotionConfig.enabled
              ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
              : "border-white/[0.08] bg-[#090a0d] text-zinc-400"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Motion</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenSheet("style")}
          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-white/[0.1] bg-[#090a0d] px-2 py-2 text-[11px] font-medium text-zinc-200"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <span className="truncate">Customize</span>
        </button>

        <button
          type="button"
          onClick={onOpenFullscreen}
          aria-label="Mobile fullscreen preview"
          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-white/[0.1] bg-[#090a0d] px-2 py-2 text-[11px] font-medium text-zinc-200"
        >
          <Maximize2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Full</span>
        </button>
      </div>
    </div>
  );
}
