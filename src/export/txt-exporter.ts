import type { AsciiGridResult } from "@/types/ascii";
import { sanitizeFilename } from "@/utils/escape";

export function buildAsciiTxtContent(grid: AsciiGridResult): string {
  return grid.lines.join("\n");
}

export function createAsciiTxtBlob(grid: AsciiGridResult): Blob {
  return new Blob([buildAsciiTxtContent(grid)], {
    type: "text/plain;charset=utf-8",
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadAsciiTxt(grid: AsciiGridResult, filename: string): void {
  const blob = createAsciiTxtBlob(grid);
  triggerBlobDownload(blob, `${sanitizeFilename(filename)}.txt`);
}
