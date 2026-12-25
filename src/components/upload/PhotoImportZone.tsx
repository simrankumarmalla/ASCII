"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Clipboard, ImagePlus, Loader2, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { useStudio } from "@/context/StudioProvider";
import { BUILTIN_SAMPLES, type SampleSpec } from "@/utils/sample-generator";

interface PhotoImportZoneProps {
  compact?: boolean;
  onImported?: () => void;
}

export function PhotoImportZone({ compact = false, onImported }: PhotoImportZoneProps) {
  const {
    importFiles,
    importClipboardBlob,
    loadSample,
    isImporting,
  } = useStudio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFilePick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await importFiles(files);
    onImported?.();
  };

  const handlePasteAction = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.read) {
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          await importClipboardBlob(blob, `clipboard-${Date.now()}.png`);
          onImported?.();
          return;
        }
      }
    } catch {
      // Clipboard read requires user permission or image data
    }
  }, [importClipboardBlob, onImported]);

  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            await importClipboardBlob(file, file.name || "pasted-image.png");
            onImported?.();
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [importClipboardBlob, onImported]);

  const handleSample = async (sample: SampleSpec) => {
    await loadSample(sample);
    onImported?.();
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFilePick(e.dataTransfer.files);
        }}
        className={`relative rounded-2xl border-2 border-dashed transition ${
          isDragging
            ? "border-cyan-400 bg-cyan-500/10"
            : "border-slate-700/80 bg-[#0b0e14]/90 hover:border-slate-600"
        } ${compact ? "p-4" : "p-6 sm:p-10"}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,.bmp,.gif,image/jpeg,image/png,image/webp,image/bmp,image/gif"
          aria-label="Upload photographs"
          className="hidden"
          onChange={(e) => {
            void handleFilePick(e.target.files);
            e.target.value = "";
          }}
        />

        <div className="flex flex-col items-center text-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            {isImporting ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <ImagePlus className="h-6 w-6" />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-sm sm:text-base font-medium text-zinc-100">
              {isDragging
                ? "Drop photographs to import locally"
                : "Drag & drop photographs here"}
            </p>
            <p className="text-xs text-slate-400">
              JPG, JPEG, PNG, WebP, BMP, and GIF (with frame selection) · Single or batch import · Paste with <kbd className="rounded bg-slate-800 px-1 py-0.5 text-zinc-300">Ctrl+V</kbd>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs sm:text-sm font-semibold text-black hover:bg-cyan-400 transition disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              Upload Photograph
            </button>

            <button
              type="button"
              disabled={isImporting}
              onClick={() => void handleSample(BUILTIN_SAMPLES[0]!)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#121620] px-4 py-2 text-xs sm:text-sm font-medium text-zinc-100 hover:border-cyan-500/40 hover:text-cyan-300 transition disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4 text-emerald-400" />
              Try Sample Image
            </button>

            <button
              type="button"
              disabled={isImporting}
              onClick={() => void handlePasteAction()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0e1219] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white transition"
            >
              <Clipboard className="h-3.5 w-3.5" />
              Paste
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-emerald-300/90 pt-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Processed 100% locally in your browser — photos are never uploaded to a server.</span>
          </div>
        </div>
      </div>

      {/* Quick sample pills */}
      {!compact && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-slate-500">
            Quick samples:
          </span>
          {BUILTIN_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isImporting}
              onClick={() => void handleSample(sample)}
              className="rounded-full border border-slate-800 bg-[#0d1017] px-3 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300 transition"
            >
              {sample.label}
              <span className="ml-1.5 text-slate-500">({sample.category})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
