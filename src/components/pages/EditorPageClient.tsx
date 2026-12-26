"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Copy,
  Crop,
  Download,
  Palette,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
  Upload,
} from "lucide-react";
import { ExportModal } from "@/components/controls/ExportModal";
import { PresetGalleryModal } from "@/components/controls/PresetGalleryModal";
import { BatchQueueBar } from "@/components/editor/BatchQueueBar";
import { EditorControlsSidebar } from "@/components/editor/EditorControlsSidebar";
import { MobileEditor } from "@/components/mobile/MobileEditor";
import { AsciiCanvasViewport } from "@/components/preview/AsciiCanvasViewport";
import { FullscreenAsciiModal } from "@/components/preview/FullscreenAsciiModal";
import { ImageTransformModal } from "@/components/upload/ImageTransformModal";
import { PhotoImportZone } from "@/components/upload/PhotoImportZone";
import { useStudio } from "@/context/StudioProvider";

export default function EditorPage() {
  const {
    activeImage,
    projectName,
    setProjectName,
    importFiles,
    grid,
    canUndo,
    canRedo,
    undo,
    redo,
    resetSettings,
    saveCurrentProject,
    setStatusBanner,
  } = useStudio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [transformOpen, setTransformOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyAscii = async () => {
    if (!grid) return;
    try {
      await navigator.clipboard.writeText(grid.text);
      setCopied(true);
      setStatusBanner("Copied ASCII text grid to clipboard.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusBanner("Clipboard permission unavailable; use Export → TXT instead.");
    }
  };

  return (
    <div className="mx-auto max-w-[1680px] px-3 py-4 sm:px-5 space-y-3">
      <h1 className="sr-only">ASCII Editor — Photo to ASCII Converter</h1>
      {/* Clean Studio Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#101217] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project title"
            className="flex-1 min-w-[120px] sm:flex-none sm:w-52 rounded-lg border border-white/[0.08] bg-[#090a0d] px-2.5 py-1.5 text-xs font-medium text-zinc-100 focus:border-cyan-400 focus:outline-none"
          />

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.bmp,.gif,image/jpeg,image/png,image/webp,image/bmp,image/gif"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void importFiles(e.target.files);
              e.target.value = "";
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition"
          >
            <Upload className="h-3.5 w-3.5 text-cyan-400" />
            <span>Import</span>
          </button>

          {activeImage && (
            <button
              type="button"
              onClick={() => setTransformOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition"
            >
              <Crop className="h-3.5 w-3.5" />
              <span>Crop / Rotate</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPresetsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition"
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Styles</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            aria-label="Undo edit"
            title="Undo"
            className="rounded-lg border border-white/[0.08] bg-[#090a0d] p-1.5 text-zinc-300 hover:text-white disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            aria-label="Redo edit"
            title="Redo"
            className="rounded-lg border border-white/[0.08] bg-[#090a0d] p-1.5 text-zinc-300 hover:text-white disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetSettings}
            title="Reset settings"
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#090a0d] px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            disabled={!grid}
            onClick={() => void handleCopyAscii()}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-40"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>

          <button
            type="button"
            disabled={!grid}
            onClick={() => void saveCurrentProject(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>

          <button
            type="button"
            disabled={!grid}
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-40 transition"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>
        </div>
      </div>

      <BatchQueueBar />

      {!activeImage ? (
        <div className="mx-auto max-w-2xl py-8">
          <PhotoImportZone />
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_360px] items-start">
          <div className="space-y-3 min-w-0">
            <MobileEditor
              onOpenPresets={() => setPresetsOpen(true)}
              onOpenExport={() => setExportOpen(true)}
              onOpenFullscreen={() => setFullscreenOpen(true)}
            >
              <AsciiCanvasViewport onOpenFullscreen={() => setFullscreenOpen(true)} />
            </MobileEditor>
          </div>
          <div className="hidden lg:block">
            <EditorControlsSidebar onOpenPresets={() => setPresetsOpen(true)} />
          </div>
        </div>
      )}

      <ImageTransformModal open={transformOpen} onClose={() => setTransformOpen(false)} />
      <PresetGalleryModal open={presetsOpen} onClose={() => setPresetsOpen(false)} />
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <FullscreenAsciiModal open={fullscreenOpen} onClose={() => setFullscreenOpen(false)} />
    </div>
  );
}
