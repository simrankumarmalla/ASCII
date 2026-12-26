"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Maximize,
  Minimize2,
  Move,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { AsciiAnimationController } from "@/animation/animation-controller";
import { useStudio } from "@/context/StudioProvider";
import { UnifiedPointerController } from "@/interaction/pointer-controller";
import { computeCanvasLogicalSize } from "@/rendering/canvas-renderer";

interface FullscreenAsciiModalProps {
  open: boolean;
  onClose: () => void;
}

export function FullscreenAsciiModal({ open, onClose }: FullscreenAsciiModalProps) {
  const {
    grid,
    settings,
    revealConfig,
    updateRevealConfig,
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
  } = useStudio();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<AsciiAnimationController | null>(null);
  const pointerControllerRef = useRef<UnifiedPointerController>(new UnifiedPointerController());

  const [hudVisible, setHudVisible] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef({ x: 0, y: 0, px: 0, py: 0 });
  const [nativeFsActive, setNativeFsActive] = useState(false);

  const fitArtwork = useCallback(() => {
    if (!grid || typeof window === "undefined") return;
    const base = computeCanvasLogicalSize(grid, settings, 1);
    const pad = 32;
    const z = Math.min(
      3.5,
      Math.max(
        0.2,
        Math.min(
          (window.innerWidth - pad) / Math.max(1, base.width),
          (window.innerHeight - pad) / Math.max(1, base.height),
        ),
      ),
    );
    setZoom(Number(z.toFixed(2)));
    setPan({ x: 0, y: 0 });
  }, [grid, settings]);

  useEffect(() => {
    if (!open) return;
    const rafFit = requestAnimationFrame(() => fitArtwork());

    const el = rootRef.current;
    if (el && el.requestFullscreen) {
      el.requestFullscreen()
        .then(() => setNativeFsActive(true))
        .catch(() => setNativeFsActive(false));
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key.toLowerCase() === "h") {
        setHudVisible((v) => !v);
      }
    };
    const onResize = () => fitArtwork();
    const onFsChange = () => {
      setNativeFsActive(Boolean(document.fullscreenElement));
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onFsChange);

    return () => {
      cancelAnimationFrame(rafFit);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("fullscreenchange", onFsChange);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
  }, [open, onClose, fitArtwork]);

  useEffect(() => {
    if (!open) return;
    const controller = new AsciiAnimationController();
    controllerRef.current = controller;

    if (canvasRef.current && grid) {
      const ctx = {
        canvas: canvasRef.current,
        grid,
        settings,
        revealConfig,
        cursorConfig,
        waveConfig,
        characterMotionConfig,
        zoom,
        landmarks,
        showLandmarksOverlay,
        performanceManager,
        reducedMotion: effectiveReducedMotion,
      };
      if (revealConfig.mode !== "none" && !effectiveReducedMotion) {
        controller.startReveal(ctx);
      } else {
        controller.updateContext(ctx);
      }
    }

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !canvasRef.current || !grid || !controllerRef.current) return;
    controllerRef.current.updateContext({
      canvas: canvasRef.current,
      grid,
      settings,
      revealConfig,
      cursorConfig,
      waveConfig,
      characterMotionConfig,
      zoom,
      landmarks,
      showLandmarksOverlay,
      performanceManager,
      reducedMotion: effectiveReducedMotion,
    });
  }, [
    open,
    grid,
    settings,
    revealConfig,
    cursorConfig,
    waveConfig,
    characterMotionConfig,
    zoom,
    landmarks,
    showLandmarksOverlay,
    performanceManager,
    effectiveReducedMotion,
  ]);

  if (!open || !grid) return null;

  const logical = computeCanvasLogicalSize(grid, settings, zoom);

  const replayReveal = () => {
    if (!canvasRef.current) return;
    const modeToUse =
      revealConfig.mode === "none" ? "particle-assembly" : revealConfig.mode;
    controllerRef.current?.startReveal({
      canvas: canvasRef.current,
      grid,
      settings,
      revealConfig: { ...revealConfig, mode: modeToUse },
      cursorConfig,
      waveConfig,
      characterMotionConfig,
      zoom,
      landmarks,
      showLandmarksOverlay,
      performanceManager,
      reducedMotion: effectiveReducedMotion,
    });
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen ASCII Exhibition"
      style={{ backgroundColor: settings.backgroundColor || "#030406" }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden select-none"
      onPointerDown={(e) => {
        if (!cursorConfig.enabled || e.altKey) {
          setDragging(true);
          dragOriginRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
        }
      }}
      onPointerMove={(e) => {
        if (dragging) {
          setPan({
            x: dragOriginRef.current.px + (e.clientX - dragOriginRef.current.x),
            y: dragOriginRef.current.py + (e.clientY - dragOriginRef.current.y),
          });
        }
      }}
      onPointerUp={() => setDragging(false)}
    >
      <div style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Fullscreen interactive ASCII artwork"
          className={waveConfig.enabled || cursorConfig.enabled ? "touch-canvas-stage" : ""}
          onPointerDown={(e) => {
            if (!canvasRef.current) return;
            if (waveConfig.enabled || cursorConfig.enabled) e.stopPropagation();
            pointerControllerRef.current.handlePointerDown(e, canvasRef.current, {
              getLogicalSize: () => logical,
              getZoom: () => zoom,
            });
          }}
          onPointerMove={(e) => {
            if (dragging || !canvasRef.current) return;
            pointerControllerRef.current.handlePointerMove(
              e,
              canvasRef.current,
              { getLogicalSize: () => logical, getZoom: () => zoom },
              {
                onWaveTap: (x, y) => {
                  if (waveConfig.enabled && !effectiveReducedMotion) {
                    controllerRef.current?.triggerWaveAt(x, y, 1.0);
                  }
                },
                onWaveTrail: (x, y) => {
                  if (waveConfig.enabled && waveConfig.trailOnDrag && !effectiveReducedMotion) {
                    controllerRef.current?.triggerWaveAt(x, y, 0.55);
                  }
                },
                onPointerHover: (active, x, y) => {
                  if (cursorConfig.enabled && !effectiveReducedMotion) {
                    controllerRef.current?.updatePointer(active, x, y);
                  }
                },
                onTapExplosion: (x, y) => {
                  if (cursorConfig.enabled && !effectiveReducedMotion) {
                    controllerRef.current?.triggerExplosion(x, y);
                  }
                },
              },
              {
                allowHover: cursorConfig.enabled,
                allowDragTrail: waveConfig.enabled && waveConfig.trailOnDrag,
              },
            );
          }}
          onPointerUp={(e) => {
            if (!canvasRef.current) return;
            pointerControllerRef.current.handlePointerUp(
              e,
              canvasRef.current,
              { getLogicalSize: () => logical, getZoom: () => zoom },
              {
                onWaveTap: (x, y) => {
                  if (waveConfig.enabled && !effectiveReducedMotion) {
                    controllerRef.current?.triggerWaveAt(x, y, 1.0);
                  }
                },
                onWaveTrail: () => undefined,
                onPointerHover: (active, x, y) => {
                  if (cursorConfig.enabled && !effectiveReducedMotion) {
                    controllerRef.current?.updatePointer(active, x, y);
                  }
                },
                onTapExplosion: (x, y) => {
                  if (cursorConfig.enabled && !effectiveReducedMotion) {
                    controllerRef.current?.triggerExplosion(x, y);
                  }
                },
              },
            );
          }}
          onPointerCancel={(e) =>
            pointerControllerRef.current.handlePointerCancel(e, {
              onWaveTap: () => undefined,
              onWaveTrail: () => undefined,
              onPointerHover: (active, x, y) => controllerRef.current?.updatePointer(active, x, y),
            })
          }
          onPointerLeave={() =>
            pointerControllerRef.current.handlePointerLeave({
              onWaveTap: () => undefined,
              onWaveTrail: () => undefined,
              onPointerHover: (active, x, y) => controllerRef.current?.updatePointer(active, x, y),
            })
          }
          style={{ width: `${logical.width}px`, height: `${logical.height}px` }}
        >
          Fullscreen ASCII artwork preview rendered locally in HTML5 Canvas.
        </canvas>
      </div>

      {/* Floating toggle button when HUD is hidden */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setHudVisible((v) => !v);
        }}
        aria-label={hudVisible ? "Hide fullscreen controls" : "Show fullscreen controls"}
        className="fixed top-4 right-4 z-50 flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-black/75 px-3 py-1.5 text-xs text-slate-200 backdrop-blur-md hover:border-cyan-400"
      >
        {hudVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        <span>{hudVisible ? "Hide UI (H)" : "Controls"}</span>
      </button>

      {hudVisible && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-700/80 bg-[#0b0e14]/90 px-4 py-2.5 text-xs text-zinc-100 backdrop-blur-md shadow-2xl max-w-[94vw]"
        >
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out fullscreen"
            className="rounded-lg border border-slate-700 p-1.5 hover:border-cyan-400"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono-studio text-[11px] min-w-[44px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in fullscreen"
            className="rounded-lg border border-slate-700 p-1.5 hover:border-cyan-400"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={fitArtwork}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 hover:border-cyan-400"
          >
            <Minimize2 className="h-3.5 w-3.5" /> Fit
          </button>

          <button
            type="button"
            onClick={() => setPan({ x: 0, y: 0 })}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 hover:border-cyan-400"
          >
            <Move className="h-3.5 w-3.5" /> Center
          </button>

          <button
            type="button"
            onClick={replayReveal}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-emerald-300 hover:bg-emerald-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" /> Reveal
          </button>

          <button
            type="button"
            onClick={() => updateWaveConfig({ enabled: !waveConfig.enabled })}
            className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 ${
              waveConfig.enabled
                ? "border-cyan-400 bg-cyan-500/15 text-cyan-300"
                : "border-white/15 text-zinc-300"
            }`}
          >
            Waves: {waveConfig.enabled ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={() =>
              updateCharacterMotionConfig({
                enabled: !characterMotionConfig.enabled,
                playing: !characterMotionConfig.enabled ? true : characterMotionConfig.playing,
              })
            }
            className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 ${
              characterMotionConfig.enabled
                ? "border-emerald-400 bg-emerald-500/15 text-emerald-300"
                : "border-white/15 text-zinc-300"
            }`}
          >
            Motion: {characterMotionConfig.enabled ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={() => updateCursorConfig({ enabled: !cursorConfig.enabled })}
            className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 ${
              cursorConfig.enabled
                ? "border-cyan-400 bg-cyan-500/15 text-cyan-300"
                : "border-white/15 text-zinc-300"
            }`}
          >
            Cursor FX: {cursorConfig.enabled ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={() => updateRevealConfig({ movingFonts: !revealConfig.movingFonts })}
            className={`rounded-lg border px-2.5 py-1.5 ${
              revealConfig.movingFonts
                ? "border-cyan-400 bg-cyan-500/15 text-cyan-300"
                : "border-white/15 text-zinc-300"
            }`}
          >
            Moving Fonts: {revealConfig.movingFonts ? "On" : "Off"}
          </button>

          {!nativeFsActive && (
            <button
              type="button"
              onClick={() => {
                void rootRef.current?.requestFullscreen?.().catch(() => undefined);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 hover:border-cyan-400"
            >
              <Maximize className="h-3.5 w-3.5" /> Native FS
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 border border-rose-500/40 px-3 py-1.5 text-rose-200 hover:bg-rose-500/30"
          >
            <X className="h-3.5 w-3.5" /> Exit (Esc)
          </button>
        </div>
      )}
    </div>
  );
}
