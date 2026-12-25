"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Film,
  Info,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ScanFace,
  Square,
} from "lucide-react";
import { deformPortraitFrame } from "@/animation/facial-animation";
import { PhotoImportZone } from "@/components/upload/PhotoImportZone";
import { useStudio } from "@/context/StudioProvider";
import { convertPixelsToAscii } from "@/core/ascii-engine";
import { estimatePortraitLandmarks } from "@/core/facial-landmarks";
import { downloadAnimatedAsciiGif } from "@/export/gif-exporter";
import { computeCanvasLogicalSize, renderAsciiToCanvas } from "@/rendering/canvas-renderer";
import { BUILTIN_SAMPLES } from "@/utils/sample-generator";

function downsampleForAnimationBuffer(
  rgba: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  maxEdge = 280,
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  if (scale >= 0.99) return { rgba, width: srcW, height: srcH };

  const w = Math.max(32, Math.round(srcW * scale));
  const h = Math.max(32, Math.round(srcH * scale));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y / h) * srcH));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x / w) * srcW));
      const si = (sy * srcW + sx) * 4;
      const di = (y * w + x) * 4;
      out[di] = rgba[si] ?? 0;
      out[di + 1] = rgba[si + 1] ?? 0;
      out[di + 2] = rgba[si + 2] ?? 0;
      out[di + 3] = rgba[si + 3] ?? 255;
    }
  }
  return { rgba: out, width: w, height: h };
}

