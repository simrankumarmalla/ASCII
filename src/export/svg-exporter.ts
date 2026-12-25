import { FONT_FAMILY_MAP } from "@/core/presets";
import { triggerBlobDownload } from "@/export/txt-exporter";
import { computeRenderCellMetrics } from "@/rendering/glyph-cache";
import type { AsciiGridResult, AsciiSettings, ExportOptions } from "@/types/ascii";
import { escapeXml, sanitizeFilename } from "@/utils/escape";

export function buildAsciiSvgContent(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options?: Partial<ExportOptions>,
): string {
  const fontFamily = options?.fontFamily ?? settings.fontFamily;
  const effectiveSettings = { ...settings, fontFamily };
  const metrics = computeRenderCellMetrics(effectiveSettings, 1);
  const width = options?.customWidth ?? Math.max(1, Math.ceil(grid.columns * metrics.cellWidth));
  const height = options?.customHeight ?? Math.max(1, Math.ceil(grid.rows * metrics.cellHeight));

  const scaleX = width / Math.max(1, grid.columns * metrics.cellWidth);
  const scaleY = height / Math.max(1, grid.rows * metrics.cellHeight);
  const cellW = metrics.cellWidth * scaleX;
  const cellH = metrics.cellHeight * scaleY;
  const fontSize = metrics.fontSizePx * Math.min(scaleX, scaleY);

  const transparent = options?.transparentPng ?? settings.transparentBackground;
  const bgColor = options?.backgroundColor ?? settings.backgroundColor;
  const fontStack = FONT_FAMILY_MAP[fontFamily].cssStack;

  const linesXml: string[] = [];

  for (let row = 0; row < grid.rows; row++) {
    const y = ((row + 0.72) * cellH).toFixed(2);
    const runs: Array<{ x: string; color: string; opacity: string; text: string }> = [];

    let curColor = "";
    let curOpacity = "";
    let curText = "";
    let curStartCol = 0;

    for (let col = 0; col < grid.columns; col++) {
      const idx = row * grid.columns + col;
      const ch = grid.cells[idx] ?? " ";
      const cIdx = idx * 4;
      const aByte = grid.colors[cIdx + 3] ?? 255;

      const r = grid.colors[cIdx] ?? 228;
      const g = grid.colors[cIdx + 1] ?? 228;
      const b = grid.colors[cIdx + 2] ?? 231;
      const color =
        settings.colorMode === "monochrome" && settings.algorithm !== "color"
          ? options?.foregroundColor ?? settings.foregroundColor
          : `rgb(${r},${g},${b})`;
      const opacity = (aByte / 255).toFixed(2);

      if (curText === "") {
        curColor = color;
        curOpacity = opacity;
        curStartCol = col;
        curText = ch;
      } else if (color === curColor && opacity === curOpacity) {
        curText += ch;
      } else {
        if (curText.trim().length > 0) {
          runs.push({
            x: (curStartCol * cellW).toFixed(2),
            color: curColor,
            opacity: curOpacity,
            text: curText,
          });
        }
        curColor = color;
        curOpacity = opacity;
        curStartCol = col;
        curText = ch;
      }
    }

    if (curText.trim().length > 0) {
      runs.push({
        x: (curStartCol * cellW).toFixed(2),
        color: curColor,
        opacity: curOpacity,
        text: curText,
      });
    }

    if (runs.length > 0) {
      const tspans = runs
        .map((run) => {
          const opAttr = run.opacity !== "1.00" ? ` fill-opacity="${run.opacity}"` : "";
          return `<tspan x="${run.x}" fill="${escapeXml(run.color)}"${opAttr}>${escapeXml(run.text)}</tspan>`;
        })
        .join("");
      linesXml.push(`<text y="${y}" xml:space="preserve">${tspans}</text>`);
    }
  }

  const bgRect = transparent
    ? ""
    : `<rect width="100%" height="100%" fill="${escapeXml(bgColor)}" />`;

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    bgRect,
    `<g font-family="${escapeXml(fontStack)}" font-size="${fontSize.toFixed(2)}px" style="white-space:pre">`,
    ...linesXml,
    `</g>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function createAsciiSvgBlob(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options?: Partial<ExportOptions>,
): Blob {
  return new Blob([buildAsciiSvgContent(grid, settings, options)], {
    type: "image/svg+xml;charset=utf-8",
  });
}

export function downloadAsciiSvg(
  grid: AsciiGridResult,
  settings: AsciiSettings,
  options: ExportOptions,
): void {
  const blob = createAsciiSvgBlob(grid, settings, options);
  triggerBlobDownload(blob, `${sanitizeFilename(options.filename)}.svg`);
}
