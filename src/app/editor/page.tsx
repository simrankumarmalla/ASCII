import type { Metadata } from "next";
import EditorPageClient from "@/components/pages/EditorPageClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "ASCII Editor — Photo to ASCII Converter & Wave Studio",
  description:
    "Edit resolution, 8 ASCII conversion algorithms, custom character sets, skin tones, Character Motion glyph cycling, touch waves, reveal effects, and export to TXT, PNG, JPG, SVG, HTML, or GIF locally.",
  path: "/editor",
});

export default function EditorPage() {
  return <EditorPageClient />;
}
