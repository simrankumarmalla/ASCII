import { FONT_FAMILY_MAP } from "@/core/presets";
import type { AsciiSettings } from "@/types/ascii";

export interface CellMetrics {
  cellWidth: number;
  cellHeight: number;
  fontCss: string;
  fontSizePx: number;
}

const metricsCache = new Map<string, CellMetrics>();

export function computeRenderCellMetrics(
  settings: AsciiSettings,
  zoom = 1,
): CellMetrics {
  const key = `${settings.fontFamily}|${settings.fontSize}|${settings.aspectRatioCorrection}|${settings.cellWidthOverride}|${settings.cellHeightOverride}|${settings.letterSpacing}|${settings.lineSpacing}|${zoom}`;
  const cached = metricsCache.get(key);
  if (cached) return cached;

  const fontSpec = FONT_FAMILY_MAP[settings.fontFamily];
  const fontSizePx = Math.max(4, settings.fontSize * zoom);
  const measuredCharW = fontSizePx * (settings.aspectRatioCorrection || fontSpec.defaultAspectRatio);
  const baseW =
    settings.cellWidthOverride > 0
      ? settings.cellWidthOverride * zoom
      : measuredCharW + settings.letterSpacing * zoom;
  const baseH =
    settings.cellHeightOverride > 0
      ? settings.cellHeightOverride * zoom
      : fontSizePx * settings.lineSpacing;

  const computed: CellMetrics = {
    cellWidth: Math.max(2, baseW),
    cellHeight: Math.max(3, baseH),
    fontCss: `${fontSizePx.toFixed(2)}px ${fontSpec.cssStack}`,
    fontSizePx,
  };

  if (metricsCache.size > 64) {
    metricsCache.clear();
  }
  metricsCache.set(key, computed);
  return computed;
}

export function clearGlyphMetricsCache(): void {
  metricsCache.clear();
}
