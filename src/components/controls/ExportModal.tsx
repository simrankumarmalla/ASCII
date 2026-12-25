"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileArchive,
  Loader2,
  X,
} from "lucide-react";
import { RevealEngine } from "@/animation/reveal-engine";
import { useStudio } from "@/context/StudioProvider";
import { FONT_FAMILY_MAP } from "@/core/presets";
import { exportBatchZip } from "@/export/batch-exporter";
import { downloadAnimatedAsciiGif } from "@/export/gif-exporter";
import { downloadAsciiHtml } from "@/export/html-exporter";
import { downloadAsciiRaster } from "@/export/image-exporter";
import { downloadAsciiSvg } from "@/export/svg-exporter";
import { downloadAsciiTxt } from "@/export/txt-exporter";
import { computeRenderCellMetrics } from "@/rendering/glyph-cache";
import type { ExportFormat, ExportOptions, FontFamilyId } from "@/types/ascii";
import { sanitizeFilename } from "@/utils/escape";

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

const FORMATS: Array<{ id: ExportFormat; label: string; note: string }> = [
  { id: "txt", label: "TXT", note: "Plain UTF-8 ASCII text" },
  { id: "png", label: "PNG", note: "High-res lossless raster" },
  { id: "jpg", label: "JPG", note: "Compressed high-quality image" },
  { id: "svg", label: "SVG", note: "Scalable vector text art" },
  { id: "html", label: "HTML", note: "Self-contained colored webpage" },
  { id: "gif", label: "GIF", note: "Animated reveal / loop GIF" },
];

export function ExportModal({ open, onClose }: ExportModalProps) {
  const { grid } = useStudio();
  if (!open || !grid) return null;
  return <ExportModalInner onClose={onClose} />;
}

