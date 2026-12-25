import { FONT_FAMILY_MAP } from "@/core/presets";
import type { AsciiSettings } from "@/types/ascii";

export interface CellMetrics {
  cellWidth: number;
  cellHeight: number;
  fontCss: string;
  fontSizePx: number;
}

export function computeRenderCellMetrics(
  settings: AsciiSettings,
  zoom = 1,
): CellMetrics {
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

  return {
    cellWidth: Math.max(2, baseW),
    cellHeight: Math.max(3, baseH),
    fontCss: `${fontSizePx.toFixed(2)}px ${fontSpec.cssStack}`,
    fontSizePx,
  };
}
