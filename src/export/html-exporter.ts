import { FONT_FAMILY_MAP } from "@/core/presets";
import { triggerBlobDownload } from "@/export/txt-exporter";
import type { AsciiGridResult, AsciiSettings, ExportOptions } from "@/types/ascii";
import { escapeHtml, sanitizeFilename } from "@/utils/escape";

/**
 * Generate a self-contained HTML5 ASCII artwork document with safely escaped characters and metadata.
 */
export function buildAsciiHtmlContent(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options?: Partial<ExportOptions>,
): string {
  const safeTitle = escapeHtml(sanitizeFilename(options?.filename ?? "ascii-artwork"));
  const fontFamily = options?.fontFamily ?? settings.fontFamily;
  const fontStack = FONT_FAMILY_MAP[fontFamily].cssStack;
  const bgColor = options?.transparentPng
    ? "transparent"
    : options?.backgroundColor ?? settings.backgroundColor;
  const fgColor = options?.foregroundColor ?? settings.foregroundColor;

  const rowHtml: string[] = [];

  for (let row = 0; row < grid.rows; row++) {
    let curColor = "";
    let curText = "";
    const parts: string[] = [];

    for (let col = 0; col < grid.columns; col++) {
      const idx = row * grid.columns + col;
      const ch = grid.cells[idx] ?? " ";
      const cIdx = idx * 4;
      const a = (grid.colors[cIdx + 3] ?? 255) / 255;
      const r = grid.colors[cIdx] ?? 228;
      const g = grid.colors[cIdx + 1] ?? 228;
      const b = grid.colors[cIdx + 2] ?? 231;

      const color =
        a < 0.02
          ? "transparent"
          : settings.colorMode === "monochrome" && settings.algorithm !== "color"
            ? fgColor
            : a >= 0.99
              ? `rgb(${r},${g},${b})`
              : `rgba(${r},${g},${b},${a.toFixed(2)})`;

      if (curText === "") {
        curColor = color;
        curText = ch;
      } else if (color === curColor) {
        curText += ch;
      } else {
        parts.push(`<span style="color:${escapeHtml(curColor)}">${escapeHtml(curText)}</span>`);
        curColor = color;
        curText = ch;
      }
    }

    if (curText.length > 0) {
      parts.push(`<span style="color:${escapeHtml(curColor)}">${escapeHtml(curText)}</span>`);
    }
    rowHtml.push(parts.join(""));
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle} — ASCII STUDIO</title>
<style>
  html, body {
    margin: 0;
    padding: 24px;
    background: ${escapeHtml(bgColor)};
    color: ${escapeHtml(fgColor)};
    display: flex;
    justify-content: center;
    align-items: flex-start;
    min-height: 100vh;
    box-sizing: border-box;
  }
  pre.ascii-art {
    margin: 0;
    font-family: ${escapeHtml(fontStack)};
    font-size: ${settings.fontSize}px;
    line-height: ${settings.lineSpacing};
    letter-spacing: ${settings.letterSpacing}px;
    white-space: pre;
    overflow-x: auto;
  }
</style>
</head>
<body>
<pre class="ascii-art">${rowHtml.join("\n")}</pre>
</body>
</html>`;
}

export function createAsciiHtmlBlob(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options?: Partial<ExportOptions>,
): Blob {
  return new Blob([buildAsciiHtmlContent(grid, settings, options)], {
    type: "text/html;charset=utf-8",
  });
}

export function downloadAsciiHtml(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options: ExportOptions,
): void {
  const blob = createAsciiHtmlBlob(grid, settings, options);
  triggerBlobDownload(blob, `${sanitizeFilename(options.filename)}.html`);
}