export default function AnimationStudioPage() {
  const {
    activeImage,
    transformedPixels,
    settings,
    animationConfig,
    updateAnimationConfig,
    landmarks,
    runFacialDetection,
    isDetectingLandmarks,
    loadSample,
    effectiveReducedMotion,
    projectName,
    setStatusBanner,
  } = useStudio();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const elapsedRef = useRef(0);
  const lastTimeRef = useRef(0);
  const [liveFps, setLiveFps] = useState(0);
  const [exportingGif, setExportingGif] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [useEstimatedFallback, setUseEstimatedFallback] = useState(true);

  // Downsampled working portrait buffer so per-frame mesh warp + ASCII conversion hits 30-60 FPS cleanly
  const workingBuffer = useMemo(() => {
    if (!transformedPixels) return null;
    return downsampleForAnimationBuffer(
      transformedPixels.rgba,
      transformedPixels.width,
      transformedPixels.height,
      260,
    );
  }, [transformedPixels]);

  const effectiveLandmarks = useMemo(() => {
    if (landmarks.source === "mediapipe") return landmarks;
    if (useEstimatedFallback && workingBuffer) {
      return estimatePortraitLandmarks(
        workingBuffer.rgba,
        workingBuffer.width,
        workingBuffer.height,
        "Using estimated portrait anchors (procedural mesh mode). Enable MediaPipe in Engine/Settings for 478-point landmark detection.",
      );
    }
    return landmarks;
  }, [landmarks, useEstimatedFallback, workingBuffer]);

  const renderAtElapsed = useCallback(
    (elapsedSec: number) => {
      if (!workingBuffer || !canvasRef.current) return;
      const animCols = Math.min(130, Math.max(48, settings.columns));
      const framePixels =
        animationConfig.enabled && !effectiveReducedMotion
          ? deformPortraitFrame(
              workingBuffer.rgba,
              workingBuffer.width,
              workingBuffer.height,
              effectiveLandmarks,
              animationConfig,
              elapsedSec,
            )
          : workingBuffer.rgba;

      const grid = convertPixelsToAscii({
        rgba: framePixels,
        width: workingBuffer.width,
        height: workingBuffer.height,
        settings: { ...settings, columns: animCols },
        landmarks: effectiveLandmarks,
      });

      const canvas = canvasRef.current;
      const logical = computeCanvasLogicalSize(grid, { ...settings, columns: animCols }, 1);
      const fitZoom = Math.min(1.8, 680 / Math.max(1, logical.width));

      renderAsciiToCanvas(canvas, grid, { ...settings, columns: animCols }, {
        zoom: fitZoom,
        dpr: 1,
        landmarksOverlay: effectiveLandmarks,
        showLandmarksOverlay: false,
      });
    },
    [workingBuffer, settings, animationConfig, effectiveLandmarks, effectiveReducedMotion],
  );

  // Main requestAnimationFrame loop
  useEffect(() => {
    if (!workingBuffer) return;

    if (!animationConfig.enabled || !animationConfig.playing || effectiveReducedMotion) {
      renderAtElapsed(elapsedRef.current);
      return;
    }

    let rafId = 0;
    let frameCount = 0;
    let fpsWindowStart = performance.now();
    lastTimeRef.current = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.005, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;
      elapsedRef.current += dt;

      renderAtElapsed(elapsedRef.current);

      frameCount++;
      if (now - fpsWindowStart >= 600) {
        setLiveFps(Math.round((frameCount * 1000) / (now - fpsWindowStart)));
        frameCount = 0;
        fpsWindowStart = now;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [workingBuffer, animationConfig.enabled, animationConfig.playing, effectiveReducedMotion, renderAtElapsed]);

  const handleRestart = () => {
    elapsedRef.current = 0;
    updateAnimationConfig({ enabled: true, playing: true });
    renderAtElapsed(0);
  };

  const handleExportAnimatedGif = async () => {
    if (!workingBuffer) return;
    setExportingGif(true);
    setExportProgress(0);
    setExportError(null);
    try {
      const fps = 12;
      const dur = Math.min(4, Math.max(1.5, animationConfig.loopDurationSec * 0.5));
      const totalFrames = Math.round(fps * dur);
      const animCols = Math.min(110, Math.max(48, settings.columns));
      const gifSettings = { ...settings, columns: animCols };

      const frames = [];
      for (let i = 0; i < totalFrames; i++) {
        const t = (i / totalFrames) * animationConfig.loopDurationSec;
        const deformed = deformPortraitFrame(
          workingBuffer.rgba,
          workingBuffer.width,
          workingBuffer.height,
          effectiveLandmarks,
          { ...animationConfig, enabled: true },
          t,
        );
        const grid = convertPixelsToAscii({
          rgba: deformed,
          width: workingBuffer.width,
          height: workingBuffer.height,
          settings: gifSettings,
          landmarks: effectiveLandmarks,
        });
        frames.push({ grid });
      }

      await downloadAnimatedAsciiGif({
        frames,
        settings: gifSettings,
        fps,
        loop: true,
        filename: `${projectName}-animated`,
        maxWidth: 640,
        onProgress: setExportProgress,
      });
      setStatusBanner("Exported animated portrait GIF.");
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Failed to encode animated GIF.");
    } finally {
      setExportingGif(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1520px] px-4 py-5 sm:px-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Film className="h-5 w-5 text-cyan-400" />
            Animated ASCII Portrait Studio
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Procedural facial-landmark mesh deformation rendered live through the ASCII engine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSample(BUILTIN_SAMPLES[0]!)}
            className="rounded-lg border border-slate-700 bg-[#10141d] px-3 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/40"
          >
            Load Studio Portrait Sample
          </button>

          {workingBuffer && (
            <button
              type="button"
              disabled={exportingGif}
              onClick={() => void handleExportAnimatedGif()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-cyan-400 disabled:opacity-50"
            >
              {exportingGif ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {exportingGif ? `Encoding GIF (${exportProgress}%)` : "Export Animated GIF"}
            </button>
          )}
        </div>
      </div>

      {exportError && (
        <div role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
          {exportError}
        </div>
      )}

      {!activeImage ? (
        <div className="mx-auto max-w-2xl py-6">
          <PhotoImportZone />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px] items-start">
          {/* Live Animation Stage */}
          <div className="rounded-2xl border border-slate-800 bg-[#07090d] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0b0e14] px-4 py-2.5">
              <div className="flex items-center gap-2">
                {animationConfig.playing && animationConfig.enabled ? (
                  <button
                    type="button"
                    onClick={() => updateAnimationConfig({ playing: false })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300"
                  >
                    <Pause className="h-3.5 w-3.5" /> Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => updateAnimationConfig({ enabled: true, playing: true })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-emerald-400"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {animationConfig.enabled ? "Resume" : "Play"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Restart
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateAnimationConfig({ enabled: !animationConfig.enabled })
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${
                    !animationConfig.enabled
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                      : "border-slate-700 bg-slate-900 text-slate-300"
                  }`}
                >
                  <Square className="h-3 w-3" />
                  {animationConfig.enabled ? "Disable Animation" : "Disabled"}
                </button>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono-studio text-slate-400">
                <span
                  className={`rounded px-2 py-0.5 ${
                    effectiveLandmarks.source === "mediapipe"
                      ? "bg-cyan-500/15 text-cyan-300"
                      : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {effectiveLandmarks.source === "mediapipe"
                    ? "Detected Landmarks"
                    : "Estimated Procedural Anchors"}
                </span>
                <span>{animationConfig.playing && animationConfig.enabled ? `${liveFps} FPS` : "Paused"}</span>
              </div>
            </div>

            <div className="flex items-center justify-center p-4 min-h-[420px] bg-[#040507] overflow-auto">
              <canvas
                ref={canvasRef}
                data-testid="animation-studio-canvas"
                className="max-w-full h-auto rounded shadow-2xl"
              />
            </div>

            <div className="flex items-start gap-2 border-t border-slate-800 bg-[#0a0c11] px-4 py-2.5 text-[11px] text-slate-400">
              <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-slate-200">Procedural Mesh Mode:</strong> A static photograph
                does not contain unseen 3D head angles or hidden facial frames. Animation Studio
                applies smooth 2D landmark-guided warping to preserve identity without calling external AI servers.
              </p>
            </div>
          </div>

          {/* Animation Controls Sidebar */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b0e14] p-4 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="font-semibold text-zinc-100 flex items-center gap-1.5">
                <ScanFace className="h-4 w-4 text-cyan-400" />
                Landmark & Motion Controls
              </span>
              <button
                type="button"
                disabled={isDetectingLandmarks}
                onClick={() => void runFacialDetection({ allowEstimateFallback: true })}
                className="rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-300 hover:bg-cyan-500/20"
              >
                {isDetectingLandmarks ? "Detecting..." : "Scan Face"}
              </button>
            </div>

            <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2">
              <span className="text-slate-300">Allow Estimated Anchor Fallback</span>
              <input
                type="checkbox"
                checked={useEstimatedFallback}
                onChange={(e) => setUseEstimatedFallback(e.target.checked)}
                className="accent-cyan-400"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300">
                <span>Motion Intensity</span>
                <span className="font-mono-studio text-cyan-300">
                  {animationConfig.intensity.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={animationConfig.intensity}
                onChange={(e) =>
                  updateAnimationConfig({ intensity: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300">
                <span>Animation Speed</span>
                <span className="font-mono-studio text-cyan-300">
                  {animationConfig.speed.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.1}
                value={animationConfig.speed}
                onChange={(e) =>
                  updateAnimationConfig({ speed: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300">
                <span>Loop Cycle Duration</span>
                <span className="font-mono-studio text-cyan-300">
                  {animationConfig.loopDurationSec}s
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={12}
                step={0.5}
                value={animationConfig.loopDurationSec}
                onChange={(e) =>
                  updateAnimationConfig({ loopDurationSec: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <span className="font-medium text-slate-200 block">Animated Regions</span>
              {(
                [
                  { key: "eyeBlinking", label: "Eye Blinking" },
                  { key: "eyebrowMovement", label: "Subtle Eyebrow Motion" },
                  { key: "headMovement", label: "Gentle Head Sway" },
                  { key: "facialExpressions", label: "Subtle Micro-Expression" },
                  { key: "mouthMovement", label: "Optional Mouth Cadence" },
                  { key: "breathing", label: "Chest Breathing Motion" },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-black/35 px-3 py-2"
                >
                  <span className="text-slate-300">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={animationConfig[item.key]}
                    onChange={(e) =>
                      updateAnimationConfig({ [item.key]: e.target.checked })
                    }
                    className="accent-cyan-400"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
