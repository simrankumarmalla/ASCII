"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MousePointerClick } from "lucide-react";
import { AsciiAnimationController } from "@/animation/animation-controller";
import { useStudio } from "@/context/StudioProvider";
import { convertPixelsToAscii } from "@/core/ascii-engine";
import {
  BUILT_IN_STYLE_PRESETS,
  DEFAULT_ASCII_SETTINGS,
  DEFAULT_CURSOR_CONFIG,
  DEFAULT_REVEAL_CONFIG,
  DEFAULT_WAVE_CONFIG,
} from "@/core/presets";
import { UnifiedPointerController } from "@/interaction/pointer-controller";
import { computeCanvasLogicalSize } from "@/rendering/canvas-renderer";
import { BUILTIN_SAMPLES } from "@/utils/sample-generator";

const FEATURED_STYLE_IDS = [
  "classic-monochrome",
  "original-color",
  "matrix-green",
  "outline-ascii",
  "binary-ascii",
];

export function HomeInteractivePreview() {
  const router = useRouter();
  const { loadSample, applyPreset, performanceManager, effectiveReducedMotion } =
    useStudio();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<AsciiAnimationController | null>(null);
  const pointerCtrlRef = useRef<UnifiedPointerController>(new UnifiedPointerController());

  const [selectedPresetId, setSelectedPresetId] = useState("classic-monochrome");
  const [sourcePixels, setSourcePixels] = useState<{
    rgba: Uint8ClampedArray;
    width: number;
    height: number;
  } | null>(null);

  const featuredPresets = useMemo(
    () =>
      BUILT_IN_STYLE_PRESETS.filter((p) => FEATURED_STYLE_IDS.includes(p.id)),
    [],
  );

  const activePreset = useMemo(
    () =>
      featuredPresets.find((p) => p.id === selectedPresetId) ??
      featuredPresets[0]!,
    [featuredPresets, selectedPresetId],
  );

  const previewSettings = useMemo(
    () => ({
      ...DEFAULT_ASCII_SETTINGS,
      ...activePreset.settings,
      columns: 76,
      fontSize: 9.5,
      autoAspectRatio: true,
    }),
    [activePreset],
  );

  // Decode sample studio-portrait locally once for live interactive hero preview
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.src = BUILTIN_SAMPLES[0]!.url;
    img.onload = () => {
      if (cancelled) return;
      const maxW = 240;
      const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const ctx = off.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h);
      setSourcePixels({
        rgba: new Uint8ClampedArray(data.data),
        width: w,
        height: h,
      });
    };
    return () => {
      cancelled = true;
    };
  }, []);

  const grid = useMemo(() => {
    if (!sourcePixels) return null;
    return convertPixelsToAscii({
      rgba: sourcePixels.rgba,
      width: sourcePixels.width,
      height: sourcePixels.height,
      settings: previewSettings,
    });
  }, [sourcePixels, previewSettings]);

  const logical = useMemo(() => {
    if (!grid) return { width: 420, height: 460 };
    return computeCanvasLogicalSize(grid, previewSettings, 1);
  }, [grid, previewSettings]);

  useEffect(() => {
    const controller = new AsciiAnimationController();
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!canvasRef.current || !grid || !controllerRef.current) return;
    controllerRef.current.updateContext({
      canvas: canvasRef.current,
      grid,
      settings: previewSettings,
      revealConfig: DEFAULT_REVEAL_CONFIG,
      cursorConfig: {
        ...DEFAULT_CURSOR_CONFIG,
        enabled: true,
        mode: "repulsion",
        radius: 105,
        intensity: 0.85,
      },
      waveConfig: DEFAULT_WAVE_CONFIG,
      zoom: 1,
      performanceManager,
      reducedMotion: effectiveReducedMotion,
    });
  }, [grid, previewSettings, performanceManager, effectiveReducedMotion]);

  const handleOpenInEditor = async () => {
    await loadSample(BUILTIN_SAMPLES[0]!);
    applyPreset(activePreset);
    router.push("/editor");
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#101217] overflow-hidden shadow-2xl">
      {/* Preview Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#14171f] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          {featuredPresets.map((preset) => {
            const active = preset.id === activePreset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedPresetId(preset.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-white/[0.12] text-white"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
                }`}
              >
                {preset.name.replace(" ASCII", "").replace(" Monochrome", "")}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleOpenInEditor()}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:text-cyan-300 shrink-0"
        >
          <span>Edit</span>
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      {/* Live Interactive Canvas */}
      <figure className="relative m-0 flex items-center justify-center bg-[#050608] p-4 min-h-[340px] sm:min-h-[420px]">
        {grid ? (
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`Interactive ASCII art preview rendered in ${activePreset.name} style`}
            onPointerDown={(e) => {
              if (!canvasRef.current) return;
              pointerCtrlRef.current.handlePointerDown(e, canvasRef.current, {
                getLogicalSize: () => logical,
                getZoom: () => 1,
              });
            }}
            onPointerMove={(e) => {
              if (!canvasRef.current) return;
              pointerCtrlRef.current.handlePointerMove(
                e,
                canvasRef.current,
                { getLogicalSize: () => logical, getZoom: () => 1 },
                {
                  onWaveTap: (x, y) => controllerRef.current?.triggerWaveAt(x, y, 1.0),
                  onWaveTrail: (x, y) => controllerRef.current?.triggerWaveAt(x, y, 0.55),
                  onPointerHover: (active, x, y) => controllerRef.current?.updatePointer(active, x, y),
                },
                { allowHover: true, allowDragTrail: true },
              );
            }}
            onPointerUp={(e) => {
              if (!canvasRef.current) return;
              pointerCtrlRef.current.handlePointerUp(
                e,
                canvasRef.current,
                { getLogicalSize: () => logical, getZoom: () => 1 },
                {
                  onWaveTap: (x, y) => controllerRef.current?.triggerWaveAt(x, y, 1.0),
                  onWaveTrail: () => undefined,
                  onPointerHover: (active, x, y) => controllerRef.current?.updatePointer(active, x, y),
                  onTapExplosion: (x, y) => controllerRef.current?.triggerExplosion(x, y),
                },
              );
            }}
            onPointerCancel={(e) =>
              pointerCtrlRef.current.handlePointerCancel(e, {
                onWaveTap: () => undefined,
                onWaveTrail: () => undefined,
                onPointerHover: (active, x, y) => controllerRef.current?.updatePointer(active, x, y),
              })
            }
            onPointerLeave={() => controllerRef.current?.updatePointer(false, 0, 0)}
            style={{
              width: `${logical.width}px`,
              height: `${logical.height}px`,
              maxWidth: "100%",
              maxHeight: "400px",
              objectFit: "contain",
            }}
            className="touch-canvas-stage cursor-crosshair rounded"
          >
            Interactive Photo to ASCII sample preview generated locally in HTML5 Canvas.
          </canvas>
        ) : (
          <div className="h-[340px] w-full animate-pulse rounded-lg bg-white/[0.03]" />
        )}

        <figcaption className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/75 px-2.5 py-1 text-[10px] text-zinc-400 backdrop-blur-sm">
          <MousePointerClick className="h-3 w-3 text-cyan-400" />
          <span>Tap, drag, or move cursor to interact</span>
        </figcaption>
      </figure>
    </div>
  );
}
