import { createAsciiHtmlBlob } from "@/export/html-exporter";
import { createAsciiRasterBlob } from "@/export/image-exporter";
import { createAsciiSvgBlob } from "@/export/svg-exporter";
import { createAsciiTxtBlob, triggerBlobDownload } from "@/export/txt-exporter";
import type { AsciiGridResult, AsciiSettings, ExportOptions } from "@/types/ascii";
import { sanitizeFilename } from "@/utils/escape";

export interface BatchExportItem {
  name: string;
  grid: AsciiGridResult;
}

export async function exportBatchZip(
  items: BatchExportItem[],
  settings: AsciiSettings,
  options: ExportOptions,
  onProgress?: (percent: number) => void,
): Promise<void> {
  if (items.length === 0) {
    throw new Error("No artworks in batch queue to export.");
  }
  if (options.format === "gif") {
    throw new Error("Batch ZIP export supports TXT, PNG, JPG, SVG, and HTML formats.");
  }

  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    const rawBase = sanitizeFilename(item.name, `artwork-${i + 1}`);
    const count = usedNames.get(rawBase) ?? 0;
    usedNames.set(rawBase, count + 1);
    const uniqueBase = count === 0 ? rawBase : `${rawBase}-${count + 1}`;

    let blob: Blob;
    switch (options.format) {
      case "txt":
        blob = createAsciiTxtBlob(item.grid);
        break;
      case "svg":
        blob = createAsciiSvgBlob(item.grid, settings, options);
        break;
      case "html":
        blob = createAsciiHtmlBlob(item.grid, settings, options);
        break;
      case "png":
      case "jpg":
        blob = await createAsciiRasterBlob(item.grid, settings, options);
        break;
    }

    zip.file(`${uniqueBase}.${options.format}`, blob);
    onProgress?.(Math.round(((i + 1) / items.length) * 100));
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  triggerBlobDownload(zipBlob, `${sanitizeFilename(options.filename, "ascii-batch")}.zip`);
}
