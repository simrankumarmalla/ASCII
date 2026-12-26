"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStudio } from "@/context/StudioProvider";

export function RecentProjectsSection() {
  const router = useRouter();
  const { projects, openSavedProject } = useStudio();

  if (projects.length === 0) return null;

  return (
    <section
      aria-labelledby="recent-projects-heading"
      className="space-y-4 border-t border-white/[0.07] pt-8"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 id="recent-projects-heading" className="text-base font-semibold text-white">
            Recent Projects
          </h2>
          <p className="text-xs text-zinc-500">Stored locally in your browser.</p>
        </div>
        <Link href="/gallery" className="text-xs font-medium text-zinc-300 hover:text-white">
          View All →
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {projects.slice(0, 4).map((proj) => (
          <article
            key={proj.id}
            className="rounded-xl border border-white/[0.08] bg-[#101217] p-3 space-y-2.5"
          >
            {proj.thumbnailDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={proj.thumbnailDataUrl}
                alt={`ASCII preview thumbnail of ${proj.name}`}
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
          </article>
        ))}
      </div>
    </section>
  );
}
