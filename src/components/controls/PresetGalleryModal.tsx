"use client";

import React, { useState } from "react";
import { Copy, Palette, Plus, Trash2, X } from "lucide-react";
import { useStudio } from "@/context/StudioProvider";
import type { StylePreset } from "@/types/ascii";

interface PresetGalleryModalProps {
  open: boolean;
  onClose: () => void;
}

export function PresetGalleryModal({ open, onClose }: PresetGalleryModalProps) {
  const {
    allPresets,
    settings,
    applyPreset,
    saveUserPreset,
    removeUserPreset,
  } = useStudio();

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!open) return null;

  const handleSaveCurrentAsPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await saveUserPreset({
      id: editingId ?? `custom-${Date.now()}`,
      name: newName.trim(),
      description: newDesc.trim() || "User-defined custom ASCII preset.",
      category: "custom",
      previewAccent: settings.foregroundColor,
      settings: { ...settings },
    });
    setNewName("");
    setNewDesc("");
    setEditingId(null);
  };

  const handleDuplicate = async (preset: StylePreset) => {
    await saveUserPreset({
      id: `custom-${Date.now()}`,
      name: `${preset.name} (Copy)`,
      description: preset.description,
      category: "custom",
      previewAccent: preset.previewAccent,
      settings: { ...preset.settings },
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="presets-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-slate-800 bg-[#0c0f14] p-5 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-cyan-400" />
            <h2 id="presets-modal-title" className="text-sm font-semibold text-zinc-100">
              ASCII Style Library ({allPresets.length} Presets)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close style presets dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Save current style form */}
        <form
          onSubmit={handleSaveCurrentAsPreset}
          className="mb-4 grid gap-2 rounded-xl border border-slate-800 bg-black/40 p-3 sm:grid-cols-[1fr_1.4fr_auto]"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={editingId ? "Update preset name..." : "New custom preset name..."}
            aria-label="Custom preset name"
            className="rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-xs text-zinc-100 focus:border-cyan-400 focus:outline-none"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Optional description..."
            aria-label="Custom preset description"
            className="rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-xs text-zinc-100 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-cyan-400 disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? "Save Changes" : "Save Current Style"}
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 overflow-y-auto pr-1">
          {allPresets.map((preset) => (
            <div
              key={preset.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#090b10] p-3 hover:border-cyan-500/40 transition"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0 border border-white/20"
                      style={{ backgroundColor: preset.previewAccent }}
                    />
                    <h3 className="text-xs font-semibold text-zinc-100 truncate">
                      {preset.name}
                    </h3>
                  </div>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                    {preset.builtIn ? preset.category : "custom"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mb-3 line-clamp-2">
                  {preset.description}
                </p>
              </div>

              <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-800/70">
                <button
                  type="button"
                  onClick={() => {
                    applyPreset(preset);
                    onClose();
                  }}
                  className="rounded-md bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/25"
                >
                  Apply Style
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleDuplicate(preset)}
                    title="Duplicate preset"
                    aria-label={`Duplicate ${preset.name}`}
                    className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  {!preset.builtIn && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(preset.id);
                          setNewName(preset.name);
                          setNewDesc(preset.description);
                        }}
                        className="rounded px-1.5 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeUserPreset(preset.id)}
                        title="Delete custom preset"
                        aria-label={`Delete ${preset.name}`}
                        className="rounded p-1.5 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
