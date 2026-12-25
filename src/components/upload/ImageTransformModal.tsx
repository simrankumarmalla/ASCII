"use client";

import React, { useState } from "react";
import {
  Crop,
  FlipHorizontal,
  FlipVertical,
  RotateCcw,
  RotateCw,
  X,
} from "lucide-react";
import { useStudio } from "@/context/StudioProvider";
import type { CropRect } from "@/types/ascii";

interface ImageTransformModalProps {
  open: boolean;
  onClose: () => void;
}

const CROP_PRESETS: Array<{ label: string; ratio: number | null }> = [
  { label: "Full Frame", ratio: null },
  { label: "1:1 Square", ratio: 1 },
  { label: "4:5 Portrait", ratio: 4 / 5 },
  { label: "3:4 Classic", ratio: 3 / 4 },
  { label: "16:9 Wide", ratio: 16 / 9 },
];

export function ImageTransformModal({ open, onClose }: ImageTransformModalProps) {
  const { activeImage } = useStudio();
  if (!open || !activeImage) return null;
  return <ImageTransformModalInner onClose={onClose} />;
}

function ImageTransformModalInner({ onClose }: { onClose: () => void }) {
  const { activeImage, transform, updateTransform, resetTransform } = useStudio();
  const [cropX, setCropX] = useState(() => Math.round((transform.crop?.x ?? 0) * 100));
  const [cropY, setCropY] = useState(() => Math.round((transform.crop?.y ?? 0) * 100));
  const [cropW, setCropW] = useState(() => Math.round((transform.crop?.width ?? 1) * 100));
  const [cropH, setCropH] = useState(() => Math.round((transform.crop?.height ?? 1) * 100));

  if (!activeImage) return null;

  const applyCropValues = (nx: number, ny: number, nw: number, nh: number) => {
    const safeW = Math.max(10, Math.min(100 - nx, nw));
    const safeH = Math.max(10, Math.min(100 - ny, nh));
    setCropX(nx);
    setCropY(ny);
    setCropW(safeW);
    setCropH(safeH);

    if (nx === 0 && ny === 0 && safeW === 100 && safeH === 100) {
      updateTransform({ crop: null });
    } else {
      const rect: CropRect = {
        x: nx / 100,
        y: ny / 100,
        width: safeW / 100,
        height: safeH / 100,
      };
      updateTransform({ crop: rect });
    }
  };

  const applyAspectPreset = (ratio: number | null) => {
    if (!ratio) {
      applyCropValues(0, 0, 100, 100);
      return;
    }
    const imgRatio = activeImage.meta.width / Math.max(1, activeImage.meta.height);
    let w = 1;
    let h = 1;
    if (imgRatio > ratio) {
      w = ratio / imgRatio;
      h = 1;
    } else {
      w = 1;
      h = imgRatio / ratio;
    }
    const x = Math.round(((1 - w) / 2) * 100);
    const y = Math.round(((1 - h) / 2) * 100);
    applyCropValues(x, y, Math.round(w * 100), Math.round(h * 100));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="transform-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0c0f14] p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-cyan-400" />
            <h2 id="transform-modal-title" className="text-sm font-semibold text-zinc-100">
              Source Crop, Rotation, Resize & Frame Selection
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transform dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Interactive visual crop box preview */}
          <div className="space-y-2">
            <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-black flex items-center justify-center min-h-[220px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeImage.previewUrl}
                alt={activeImage.meta.name}
                style={{
                  transform: `rotate(${transform.rotation + transform.fineRotation}deg) scale(${transform.flipH ? -1 : 1}, ${transform.flipV ? -1 : 1})`,
                }}
                className="max-h-[260px] w-auto object-contain transition-transform duration-150"
              />
              {/* Visual crop overlay */}
              <div
                style={{
                  left: `${cropX}%`,
                  top: `${cropY}%`,
                  width: `${cropW}%`,
                  height: `${cropH}%`,
                }}
                className="pointer-events-none absolute border-2 border-cyan-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
              />
            </div>
            <p className="text-[11px] text-slate-400">
              Original: {activeImage.meta.width} × {activeImage.meta.height}px · EXIF Orientation {activeImage.meta.exifOrientation}
            </p>
          </div>

          {/* Controls */}
          <div className="space-y-4 text-xs">
            {/* Rotation & Flip */}
            <div className="space-y-2">
              <span className="font-medium text-slate-300 block">Rotation & Mirror</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateTransform({
                      rotation: (((transform.rotation + 270) % 360) as 0 | 90 | 180 | 270),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-zinc-200 hover:border-cyan-500/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> 90° Left
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateTransform({
                      rotation: (((transform.rotation + 90) % 360) as 0 | 90 | 180 | 270),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-zinc-200 hover:border-cyan-500/40"
                >
                  <RotateCw className="h-3.5 w-3.5" /> 90° Right
                </button>
                <button
                  type="button"
                  onClick={() => updateTransform({ flipH: !transform.flipH })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 ${
                    transform.flipH
                      ? "border-cyan-500 bg-cyan-500/15 text-cyan-300"
                      : "border-slate-700 bg-slate-900 text-zinc-200"
                  }`}
                >
                  <FlipHorizontal className="h-3.5 w-3.5" /> Flip H
                </button>
                <button
                  type="button"
                  onClick={() => updateTransform({ flipV: !transform.flipV })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 ${
                    transform.flipV
                      ? "border-cyan-500 bg-cyan-500/15 text-cyan-300"
                      : "border-slate-700 bg-slate-900 text-zinc-200"
                  }`}
                >
                  <FlipVertical className="h-3.5 w-3.5" /> Flip V
                </button>
              </div>

              <label className="block pt-1">
                <span className="flex justify-between text-slate-400 mb-1">
                  <span>Fine Angle</span>
                  <span>{transform.fineRotation}°</span>
                </span>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  step={1}
                  value={transform.fineRotation}
                  onChange={(e) => updateTransform({ fineRotation: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </label>
            </div>

            {/* Crop Presets & Manual bounds */}
            <div className="space-y-2 border-t border-slate-800 pt-3">
              <span className="font-medium text-slate-300 block">Crop Region</span>
              <div className="flex flex-wrap gap-1.5">
                {CROP_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyAspectPreset(p.ratio)}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-white"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label>
                  <span className="text-slate-400">Left ({cropX}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={cropX}
                    onChange={(e) => applyCropValues(Number(e.target.value), cropY, cropW, cropH)}
                    className="studio-slider w-full mt-1"
                  />
                </label>
                <label>
                  <span className="text-slate-400">Top ({cropY}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={cropY}
                    onChange={(e) => applyCropValues(cropX, Number(e.target.value), cropW, cropH)}
                    className="studio-slider w-full mt-1"
                  />
                </label>
                <label>
                  <span className="text-slate-400">Width ({cropW}%)</span>
                  <input
                    type="range"
                    min={20}
                    max={100 - cropX}
                    value={cropW}
                    onChange={(e) => applyCropValues(cropX, cropY, Number(e.target.value), cropH)}
                    className="studio-slider w-full mt-1"
                  />
                </label>
                <label>
                  <span className="text-slate-400">Height ({cropH}%)</span>
                  <input
                    type="range"
                    min={20}
                    max={100 - cropY}
                    value={cropH}
                    onChange={(e) => applyCropValues(cropX, cropY, cropW, Number(e.target.value))}
                    className="studio-slider w-full mt-1"
                  />
                </label>
              </div>
            </div>

            {/* Resize & GIF frame selection */}
            <div className="space-y-2 border-t border-slate-800 pt-3">
              <label className="block">
                <span className="text-slate-300 font-medium block mb-1">Source Resize Cap</span>
                <select
                  value={transform.resizeMaxDimension ?? 0}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    updateTransform({ resizeMaxDimension: v === 0 ? null : v });
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-1.5 text-zinc-100"
                >
                  <option value={0}>Native (up to 2400px)</option>
                  <option value={1600}>1600px max edge</option>
                  <option value={1024}>1024px max edge</option>
                  <option value={640}>640px max edge</option>
                </select>
              </label>

              {activeImage.gifFrames && activeImage.gifFrames.length > 1 && (
                <label className="block pt-1">
                  <span className="flex justify-between text-cyan-300 font-medium mb-1">
                    <span>GIF Static Frame Selection</span>
                    <span>
                      Frame {transform.gifFrameIndex + 1} / {activeImage.gifFrames.length}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={activeImage.gifFrames.length - 1}
                    value={transform.gifFrameIndex}
                    onChange={(e) =>
                      updateTransform({ gifFrameIndex: Number(e.target.value) })
                    }
                    className="studio-slider w-full"
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => {
              resetTransform();
              setCropX(0);
              setCropY(0);
              setCropW(100);
              setCropH(100);
            }}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
          >
            Reset Transform
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-black hover:bg-cyan-400"
          >
            Apply & Close
          </button>
        </div>
      </div>
    </div>
  );
}
