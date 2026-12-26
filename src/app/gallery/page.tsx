import type { Metadata } from "next";
import GalleryPageClient from "@/components/pages/GalleryPageClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Local Gallery — Saved ASCII Projects & Custom Presets",
  description:
    "Browse, reopen, duplicate, delete, and export your locally stored ASCII Studio projects, recent photos, and custom style presets using private browser IndexedDB storage.",
  path: "/gallery",
});

export default function GalleryPage() {
  return <GalleryPageClient />;
}
