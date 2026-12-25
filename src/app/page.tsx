"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Film, FolderOpen, Lock, Sliders } from "lucide-react";
import { HomeInteractivePreview } from "@/components/home/HomeInteractivePreview";
import { PhotoImportZone } from "@/components/upload/PhotoImportZone";
import { useStudio } from "@/context/StudioProvider";

export default function HomePage() {
  const router = useRouter();
  const { projects, openSavedProject } = useStudio();

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-12">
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
            <span className="inline-flex items-center gap-1.5 text-zinc-500">
              <Lock className="h-3 w-3" />
              <span>No account or upload required</span>
            </span>
          </div>
        </div>

        {/* Live Interactive ASCII Stage */}
        <HomeInteractivePreview />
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

      {/* Quiet Spec Footer */}
      <footer className="grid gap-4 border-t border-white/[0.07] pt-6 sm:grid-cols-3 text-xs text-zinc-400">
        <div>
          <h2 className="font-medium text-zinc-200 mb-1">Real Character Conversion</h2>
          <p className="text-zinc-500 leading-relaxed">
            8 algorithms including adaptive contrast, Sobel outline contours, Floyd–Steinberg
            dithering, and font glyph density matching.
          </p>
        </div>
        <div>
          <h2 className="font-medium text-zinc-200 mb-1">Interactive & Animated</h2>
          <p className="text-zinc-500 leading-relaxed">
            12 character reveal animations, silky cursor physics, fullscreen gallery mode, and a
            dedicated portrait animation studio.
          </p>
        </div>
        <div>
          <h2 className="font-medium text-zinc-200 mb-1">Ready-to-Share Exports</h2>
          <p className="text-zinc-500 leading-relaxed">
            Export plain TXT, lossless or transparent PNG, JPG, vector SVG, self-contained HTML,
            animated GIF, or batch ZIP archives.
          </p>
        </div>
      </footer>
    </div>
  );
}
