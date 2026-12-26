import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Film,
  FolderOpen,
  Lock,
  Sliders,
  Sparkles,
  Waves,
} from "lucide-react";
import { HomeImportClient } from "@/components/home/HomeImportClient";
import { HomeInteractivePreview } from "@/components/home/HomeInteractivePreview";
import { RecentProjectsSection } from "@/components/home/RecentProjectsSection";
import {
  HOME_HOW_TO_STEPS,
  buildHowToJsonLd,
  buildPageMetadata,
  buildSoftwareAppJsonLd,
} from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "ASCII STUDIO — Free Photo to ASCII Converter & Art Generator",
  description:
    "Convert images to crisp ASCII art online with ASCII Studio — a free, privacy-first Photo to ASCII Converter, ASCII Portrait Generator, and Animated ASCII Art Creator running locally in your browser.",
  path: "/",
  keywords: [
    "ASCII Studio",
    "Photo to ASCII Converter",
    "Image to ASCII Converter Online",
    "Free ASCII Art Generator",
    "ASCII Portrait Generator",
    "Animated ASCII Art",
    "Interactive ASCII Art Creator",
  ],
});

const CAPABILITIES = [
  {
    title: "Photo & Portrait Accuracy",
    description:
      "Eight real pixel-to-ASCII algorithms—including Standard Luminance, Adaptive Contrast, Sobel Edge-Aware contours, Floyd–Steinberg dithering, Glyph shape matching, and optional MediaPipe facial landmark enhancement—preserve recognizable eyes, shadows, and proportions.",
    icon: Sparkles,
  },
  {
    title: "Interactive Waves & Character Motion",
    description:
      "Built as an Interactive ASCII Art Creator: tap or drag anywhere on the canvas to trigger expanding digital ripple waves, and toggle Character Motion to smoothly cycle actual glyphs across your selected or custom character set.",
    icon: Waves,
  },
  {
    title: "Local Processing & Clean Exports",
    description:
      "All conversion runs inside Web Workers and Canvas 2D with zero uploads to external servers. Export watermark-free TXT, PNG, JPG, SVG, self-contained HTML, animated GIF, or batch ZIP archives.",
    icon: Lock,
  },
];

export default function HomePage() {
  const softwareJsonLd = buildSoftwareAppJsonLd();
  const howToJsonLd = buildHowToJsonLd();

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([softwareJsonLd, howToJsonLd]).replaceAll("<", "\\u003c"),
        }}
      />

      {/* Studio Workspace Hero */}
      <section aria-labelledby="hero-heading" className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] items-start">
        <div className="space-y-6 pt-1">
          <div className="space-y-3">
            <h1
              id="hero-heading"
              className="text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.08]"
            >
              Transform Images Into ASCII Art.
            </h1>
            <p className="max-w-xl text-sm sm:text-base text-zinc-400 leading-relaxed">
              ASCII Studio is a free Photo to ASCII Converter and interactive ASCII art creator.
              Upload any photograph to convert portraits, customize character sets, animate text
              glyphs, and export artwork directly in your browser with zero server uploads.
            </p>
          </div>

          <HomeImportClient />

          <nav aria-label="Workspace shortcuts" className="flex flex-wrap items-center gap-4 pt-1 text-xs text-zinc-400">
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
          </nav>
        </div>

        {/* Live Interactive ASCII Stage */}
        <HomeInteractivePreview />
      </section>

      {/* Core Capabilities (static crawlable HTML describing engine & features) */}
      <section aria-labelledby="capabilities-heading" className="space-y-5 border-t border-white/[0.08] pt-10">
        <div className="space-y-1">
          <h2 id="capabilities-heading" className="text-xl font-semibold text-white">
            Browser-First Image to ASCII Converter
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Designed for fast desktop and mobile editing with authentic character-density mapping,
            animated ASCII art playback, and local IndexedDB project management.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {CAPABILITIES.map(({ title, description, icon: Icon }) => (
            <article
              key={title}
              className="rounded-2xl border border-white/[0.08] bg-[#101217] p-4 space-y-2"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Icon className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>{title}</span>
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">{description}</p>
            </article>
          ))}
        </div>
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
          {HOME_HOW_TO_STEPS.map((item) => (
            <article
              key={item.step}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#101217] p-4 space-y-3"
            >
              <div className="space-y-2">
                <span className="block font-mono-studio text-[11px] font-semibold text-cyan-400">
                  STEP {item.step}
                </span>
                <h3 className="text-sm font-semibold text-zinc-100">{item.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{item.summary}</p>
              </div>

              <p className="rounded-xl border border-white/[0.06] bg-[#090a0d] p-2.5 text-[11px] text-zinc-300 leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item.tip}</span>
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Recently Edited Artworks (client IndexedDB hydrated) */}
      <RecentProjectsSection />
    </div>
  );
}
