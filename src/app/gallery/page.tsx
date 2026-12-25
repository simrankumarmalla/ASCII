"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Download,
  FolderKanban,
  HardDrive,
  Image as ImageIcon,
  Palette,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useStudio } from "@/context/StudioProvider";
import { getStorageQuotaStatus, type StorageQuotaStatus } from "@/storage/indexeddb";
import {
  parseImportedProjectConfig,
  serializeProjectConfig,
} from "@/storage/project-manager";
import { triggerBlobDownload } from "@/export/txt-exporter";

export default function GalleryPage() {
  const router = useRouter();
  const {
    projects,
    recentImages,
    customPresets,
    openSavedProject,
    duplicateSavedProject,
    deleteSavedProject,
    saveCurrentProject,
    loadRecentImage,
    applyPreset,
    removeUserPreset,
    updateSettings,
    updateTransform,
    updateRevealConfig,
    updateCursorConfig,
    updateAnimationConfig,
    setProjectName,
    grid,
    setStatusBanner,
  } = useStudio();

  const [quota, setQuota] = useState<StorageQuotaStatus | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const configFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getStorageQuotaStatus().then(setQuota);
  }, [projects.length, recentImages.length]);

  const handleExportConfig = (proj: (typeof projects)[number]) => {
    const json = serializeProjectConfig({
      name: proj.name,
      settings: proj.settings,
      transform: proj.transform,
      revealConfig: proj.revealConfig,
      cursorConfig: proj.cursorConfig,
      animationConfig: proj.animationConfig,
    });
    triggerBlobDownload(
      new Blob([json], { type: "application/json" }),
      `${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "ascii-config"}.json`,
    );
  };

  const handleImportConfig = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseImportedProjectConfig(text);
      setProjectName(parsed.name);
      updateSettings(parsed.settings, { immediate: true });
      updateTransform(parsed.transform);
      updateRevealConfig(parsed.revealConfig);
      updateCursorConfig(parsed.cursorConfig);
      updateAnimationConfig(parsed.animationConfig);
      setStatusBanner(`Imported configuration "${parsed.name}".`);
      router.push("/editor");
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Could not import project JSON.",
      );
    }
  };

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-cyan-400" />
            Local Project Gallery
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            All projects, custom style presets, and recent images are stored locally inside browser IndexedDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={configFileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              void handleImportConfig(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => configFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#10141d] px-3 py-1.5 text-xs text-zinc-200 hover:border-cyan-500/40"
          >
            <Upload className="h-3.5 w-3.5" /> Import Config JSON
          </button>

          {grid && (
            <button
              type="button"
              onClick={() => void saveCurrentProject(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" /> Save Active As New Project
            </button>
          )}
        </div>
      </div>

      {importError && (
        <div role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
          {importError}
        </div>
      )}

      {/* Storage Quota Bar */}
      {quota?.supported && (
        <div className="rounded-xl border border-slate-800 bg-[#0b0e14] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <HardDrive className="h-4 w-4 text-emerald-400" />
            <span>
              Browser Storage Used: <strong className="text-white">{formatMb(quota.usageBytes)}</strong>{" "}
              of {formatMb(quota.quotaBytes)}
            </span>
          </div>
          <div className="w-full sm:w-64 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-400"
              style={{
                width: `${Math.min(100, Math.max(2, (quota.usageBytes / Math.max(1, quota.quotaBytes)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Saved Projects */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-100">
          Saved Projects ({projects.length})
        </h2>

        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#090b10] p-8 text-center text-xs text-slate-400">
            No saved projects yet. Open the ASCII Editor, convert an image, and click Save.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl border border-slate-800 bg-[#0a0d13] overflow-hidden flex flex-col"
              >
                <div className="h-40 bg-black border-b border-slate-800 flex items-center justify-center overflow-hidden">
                  {proj.thumbnailDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={proj.thumbnailDataUrl}
                      alt={proj.name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <pre className="p-2 text-[6px] font-mono-studio text-slate-300">
                      {proj.asciiTextSnapshot}
                    </pre>
                  )}
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-100 truncate">{proj.name}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {proj.columns}×{proj.rows} · {proj.settings.algorithm} ·{" "}
                      {new Date(proj.updatedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800/80 pt-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        void openSavedProject(proj).then(() => router.push("/editor"))
                      }
                      className="rounded-md bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/25"
                    >
                      Open
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleExportConfig(proj)}
                        title="Export config JSON"
                        aria-label={`Export ${proj.name} config`}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void duplicateSavedProject(proj.id)}
                        title="Duplicate project"
                        aria-label={`Duplicate ${proj.name}`}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSavedProject(proj.id)}
                        title="Delete project"
                        aria-label={`Delete ${proj.name}`}
                        className="rounded p-1.5 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Custom Presets */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
          <Palette className="h-4 w-4 text-cyan-400" />
          Custom Saved Presets ({customPresets.length})
        </h2>
        {customPresets.length === 0 ? (
          <p className="text-xs text-slate-400">
            No custom presets created yet. Open Styles inside the ASCII Editor to save your own preset.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {customPresets.map((preset) => (
              <div
                key={preset.id}
                className="rounded-xl border border-slate-800 bg-[#0a0d13] p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold text-zinc-100 truncate">{preset.name}</h3>
                  <p className="text-[11px] text-slate-400 truncate">{preset.description}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      applyPreset(preset);
                      router.push("/editor");
                    }}
                    className="rounded bg-cyan-500/15 px-2 py-1 text-[11px] text-cyan-300"
                  >
                    Use
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeUserPreset(preset.id)}
                    aria-label={`Delete preset ${preset.name}`}
                    className="rounded p-1 text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Imported Images */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
          <ImageIcon className="h-4 w-4 text-emerald-400" />
          Recent Local Images ({recentImages.length})
        </h2>
        {recentImages.length === 0 ? (
          <p className="text-xs text-slate-400">
            Recently imported photographs appear here for instant re-opening.
          </p>
        ) : (
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-6">
            {recentImages.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() =>
                  void loadRecentImage(rec).then(() => router.push("/editor"))
                }
                className="group rounded-xl border border-slate-800 bg-[#0a0d13] p-2 text-left hover:border-cyan-500/40 transition"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={rec.thumbnailDataUrl}
                  alt={rec.meta.name}
                  className="h-24 w-full rounded-lg object-cover bg-black"
                />
                <p className="mt-1.5 truncate text-[11px] font-medium text-zinc-200 group-hover:text-cyan-300">
                  {rec.meta.name}
                </p>
                <p className="text-[10px] text-slate-500">
                  {rec.meta.width}×{rec.meta.height}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
