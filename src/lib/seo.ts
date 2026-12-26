import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://ascii-mocha-nu.vercel.app"
).replace(/\/$/, "");

export const SITE_NAME = "ASCII STUDIO";
export const OG_IMAGE_PATH = "/icons/og-preview.svg";

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
}: PageMetadataOptions): Metadata {
  const canonicalPath = path === "" ? "/" : path;
  const absoluteUrl = `${SITE_URL}${canonicalPath}`;

  return {
    title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title,
      description,
      url: absoluteUrl,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_US",
      images: [
        {
          url: OG_IMAGE_PATH,
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — Browser-first Photo-to-ASCII Converter`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
  };
}

export function buildSoftwareAppJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: SITE_URL,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any (Modern Web Browser)",
    browserRequirements: "Requires HTML5 Canvas 2D and JavaScript.",
    description:
      "Free browser-first Photo to ASCII Converter and interactive ASCII art creator. Convert images into detailed ASCII portraits, animate characters with Character Motion and touch ripples, and export to TXT, PNG, JPG, SVG, HTML, or GIF locally without server uploads.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    featureList: [
      "8 local pixel-to-ASCII conversion algorithms",
      "15+ customizable ASCII style presets and custom character ramps",
      "Mobile-first touch-responsive expanding ASCII wave effects",
      "Character Motion animated glyph cycling across selected character sets",
      "Landmark-guided procedural ASCII portrait animation studio",
      "TXT, PNG, JPG, SVG, HTML, animated GIF, and batch ZIP export",
      "IndexedDB local project storage and session recovery",
    ],
  };
}

export interface HowToStepItem {
  step: string;
  title: string;
  summary: string;
  tip: string;
}

export const HOME_HOW_TO_STEPS: HowToStepItem[] = [
  {
    step: "01",
    title: "Import & Frame Your Photo",
    summary:
      "Drag in a JPG, PNG, WebP, BMP, or GIF, capture with your phone camera, or paste with Ctrl+V. Use Crop / Rotate to frame faces tightly before converting.",
    tip: "Better result: Tightly cropped portraits with clear lighting produce sharper facial details than wide, distant shots.",
  },
  {
    step: "02",
    title: "Choose Detail & Algorithm",
    summary:
      "Start with a Quick Style, set Columns to 120–180 for crisp balance, and choose the conversion algorithm suited to your subject.",
    tip: "Better result: Use Adaptive Contrast or Portrait Enhancement for faces, Edge-Aware for line art, and Dithering for retro prints.",
  },
  {
    step: "03",
    title: "Tune Tone & Character Ramp",
    summary:
      "Open the Tone tab to nudge Contrast (+10 to +25), Sharpness, or skin tone balance, then pick Detailed 70-Glyph for smooth shading or custom characters.",
    tip: "Better result: Dark or flat photos come alive by nudging Exposure (+0.2 EV) and Brightness (+8) before raising Contrast.",
  },
  {
    step: "04",
    title: "Animate, Interact & Export",
    summary:
      "Tap or move across the ASCII canvas for expanding waves, enable Character Motion glyph cycling, animate portraits, and export to PNG, SVG, HTML, TXT, or GIF.",
    tip: "Better result: Use SVG or 2x–3x PNG for sharp prints and posters, or Transparent PNG for overlays on dark websites.",
  },
];

export function buildHowToJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Convert a Photo to ASCII Art in ASCII STUDIO",
    description:
      "Step-by-step guide to transforming photographs into high-detail ASCII portraits and interactive animations directly in your browser.",
    totalTime: "PT1M",
    step: HOME_HOW_TO_STEPS.map((item, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: item.title,
      text: `${item.summary} ${item.tip}`,
      url: `${SITE_URL}/#how-to-use`,
    })),
  };
}

