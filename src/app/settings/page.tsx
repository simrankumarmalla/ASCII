import type { Metadata } from "next";
import SettingsPageClient from "@/components/pages/SettingsPageClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Settings — Performance, Capabilities & Local Privacy",
  description:
    "Adjust Battery Saver, Balanced, or Ultra Quality rendering modes, reduced-motion preferences, browser capability diagnostics, and optional PBKDF2 local workspace lock.",
  path: "/settings",
});

export default function SettingsPage() {
  return <SettingsPageClient />;
}
