"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Film,
  FolderOpen,
  Lock,
  Sliders,
} from "lucide-react";
import { HomeInteractivePreview } from "@/components/home/HomeInteractivePreview";
import { PhotoImportZone } from "@/components/upload/PhotoImportZone";
import { useStudio } from "@/context/StudioProvider";

const HOW_TO_STEPS = [
  {
    step: "01",
    title: "Import & Frame Your Photo",
    summary:
      "Drag in a JPG, PNG, WebP, BMP, or GIF (or paste with Ctrl+V). Use Crop / Rotate to frame faces tightly before converting.",
    tip: "Better result: Tightly cropped portraits with clear lighting produce dramatically sharper facial details than wide, distant shots.",
  },
  {
    step: "02",
    title: "Choose Detail & Algorithm",
    summary:
      "Start with a Quick Style, set Columns to 120–180 for crisp balance, and choose the rendering algorithm suited to your subject.",
    tip: "Better result: Use Adaptive Contrast or Portrait Enhancement for faces, Edge-Aware for line art/buildings, and Dithering for retro prints.",
  },
  {
    step: "03",
    title: "Tune Tone & Character Ramp",
    summary:
      "Open the Tone tab to nudge Contrast (+10 to +25) and Sharpness, then pick Detailed 70-Glyph for smooth shading or Minimal for bold silhouettes.",
    tip: "Better result: Dark or flat photos come alive by nudging Exposure (+0.2 EV) and Brightness (+8) before raising Contrast.",
  },
  {
    step: "04",
    title: "Animate, Preview & Export",
    summary:
      "Move your cursor across the canvas for live physics, test reveal animations or Animation Studio, and export to PNG, SVG, HTML, TXT, or GIF.",
    tip: "Better result: Use SVG or 2x–3x PNG for sharp prints and posters, or Transparent PNG for overlays on dark websites.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const { projects, openSavedProject } = useStudio();

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-14">
      {/* Studio Workspace Hero */}
      <section className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] items-start">
        <div className="space-y-6 pt-1">
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.08]">
              Transform Images Into ASCII Art.
            </h1>
            <p className="max-w-xl text-sm sm:text-base text-zinc-400 leading-relaxed">
              Upload any photograph to convert, customize, animate portraits, and export in seconds.
              All image processing happens locally inside your browser.
            </p>
          </div>

          <PhotoImportZone onImported={() => router.push("/editor")} />

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-zinc-400">
            <Link
              href="/editor"
              className="inline-flex items-center gap-1.5 font-medium text-zinc-200 hover:text-white transition"
            >
              <Sliders className="h-3.5 w-3.5 text-cyan-400" />
              <span>ASCII Editor</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
            <Link
              href="/animation"
              className="inline-flex items-center gap-1.5 font-medium text-zinc-200 hover:text-white transition"
            >
              <Film className="h-3.5 w-3.5 text-cyan-400" />
              <span>Animation Studio</span>
            </Link>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-1.5 font-medium text-zinc-200 hover:text-white transition"
            >
              <FolderOpen className="h-3.5 w-3.5 text-cyan-400" />
              <span>Saved Projects</span>
            </Link>
            <a
              href="#how-to-use"
              className="inline-flex items-center gap-1.5 font-medium text-zinc-200 hover:text-white transition"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
              <span>How to Use</span>
            </a>
            <span className="inline-flex items-center gap-1.5 text-zinc-500">
              <Lock className="h-3 w-3" />
              <span>No account or upload required</span>
            </span>
          </div>
        </div>

        {/* Live Interactive ASCII Stage */}
        <HomeInteractivePreview />
      </section>

      {/* How to Use & Best Results Guide */}
      <section
        id="how-to-use"
        aria-labelledby="how-to-use-heading"
        className="space-y-6 border-t border-white/[0.08] pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 id="how-to-use-heading" className="text-xl font-semibold text-white">
              How to Use ASCII STUDIO
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
              Follow these four steps to get crisp, recognizable portraits and clean graphic exports
              with zero lag.
            </p>
          </div>
          <Link
            href="/editor"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-white transition"
          >
            <span>Start Creating</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_TO_STEPS.map((item) => (
            <article
              key={item.step}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#101217] p-4 space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono-studio text-[11px] font-semibold text-cyan-400">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-100">{item.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{item.summary}</p>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#090a0d] p-2.5 text-[11px] text-zinc-300 leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item.tip}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Recently Edited Artworks */}
      {projects.length > 0 && (
        <section className="space-y-4 border-t border-white/[0.07] pt-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Recent Projects</h2>
              <p className="text-xs text-zinc-500">Stored locally in your browser.</p>
            </div>
            <Link href="/gallery" className="text-xs font-medium text-zinc-300 hover:text-white">
              View All →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {projects.slice(0, 4).map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl border border-white/[0.08] bg-[#101217] p-3 space-y-2.5"
              >
                {proj.thumbnailDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={proj.thumbnailDataUrl}
                    alt={proj.name}
                    className="h-32 w-full rounded-lg object-cover bg-black border border-white/[0.06]"
                  />
                ) : (
                  <pre className="h-32 overflow-hidden rounded-lg bg-black p-2 font-mono-studio text-[6px] text-zinc-300">
                    {proj.asciiTextSnapshot}
                  </pre>
                )}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-xs font-medium text-zinc-100">{proj.name}</h3>
                    <p className="text-[11px] text-zinc-500">
                      {proj.columns}×{proj.rows}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void openSavedProject(proj).then(() => router.push("/editor"));
                    }}
                    className="rounded-md border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-zinc-100 hover:bg-white/[0.1] shrink-0"
                  >
                    Open
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
