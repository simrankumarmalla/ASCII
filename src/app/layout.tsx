import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/navigation/AppShell";
import { StudioProvider } from "@/context/StudioProvider";
import { OG_IMAGE_PATH, SITE_NAME, SITE_URL } from "@/lib/seo";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ASCII STUDIO — Free Photo to ASCII Converter & Art Generator",
    template: "%s | ASCII STUDIO",
  },
  description:
    "Transform photographs into detailed ASCII art, animated portraits, and interactive glyph waves directly in your browser. Zero server uploads — export TXT, PNG, JPG, SVG, HTML, and GIF.",
  keywords: [
    "ASCII Studio",
    "Photo to ASCII Converter",
    "Image to ASCII Converter Online",
    "Free ASCII Art Generator",
    "ASCII Portrait Generator",
    "Animated ASCII Art",
    "Interactive ASCII Art Creator",
  ],
  authors: [{ name: "simran0xshade" }],
  creator: "simran0xshade",
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "ASCII STUDIO — Free Photo to ASCII Converter",
    description:
      "Browser-first Photo to ASCII art editor with 8 conversion algorithms, 15+ styles, Character Motion, touch waves, portrait animation, and local IndexedDB projects.",
    url: SITE_URL,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
    images: [
      {
        url: OG_IMAGE_PATH,
        width: 1200,
        height: 630,
        alt: "ASCII STUDIO — Transform Images Into ASCII Art",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ASCII STUDIO — Photo to ASCII Converter",
    description:
      "100% browser-based Photo to ASCII conversion with zero server uploads.",
    images: [OG_IMAGE_PATH],
  },
  icons: {
    icon: "/icons/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