function ExportModalInner({ onClose }: { onClose: () => void }) {
  const {
    grid,
    settings,
    revealConfig,
    projectName,
    batchImages,
    convertCustomImage,
    setStatusBanner,
  } = useStudio();

  const [format, setFormat] = useState<ExportFormat>("png");
  const [filename, setFilename] = useState(() => sanitizeFilename(projectName));
  const [scale, setScale] = useState(2);
  const [jpgQuality, setJpgQuality] = useState(0.92);
  const [transparentPng, setTransparentPng] = useState(settings.transparentBackground);
  const [customWidth, setCustomWidth] = useState<string>("");
  const [customHeight, setCustomHeight] = useState<string>("");
  const [fgColor, setFgColor] = useState(settings.foregroundColor);
  const [bgColor, setBgColor] = useState(settings.backgroundColor);
  const [fontFamily, setFontFamily] = useState<FontFamilyId>(settings.fontFamily);
  const [gifFps, setGifFps] = useState(12);
  const [gifDurationSec, setGifDurationSec] = useState(2.0);
  const [gifLoop, setGifLoop] = useState(true);

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!grid) return null;

  const parsedW = customWidth.trim() ? Math.max(64, Math.min(4096, Number(customWidth))) : null;
  const parsedH = customHeight.trim() ? Math.max(64, Math.min(4096, Number(customHeight))) : null;

  const options: ExportOptions = {
    format,
    filename: filename || "ascii-artwork",
    scale,
    jpgQuality,
    transparentPng,
    customWidth: parsedW && !Number.isNaN(parsedW) ? parsedW : null,
    customHeight: parsedH && !Number.isNaN(parsedH) ? parsedH : null,
    foregroundColor: fgColor,
    backgroundColor: bgColor,
    fontFamily,
    gifFps,
    gifDurationSec,
    gifLoop,
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(grid.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard permission denied by browser.");
    }
  };

  const handleSingleExport = async () => {
    setExporting(true);
    setError(null);
    setProgress(0);
    try {
      switch (format) {
        case "txt":
          downloadAsciiTxt(grid, options.filename);
          break;
        case "svg":
          downloadAsciiSvg(grid, settings, options);
          break;
        case "html":
          downloadAsciiHtml(grid, settings, options);
          break;
        case "png":
        case "jpg":
          await downloadAsciiRaster(grid, settings, options);
          break;
        case "gif": {
          const totalFrames = Math.min(45, Math.max(6, Math.round(gifFps * gifDurationSec)));
          const revealMode =
            revealConfig.mode === "none" ? "digital-decoding" : revealConfig.mode;
          const engine = new RevealEngine();
          const metrics = computeRenderCellMetrics({ ...settings, fontFamily }, 1);
          const frames = [];
          for (let i = 0; i < totalFrames; i++) {
            const elapsedMs =
              (i / Math.max(1, totalFrames - 1)) * (gifDurationSec * 1000);
            const ev = engine.evaluate(
              grid,
              {
                ...revealConfig,
                mode: revealMode,
                durationMs: Math.round(gifDurationSec * 850),
                delayMs: 0,
              },
              elapsedMs,
              metrics.cellWidth,
              metrics.cellHeight,
            );
            // Clone dynamic frame buffers per frame
            frames.push({
              grid,
              dynamicFrame: {
                dx: new Float32Array(ev.frame.dx),
                dy: new Float32Array(ev.frame.dy),
                scale: new Float32Array(ev.frame.scale),
                alpha: new Float32Array(ev.frame.alpha),
                glow: new Float32Array(ev.frame.glow),
                charOverrides: ev.frame.charOverrides ? [...ev.frame.charOverrides] : undefined,
              },
            });
          }
          await downloadAnimatedAsciiGif({
            frames,
            settings: {
              ...settings,
              fontFamily,
              foregroundColor: fgColor,
              backgroundColor: bgColor,
            },
            fps: gifFps,
            loop: gifLoop,
            filename: options.filename,
            maxWidth: parsedW ?? 680,
            onProgress: setProgress,
          });
          break;
        }
      }
      setStatusBanner(`Exported ${options.filename}.${format}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleBatchExport = async () => {
    if (batchImages.length < 2) return;
    setExporting(true);
    setError(null);
    setProgress(0);
    try {
      const converted = [];
      for (let i = 0; i < batchImages.length; i++) {
        const item = batchImages[i]!;
        const res = await convertCustomImage(item, {
          ...settings,
          fontFamily,
          foregroundColor: fgColor,
          backgroundColor: bgColor,
        });
        converted.push({ name: item.meta.name, grid: res });
      }
      await exportBatchZip(converted, settings, options, setProgress);
      setStatusBanner(`Exported batch ZIP (${converted.length} files).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch export failed.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0c0f14] p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-cyan-400" />
            <h2 id="export-modal-title" className="text-sm font-semibold text-zinc-100">
              Export ASCII Artwork
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Format Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormat(f.id)}
              className={`rounded-xl border p-2.5 text-left transition ${
                format === f.id
                  ? "border-cyan-400 bg-cyan-500/12 text-zinc-100"
                  : "border-slate-800 bg-[#090b10] text-slate-300 hover:border-slate-700"
              }`}
            >
              <div className="text-xs font-semibold">{f.label}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">{f.note}</div>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <label className="block">
            <span className="text-slate-300 block mb-1">Filename</span>
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-black px-3 py-1.5 text-zinc-100"
            />
          </label>

          <label className="block">
            <span className="text-slate-300 block mb-1">Export Font</span>
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value as FontFamilyId)}
              className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-1.5 text-zinc-100"
            >
              {Object.entries(FONT_FAMILY_MAP).map(([id, spec]) => (
                <option key={id} value={id}>
                  {spec.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-1.5">
            <span className="text-slate-300">Foreground Color</span>
            <input
              type="color"
              value={fgColor}
              onChange={(e) => setFgColor(e.target.value)}
              className="h-6 w-8 cursor-pointer bg-transparent border-0"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-1.5">
            <span className="text-slate-300">Background Color</span>
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="h-6 w-8 cursor-pointer bg-transparent border-0"
            />
          </label>

          {(format === "png" || format === "jpg" || format === "svg") && (
            <>
              <label className="block">
                <span className="text-slate-400 block mb-1">Custom Width (px, optional)</span>
                <input
                  type="number"
                  min={64}
                  max={4096}
                  placeholder="Auto"
                  value={customWidth}
                  onChange={(e) => setCustomWidth(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-black px-3 py-1.5 text-zinc-100"
                />
              </label>
              <label className="block">
                <span className="text-slate-400 block mb-1">Custom Height (px, optional)</span>
                <input
                  type="number"
                  min={64}
                  max={4096}
                  placeholder="Auto"
                  value={customHeight}
                  onChange={(e) => setCustomHeight(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-black px-3 py-1.5 text-zinc-100"
                />
              </label>
            </>
          )}

          {(format === "png" || format === "jpg") && (
            <label className="block">
              <span className="flex justify-between text-slate-300 mb-1">
                <span>Resolution Scale</span>
                <span>{scale}×</span>
              </span>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </label>
          )}

          {format === "png" && (
            <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-black/40 px-3 py-2">
              <input
                type="checkbox"
                checked={transparentPng}
                onChange={(e) => setTransparentPng(e.target.checked)}
                className="accent-cyan-400"
              />
              <span className="text-slate-200">Transparent PNG Background</span>
            </label>
          )}

          {format === "jpg" && (
            <label className="block">
              <span className="flex justify-between text-slate-300 mb-1">
                <span>JPEG Quality</span>
                <span>{Math.round(jpgQuality * 100)}%</span>
              </span>
              <input
                type="range"
                min={0.3}
                max={1.0}
                step={0.02}
                value={jpgQuality}
                onChange={(e) => setJpgQuality(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </label>
          )}

          {format === "gif" && (
            <>
              <label className="block">
                <span className="flex justify-between text-slate-300 mb-1">
                  <span>Frame Rate</span>
                  <span>{gifFps} FPS</span>
                </span>
                <input
                  type="range"
                  min={4}
                  max={24}
                  step={1}
                  value={gifFps}
                  onChange={(e) => setGifFps(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </label>
              <label className="block">
                <span className="flex justify-between text-slate-300 mb-1">
                  <span>Duration</span>
                  <span>{gifDurationSec.toFixed(1)}s</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={0.5}
                  value={gifDurationSec}
                  onChange={(e) => setGifDurationSec(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </label>
              <label className="flex items-center gap-2 sm:col-span-2 rounded-lg border border-slate-800 bg-black/40 px-3 py-2">
                <input
                  type="checkbox"
                  checked={gifLoop}
                  onChange={(e) => setGifLoop(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span className="text-slate-200">Infinite Loop</span>
              </label>
            </>
          )}
        </div>

        {error && (
          <p className="mt-3 text-xs text-rose-400" role="alert">
            {error}
          </p>
        )}

        {exporting && progress > 0 && (
          <div className="mt-3">
            <div className="flex justify-between text-[11px] text-cyan-300 mb-1">
              <span>Encoding export...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-cyan-500/40"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied ASCII Text!" : "Copy Text"}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {batchImages.length > 1 && format !== "gif" && (
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleBatchExport()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <FileArchive className="h-3.5 w-3.5" />
                Batch ZIP ({batchImages.length})
              </button>
            )}

            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleSingleExport()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-black hover:bg-cyan-400 disabled:opacity-50"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download {format.toUpperCase()}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
