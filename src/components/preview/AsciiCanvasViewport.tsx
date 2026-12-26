"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Columns2,
  Eye,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Move,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { AsciiAnimationController } from "@/animation/animation-controller";
import { useStudio } from "@/context/StudioProvider";
import { UnifiedPointerController } from "@/interaction/pointer-controller";
import { computeCanvasLogicalSize } from "@/rendering/canvas-renderer";
import type { CursorEffectMode, WorkspaceViewMode } from "@/types/ascii";

interface AsciiCanvasViewportProps {
  onOpenFullscreen?: () => void;
  hideToolbar?: boolean;
  externalZoom?: number;
}

export function AsciiCanvasViewport({
  onOpenFullscreen,
  hideToolbar = false,
  externalZoom,
}: AsciiCanvasViewportProps) {
  const {
    activeImage,
    grid,
    settings,
    revealConfig,
    updateRevealConfig,
    revealTriggerCount,
    triggerRevealPlayback,
    cursorConfig,
    updateCursorConfig,
    waveConfig,
    updateWaveConfig,
    characterMotionConfig,
    updateCharacterMotionConfig,
    landmarks,
    showLandmarksOverlay,
    performanceManager,
    effectiveReducedMotion,
    isConverting,
  } = useStudio();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<AsciiAnimationController | null>(null);
  const pointerControllerRef = useRef<UnifiedPointerController>(new UnifiedPointerController());

  const [viewMode, setViewMode] = useState<WorkspaceViewMode>("ascii");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [sliderPos, setSliderPos] = useState(50);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const sliderDraggingRef = useRef(false);

  const activeZoom = externalZoom ?? zoom;

  const logicalSize = useMemo(() => {
    if (!grid) return { width: 640, height: 420 };
    return computeCanvasLogicalSize(grid, settings, activeZoom);
  }, [grid, settings, activeZoom]);

  // Initialize animation controller
  useEffect(() => {
    const controller = new AsciiAnimationController();
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const fitToScreen = useCallback(() => {
    const container = containerRef.current;
    if (!container || !grid) return;
    const base = computeCanvasLogicalSize(grid, settings, 1);
    const pad = 28;
    const availW = Math.max(120, container.clientWidth - pad);
    const availH = Math.max(120, container.clientHeight - pad);
    const fitZoom = Math.min(2.5, Math.max(0.25, Math.min(availW / base.width, availH / base.height)));
    setZoom(Number(fitZoom.toFixed(2)));
    setPan({ x: 0, y: 0 });
  }, [grid, settings]);

  // Auto-fit when a new image finishes converting for the first time
  const lastImageIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (activeImage && grid && activeImage.meta.id !== lastImageIdRef.current) {
      lastImageIdRef.current = activeImage.meta.id;
      fitToScreen();
    }
  }, [activeImage, grid, fitToScreen]);

  // Update canvas whenever grid/settings/zoom/cursor/landmarks change
  useEffect(() => {
    const canvas = canvasRef.current;
    const controller = controllerRef.current;
    if (!canvas || !controller || !grid) return;

    controller.updateContext({
      canvas,
      grid,
      settings,
      revealConfig,
      cursorConfig,
      waveConfig,
      characterMotionConfig,
      zoom: activeZoom,
      landmarks,
      showLandmarksOverlay,
      performanceManager,
      reducedMotion: effectiveReducedMotion,
    });
  }, [
    grid,
    settings,
    revealConfig,
    cursorConfig,
    waveConfig,
    characterMotionConfig,
    activeZoom,
    landmarks,
    showLandmarksOverlay,
    performanceManager,
    effectiveReducedMotion,
    viewMode,
  ]);

  // Trigger reveal playback explicitly when revealTriggerCount bumps or reveal mode changes
  useEffect(() => {
    const canvas = canvasRef.current;
    const controller = controllerRef.current;
    if (!canvas || !controller || !grid) return;
    if (revealTriggerCount === 0 && revealConfig.mode === "none") return;

    controller.startReveal({
      canvas,
      grid,
      settings,
      revealConfig,
      cursorConfig,
      waveConfig,
      characterMotionConfig,
      zoom: activeZoom,
      landmarks,
      showLandmarksOverlay,
      performanceManager,
      reducedMotion: effectiveReducedMotion,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealTriggerCount, revealConfig.mode]);

  const coordMapper = useMemo(
    () => ({
      getLogicalSize: () => logicalSize,
      getZoom: () => activeZoom,
    }),
    [logicalSize, activeZoom],
  );

  const pointerCallbacks = useMemo(
    () => ({
      onWaveTap: (x: number, y: number) => {
        if (waveConfig.enabled && !effectiveReducedMotion) {
          controllerRef.current?.triggerWaveAt(x, y, 1.0);
        }
      },
      onWaveTrail: (x: number, y: number) => {
        if (waveConfig.enabled && waveConfig.trailOnDrag && !effectiveReducedMotion) {
          controllerRef.current?.triggerWaveAt(x, y, 0.55);
        }
      },
      onPointerHover: (active: boolean, x: number, y: number) => {
        if (cursorConfig.enabled && !effectiveReducedMotion) {
          controllerRef.current?.updatePointer(active, x, y);
        }
      },
      onTapExplosion: (x: number, y: number) => {
        if (
          cursorConfig.enabled &&
          !effectiveReducedMotion &&
          (cursorConfig.mode === "explosion" ||
            cursorConfig.mode === "ripple" ||
            cursorConfig.mode === "scattering")
        ) {
          controllerRef.current?.triggerExplosion(x, y);
        }
      },
    }),
    [
      waveConfig.enabled,
      waveConfig.trailOnDrag,
      cursorConfig.enabled,
      cursorConfig.mode,
      effectiveReducedMotion,
    ],
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (waveConfig.enabled || cursorConfig.enabled) {
      e.stopPropagation();
    }
    pointerControllerRef.current.handlePointerDown(e, canvas, coordMapper);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanning) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    pointerControllerRef.current.handlePointerMove(e, canvas, coordMapper, pointerCallbacks, {
      allowHover: cursorConfig.enabled,
      allowDragTrail: waveConfig.enabled && waveConfig.trailOnDrag,
    });
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    pointerControllerRef.current.handlePointerUp(e, canvas, coordMapper, pointerCallbacks);
  };

  const handleCanvasPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerControllerRef.current.handlePointerCancel(e, pointerCallbacks);
  };

  const handleCanvasPointerLeave = () => {
    pointerControllerRef.current.handlePointerLeave(pointerCallbacks);
  };

  const canvasPointerProps = {
    role: "img" as const,
    "aria-label": grid
      ? `Interactive ASCII artwork rendered from ${activeImage?.meta.name ?? "photograph"} (${grid.columns} by ${grid.rows} characters)`
      : "Interactive ASCII artwork canvas",
    onPointerDown: handleCanvasPointerDown,
    onPointerMove: handleCanvasPointerMove,
    onPointerUp: handleCanvasPointerUp,
    onPointerCancel: handleCanvasPointerCancel,
    onPointerLeave: handleCanvasPointerLeave,
  };

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sliderDraggingRef.current) return;
    // Pan with Alt+drag, middle click, or when both interactive wave and cursor effects are off
    if ((!cursorConfig.enabled && !waveConfig.enabled) || e.button === 1 || e.altKey) {
      setIsPanning(true);
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    }
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sliderDraggingRef.current && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      setSliderPos(Math.min(98, Math.max(2, pct)));
      return;
    }
    if (isPanning) {
      setPan({
        x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
      });
    }
  };

  const handleContainerPointerUp = () => {
    setIsPanning(false);
    sliderDraggingRef.current = false;
  };

  if (!activeImage) {
    return (
      <div className="flex h-full min-h-[400px] items-center justify-center rounded-2xl border border-slate-800 bg-[#080a0f] p-8 text-center">
        <p className="text-sm text-slate-400">
          Upload a photograph or select a sample to inspect the live ASCII artwork canvas.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full rounded-2xl border border-white/[0.08] bg-[#06070a] overflow-hidden">
      {/* Workspace Toolbar */}
      {!hideToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#101217] px-3 py-2">
          {/* View mode pills */}
          <div className="flex items-center gap-1 rounded-lg bg-[#090a0d] p-0.5 border border-white/[0.08]">
            {(
              [
                { id: "ascii", label: "ASCII", icon: Sparkles },
                { id: "original", label: "Original", icon: Eye },
                { id: "split", label: "Split", icon: Columns2 },
                { id: "slider", label: "Slider", icon: SlidersHorizontal },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const active = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "bg-white/[0.12] text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>

          {/* Zoom & Action Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {revealConfig.mode !== "none" && (
              <button
                type="button"
                onClick={triggerRevealPlayback}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
              >
                <Sparkles className="h-3 w-3" />
                Replay Reveal
              </button>
            )}

            <div className="flex items-center rounded-lg border border-slate-800 bg-black/50 overflow-hidden">
              <button
                type="button"
                onClick={() => updateCursorConfig({ enabled: !cursorConfig.enabled })}
                title="Toggle interactive ASCII cursor effect"
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium transition ${
                  cursorConfig.enabled
                    ? "bg-cyan-500/20 text-cyan-300"
                    : "text-slate-400 hover:text-zinc-200"
                }`}
              >
                <MousePointerClick className="h-3 w-3" />
                <span className="hidden sm:inline">Cursor</span>
              </button>
              <select
                aria-label="Quick cursor effect mode"
                value={cursorConfig.enabled ? cursorConfig.mode : "none"}
                onChange={(e) => {
                  const val = e.target.value as CursorEffectMode;
                  updateCursorConfig({
                    mode: val,
                    enabled: val !== "none",
                  });
                }}
                className="border-l border-slate-800 bg-transparent px-1.5 py-1 text-[11px] text-slate-200 focus:outline-none"
              >
                <option value="repulsion" className="bg-[#0b0e14]">Repulsion</option>
                <option value="attraction" className="bg-[#0b0e14]">Attraction</option>
                <option value="ripple" className="bg-[#0b0e14]">Ripple</option>
                <option value="wave" className="bg-[#0b0e14]">Wave</option>
                <option value="glow" className="bg-[#0b0e14]">Glow</option>
                <option value="magnification" className="bg-[#0b0e14]">Magnify</option>
                <option value="scattering" className="bg-[#0b0e14]">Scatter</option>
                <option value="explosion" className="bg-[#0b0e14]">Explosion</option>
                <option value="none" className="bg-[#0b0e14]">Off</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => updateWaveConfig({ enabled: !waveConfig.enabled })}
              title="Toggle tap & touch ripple waves"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                waveConfig.enabled
                  ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-300"
                  : "border-white/[0.08] bg-[#090a0d] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span>Tap Wave</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updateCharacterMotionConfig({
                  enabled: !characterMotionConfig.enabled,
                  playing: !characterMotionConfig.enabled ? true : characterMotionConfig.playing,
                })
              }
              title="Cycle actual ASCII characters across portrait"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                characterMotionConfig.enabled
                  ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-300"
                  : "border-white/[0.08] bg-[#090a0d] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span>Char Motion</span>
            </button>

            <button
              type="button"
              onClick={() => updateRevealConfig({ movingFonts: !revealConfig.movingFonts })}
              title="Toggle kinetic moving fonts"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                revealConfig.movingFonts
                  ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-300"
                  : "border-white/[0.08] bg-[#090a0d] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>Moving Fonts</span>
            </button>

            {(cursorConfig.enabled || waveConfig.enabled) && (
              <button
                type="button"
                onClick={() => controllerRef.current?.triggerReassembly()}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
              >
                <RotateCcw className="h-3 w-3" />
                Reassemble
              </button>
            )}

            <div className="flex items-center rounded-lg border border-slate-800 bg-black/50">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.15).toFixed(2))))}
                className="p-1.5 text-slate-300 hover:text-white"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 text-[11px] font-mono-studio text-slate-300 min-w-[46px] text-center">
                {Math.round(activeZoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(4, Number((z + 0.15).toFixed(2))))}
                className="p-1.5 text-slate-300 hover:text-white"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={fitToScreen}
              title="Fit to screen"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-black/50 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
            >
              <Minimize2 className="h-3 w-3" />
              <span className="hidden sm:inline">Fit</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title="Reset zoom and pan"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-black/50 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
            >
              <Move className="h-3 w-3" />
              <span className="hidden sm:inline">1:1</span>
            </button>

            {onOpenFullscreen && (
              <button
                type="button"
                onClick={onOpenFullscreen}
                aria-label="Open fullscreen preview"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-zinc-100 hover:border-cyan-500/50 hover:text-cyan-300"
              >
                <Maximize2 className="h-3 w-3" />
                <span className="hidden sm:inline">Fullscreen</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Viewport Canvas Stage */}
      <div
        ref={containerRef}
        onPointerDown={handleContainerPointerDown}
        onPointerMove={handleContainerPointerMove}
        onPointerUp={handleContainerPointerUp}
        onPointerCancel={handleContainerPointerUp}
        className={`relative flex-1 min-h-[260px] sm:min-h-[420px] lg:min-h-[520px] overflow-hidden select-none ${
          settings.transparentBackground ? "checkerboard-bg" : "bg-[#040507]"
        } ${isPanning ? "cursor-grabbing" : cursorConfig.enabled ? "cursor-crosshair" : "cursor-grab"}`}
      >
        {isConverting && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-md border border-cyan-500/30 bg-black/80 px-2.5 py-1 text-[11px] font-mono-studio text-cyan-300">
            Converting grid...
          </div>
        )}

        {/* Split Mode */}
        {viewMode === "split" ? (
          <div className="grid h-full w-full grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-800">
            <div className="relative flex items-center justify-center overflow-auto p-3">
              <span className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[10px] text-slate-300">
                Original
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeImage.previewUrl}
                alt={activeImage.meta.name}
                style={{ maxHeight: "100%", maxWidth: "100%" }}
                className="object-contain rounded"
              />
            </div>
            <div className="relative flex items-center justify-center overflow-auto p-3">
              <span className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[10px] text-cyan-300">
                ASCII Output
              </span>
              <canvas
                ref={canvasRef}
                {...canvasPointerProps}
                style={{
                  width: `${logicalSize.width}px`,
                  height: `${logicalSize.height}px`,
                  maxWidth: "100%",
                  maxHeight: "100%",
                  objectFit: "contain",
                }}
                className={waveConfig.enabled || cursorConfig.enabled ? "touch-canvas-stage" : ""}
              >
                Live ASCII conversion preview. Use Copy or Export TXT for accessible text output.
              </canvas>
            </div>
          </div>
        ) : viewMode === "original" ? (
          <div
            className="flex h-full w-full items-center justify-center p-4"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${activeZoom})`,
              transformOrigin: "center center",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeImage.previewUrl}
              alt={activeImage.meta.name}
              className="max-h-full max-w-full object-contain rounded shadow-lg pointer-events-none"
            />
          </div>
        ) : viewMode === "slider" ? (
          <div className="relative flex h-full w-full items-center justify-center p-2 sm:p-4 touch-canvas-stage">
            <div
              className="relative flex items-center justify-center max-w-full"
              onPointerDown={(e) => {
                if (!containerRef.current) return;
                sliderDraggingRef.current = true;
                const rect = containerRef.current.getBoundingClientRect();
                const pct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                setSliderPos(Math.min(98, Math.max(2, pct)));
              }}
              style={{
                width: `${logicalSize.width}px`,
                height: `${logicalSize.height}px`,
                transform: `translate(${pan.x}px, ${pan.y}px)`,
              }}
            >
              <canvas
                ref={canvasRef}
                {...canvasPointerProps}
                style={{
                  width: `${logicalSize.width}px`,
                  height: `${logicalSize.height}px`,
                }}
                className={waveConfig.enabled || cursorConfig.enabled ? "touch-canvas-stage" : ""}
              >
                Live ASCII conversion preview. Use Copy or Export TXT for accessible text output.
              </canvas>
              {/* Clipped original overlay on the left side of slider */}
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeImage.previewUrl}
                  alt={activeImage.meta.name}
                  className="h-full w-full object-fill"
                />
              </div>

              {/* Draggable handle */}
              <div
                role="slider"
                tabIndex={0}
                aria-label="Before and after comparison slider"
                aria-valuemin={2}
                aria-valuemax={98}
                aria-valuenow={Math.round(sliderPos)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") setSliderPos((p) => Math.max(2, p - 3));
                  if (e.key === "ArrowRight") setSliderPos((p) => Math.min(98, p + 3));
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  sliderDraggingRef.current = true;
                }}
                style={{ left: `${sliderPos}%` }}
                className="touch-canvas-stage absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-cyan-400 cursor-ew-resize"
              >
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300 bg-black/90 text-xs font-bold text-cyan-300 shadow-lg">
                  ↔
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Standard Interactive ASCII Canvas */
          <div
            className="flex h-full w-full items-center justify-center p-2 sm:p-4"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px)`,
            }}
          >
            <canvas
              ref={canvasRef}
              data-testid="ascii-output-canvas"
              {...canvasPointerProps}
              style={{
                width: `${logicalSize.width}px`,
                height: `${logicalSize.height}px`,
              }}
              className={`rounded shadow-2xl ${
                waveConfig.enabled || cursorConfig.enabled ? "touch-canvas-stage" : ""
              }`}
            >
              Live ASCII conversion preview. Use Copy or Export TXT for accessible text output.
            </canvas>
          </div>
        )}
      </div>

      {/* Screen-reader / accessible grid summary */}
      {grid && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-[#0a0c11] px-3 py-1.5 text-[11px] text-slate-400 font-mono-studio">
          <span>
            {grid.columns} × {grid.rows} chars ({grid.algorithmUsed})
          </span>
          <span>
            Aspect {grid.cellAspectRatio.toFixed(2)} · {grid.processingMs}ms
          </span>
        </div>
      )}
    </div>
  );
}
