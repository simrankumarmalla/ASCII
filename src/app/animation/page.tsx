import type { Metadata } from "next";
import AnimationPageClient from "@/components/pages/AnimationPageClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Animation Studio — Animated ASCII Art & Portrait Motion",
  description:
    "Turn static portraits into looping Animated ASCII Art with blinking eyes, eyebrow motion, gentle head sway, breathing effects, and browser-side animated GIF export.",
  path: "/animation",
});

export default function AnimationPage() {
  return <AnimationPageClient />;
}
