import { importImageFile } from "@/core/image-loader";
import type { ImportedImageItem } from "@/types/ascii";

export interface SampleSpec {
  id: string;
  label: string;
  category: string;
  url: string;
  filename: string;
}

export const BUILTIN_SAMPLES: SampleSpec[] = [
  {
    id: "studio-portrait",
    label: "Studio Portrait",
    category: "Portrait",
    url: "/samples/studio-portrait.png",
    filename: "studio-portrait.png",
  },
  {
    id: "neon-cyber-bust",
    label: "Cyber Neon Bust",
    category: "Portrait",
    url: "/samples/cyber-portrait.png",
    filename: "cyber-portrait.png",
  },
  {
    id: "alpine-twilight",
    label: "Alpine Twilight",
    category: "Landscape",
    url: "/samples/alpine-twilight.png",
    filename: "alpine-twilight.png",
  },
  {
    id: "transparent-emblem",
    label: "Transparent Prism",
    category: "Alpha PNG",
    url: "/samples/transparent-prism.png",
    filename: "transparent-prism.png",
  },
  {
    id: "orbital-pulse-gif",
    label: "Animated Orbit GIF",
    category: "Multi-Frame GIF",
    url: "/samples/orbital-pulse.gif",
    filename: "orbital-pulse.gif",
  },
];

export async function loadSampleImage(sample: SampleSpec): Promise<ImportedImageItem> {
  const response = await fetch(sample.url);
  if (!response.ok) {
    throw new Error(`Could not load sample "${sample.label}" (${response.status}).`);
  }
  const blob = await response.blob();
  const file = new File([blob], sample.filename, {
    type: blob.type || (sample.filename.endsWith(".gif") ? "image/gif" : "image/png"),
  });
  return importImageFile(file, sample.filename);
}
