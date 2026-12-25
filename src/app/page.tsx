"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Cpu,
  Download,
  Film,
  FolderOpen,
  Lock,
  Sparkles,
  Terminal,
} from "lucide-react";
import { PhotoImportZone } from "@/components/upload/PhotoImportZone";
import { useStudio } from "@/context/StudioProvider";
import { convertPixelsToAscii } from "@/core/ascii-engine";
import { BUILT_IN_STYLE_PRESETS, DEFAULT_ASCII_SETTINGS } from "@/core/presets";
import type { StylePreset } from "@/types/ascii";

/**
 * Generates a small deterministic portrait/orb RGBA raster for live engine-rendered style previews.
 */
function buildMiniPreviewSource(w = 64, h = 44): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x / (w - 1)) * 2 - 1;
      const ny = (y / (h - 1)) * 2 - 1;
      const d = Math.hypot(nx * 1.15, ny);
      const highlight = Math.max(0, 1 - Math.hypot(nx + 0.28, ny + 0.3) * 1.5);
      const sphere = d < 0.82 ? Math.sqrt(Math.max(0, 1 - (d / 0.82) ** 2)) : 0.08;
      const rim = d > 0.65 && d < 0.86 ? 0.35 : 0;
      const v = Math.min(1, sphere * 0.72 + highlight * 0.55 + rim);
      const i = (y * w + x) * 4;
      rgba[i] = Math.round(v * 235 + (nx > 0 ? 15 : 40));
      rgba[i + 1] = Math.round(v * 225 + (ny < 0 ? 22 : 8));
      rgba[i + 2] = Math.round(v * 245 + 10);
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

export default function HomePage() {
  const router = useRouter();
  const {
    projects,
    openSavedProject,
    applyPreset,
    loadSample,
    activeImage,
  } = useStudio();

  const stylePreviews = useMemo(() => {
    const w = 64;
    const h = 44;
    const rgba = buildMiniPreviewSource(w, h);
    return BUILT_IN_STYLE_PRESETS.slice(0, 6).map((preset) => {
      const merged = {
        ...DEFAULT_ASCII_SETTINGS,
        ...preset.settings,
        columns: 28,
        autoAspectRatio: true,
      };
      const grid = convertPixelsToAscii({ rgba, width: w, height: h, settings: merged });
      return { preset, grid };
    });
  }, []);

  const handleApplyAndLaunch = async (preset: StylePreset) => {
    if (!activeImage) {
      await loadSample();
    }
    applyPreset(preset);
    router.push("/editor");
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-12">
      {/* Studio Hero + Upload Workspace */}
      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] items-center">
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
            <Terminal className="h-3.5 w-3.5" />
            <span>Client-Side Photo-to-ASCII Engine</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]">
            Transform Images Into ASCII Art.
          </h1>

          <p className="max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
            Convert photographs into precision typographic artwork right inside your browser.
            Powered by Web Workers, 8 conversion algorithms, glyph density calibration,
            portrait landmark enhancement, animated loops, and instant multi-format exports.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/editor"
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-black hover:bg-cyan-400 transition"
            >
              <span>Open ASCII Editor</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/animation"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0d1118] px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-100 hover:border-cyan-500/40 hover:text-cyan-300 transition"
            >
              <Film className="h-4 w-4 text-emerald-400" />
              <span>Animation Studio</span>
            </Link>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#090c11] px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-300 hover:border-slate-600 hover:text-white transition"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Local Gallery</span>
            </Link>
          </div>
        </div>

        <div>
          <PhotoImportZone onImported={() => router.push("/editor")} />
        </div>
      </section>

      {/* Core Capabilities Strip */}
      <section aria-label="Core studio capabilities" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Cpu,
            title: "8 Conversion Engines",
            desc: "Standard, Adaptive, Edge-Aware Sobel, Floyd–Steinberg Dithering, Portrait, Glyph Shape, Color, and High-Detail.",
          },
          {
            icon: Sparkles,
            title: "12 Reveal & 9 Cursor FX",
            desc: "Particle assembly, Matrix rain, decoding, ripple physics, scattering, and fullscreen exhibition view.",
          },
          {
            icon: Download,
            title: "6 Export Formats",
            desc: "Download plain TXT, lossless/transparent PNG, JPG, vector SVG, self-contained HTML, and animated GIF.",
          },
          {
            icon: Lock,
            title: "Private & Local-First",
            desc: "Zero photo uploads. Projects, custom presets, and optional workspace lock stay inside your browser.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-xl border border-slate-800/90 bg-[#0a0d13] p-4 space-y-2"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/25 bg-cyan-500/10 text-cyan-400">
                <Icon className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-semibold text-zinc-100">{item.title}</h2>
              <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Live Style Presets Preview (Genuine Engine Output) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">Live ASCII Style Showcase</h2>
            <p className="text-xs text-slate-400">
              Real character-grid outputs computed directly by the ASCII conversion engine.
            </p>
          </div>
          <Link
            href="/editor"
            className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
          >
            Explore all 15+ styles in Editor →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stylePreviews.map(({ preset, grid }) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => void handleApplyAndLaunch(preset)}
              className="group text-left rounded-xl border border-slate-800 bg-[#090c11] p-3.5 hover:border-cyan-500/45 transition"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-zinc-100 group-hover:text-cyan-300">
                  {preset.name}
                </span>
                <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-400">
                  {preset.settings.algorithm}
                </span>
              </div>
              <pre
                style={{
                  backgroundColor: preset.settings.backgroundColor ?? "#050608",
                  color: preset.settings.foregroundColor ?? "#e4e4e7",
                }}
                className="overflow-hidden rounded-lg border border-slate-800/80 p-2 font-mono-studio text-[8px] leading-[1.05] select-none"
              >
                {grid.text}
              </pre>
              <p className="mt-2 text-[11px] text-slate-400">{preset.description}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Recently Edited Artworks (from IndexedDB) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Recently Edited Artworks</h2>
            <p className="text-xs text-slate-400">
              Locally saved projects persisted in your browser&apos;s IndexedDB.
            </p>
          </div>
          <Link href="/gallery" className="text-xs font-medium text-cyan-400 hover:text-cyan-300">
            Manage Gallery →
          </Link>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#090b10] p-6 text-center text-xs text-slate-400">
            No saved projects yet. Upload a photograph, customize it in the ASCII Editor, and click{" "}
            <strong className="text-zinc-200">Save Project</strong> to store it locally.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {projects.slice(0, 4).map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl border border-slate-800 bg-[#0a0d13] p-3 space-y-2.5"
              >
                {proj.thumbnailDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={proj.thumbnailDataUrl}
                    alt={proj.name}
                    className="h-32 w-full rounded-lg object-cover bg-black border border-slate-800"
                  />
                ) : (
                  <pre className="h-32 overflow-hidden rounded-lg bg-black p-2 font-mono-studio text-[6px] text-slate-300">
                    {proj.asciiTextSnapshot}
                  </pre>
                )}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-xs font-semibold text-zinc-100">{proj.name}</h3>
                    <p className="text-[10px] text-slate-400">
                      {proj.columns}×{proj.rows} · {new Date(proj.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void openSavedProject(proj).then(() => router.push("/editor"));
                    }}
                    className="rounded-md bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/25 shrink-0"
                  >
                    Open
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
