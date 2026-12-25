"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Clipboard, ImagePlus, Loader2, Sparkles, Upload } from "lucide-react";
import { useStudio } from "@/context/StudioProvider";
import { BUILTIN_SAMPLES, type SampleSpec } from "@/utils/sample-generator";

interface PhotoImportZoneProps {
  compact?: boolean;
  onImported?: () => void;
}

export function PhotoImportZone({ compact = false, onImported }: PhotoImportZoneProps) {
  const { importFiles, importClipboardBlob, loadSample, isImporting, setStatusBanner } =
    useStudio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFilePick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await importFiles(files);
    onImported?.();
  };

  const handlePasteAction = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.read) {
      setStatusBanner("Use Ctrl+V to paste an image directly from your clipboard.");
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
      setStatusBanner("No image found in clipboard. Copy an image first or press Ctrl+V.");
    } catch {
      setStatusBanner("Clipboard access blocked by browser — try pressing Ctrl+V anywhere on the page.");
    }
  }, [importClipboardBlob, onImported, setStatusBanner]);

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
    <div className="space-y-4">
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
        className={`relative rounded-2xl border border-dashed transition ${
          isDragging
            ? "border-cyan-400 bg-cyan-500/10"
            : "border-white/[0.15] bg-[#101217] hover:border-white/25"
        } ${compact ? "p-5" : "p-6 sm:p-8"}`}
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

        <div className="flex flex-col items-center text-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-200">
            {isImporting ? (
              <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
            ) : (
              <ImagePlus className="h-5 w-5" />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-sm font-medium text-zinc-100">
              {isDragging
                ? "Drop photographs to open locally"
                : "Drop a photograph here, or browse"}
            </p>
            <p className="text-xs text-zinc-400">
              JPG, PNG, WebP, BMP, or GIF · Batch supported · Paste with{" "}
              <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-zinc-300">
                Ctrl+V
              </kbd>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              disabled={isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white transition disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Photograph
            </button>

            <button
              type="button"
              disabled={isImporting}
              onClick={() => void handleSample(BUILTIN_SAMPLES[0]!)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              Try Sample Image
            </button>

            <button
              type="button"
              disabled={isImporting}
              onClick={() => void handlePasteAction()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-transparent px-3 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] transition"
            >
              <Clipboard className="h-3.5 w-3.5" />
              Paste
            </button>
          </div>
        </div>
      </div>

      {/* Visual sample thumbnail strip */}
      {!compact && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-500">
            <span>Or start with a sample image</span>
            <span>Runs locally in browser</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {BUILTIN_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={isImporting}
                onClick={() => void handleSample(sample)}
                className="group flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#101217] p-1.5 text-left hover:border-white/25 transition"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sample.url}
                  alt={sample.label}
                  className="h-9 w-9 rounded-lg object-cover bg-black shrink-0"
                />
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-medium text-zinc-200 group-hover:text-white">
                    {sample.label}
                  </div>
                  <div className="truncate text-[10px] text-zinc-500">
                    {sample.category}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
