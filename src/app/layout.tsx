import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/navigation/AppShell";
import { StudioProvider } from "@/context/StudioProvider";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://ascii-studio.vercel.app"),
  title: {
    default: "ASCII STUDIO — Browser-First Photo-to-ASCII Art Converter",
    template: "%s | ASCII STUDIO",
  },
  description:
    "Convert photographs into highly detailed ASCII artwork, animated portraits, interactive cursor canvases, and exportable TXT, PNG, JPG, SVG, HTML, and GIF creations directly in your browser.",
  keywords: [
    "photo to ascii",
    "ascii art converter",
    "ascii portrait animation",
    "browser image processing",
    "ascii svg exporter",
    "ascii gif generator",
  ],
  openGraph: {
    title: "ASCII STUDIO — Transform Images Into ASCII Art",
    description:
      "Professional browser-first Photo-to-ASCII editor with 8 conversion algorithms, 15+ styles, portrait animation, reveal effects, and local IndexedDB projects.",
    type: "website",
    images: ["/icons/og-preview.svg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "ASCII STUDIO — Photo-to-ASCII Workstation",
    description:
      "100% browser-based Photo-to-ASCII conversion with zero server uploads.",
    images: ["/icons/og-preview.svg"],
  },
  icons: {
    icon: "/icons/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050608",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#050608] text-zinc-100 antialiased">
        <StudioProvider>
          <AppShell>{children}</AppShell>
        </StudioProvider>
      </body>
    </html>
  );
}
