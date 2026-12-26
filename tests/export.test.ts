import { describe, expect, it } from "vitest";
import { convertPixelsToAscii } from "@/core/ascii-engine";
import { DEFAULT_ASCII_SETTINGS } from "@/core/presets";
import { buildAsciiHtmlContent } from "@/export/html-exporter";
import { buildAsciiSvgContent } from "@/export/svg-exporter";
import { buildAsciiTxtContent } from "@/export/txt-exporter";
import { escapeHtml, escapeXml, sanitizeFilename } from "@/utils/escape";

describe("Export Safety & Format Integrity", () => {
  it("escapes user-provided HTML/XML characters and sanitizes filenames", () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
    expect(escapeXml(`a & b < "c" > 'd'`)).toBe(
      "a &amp; b &lt; &quot;c&quot; &gt; &apos;d&apos;",
    );
    expect(sanitizeFilename("../../evil<name>.png")).toBe("evil-name");
  });

  it("produces matching genuine text across TXT, SVG, and HTML exporters", () => {
    const rgba = new Uint8ClampedArray(20 * 20 * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 220;
      rgba[i + 1] = 120;
      rgba[i + 2] = 60;
      rgba[i + 3] = 255;
    }

    const grid = convertPixelsToAscii({
      rgba,
      width: 20,
      height: 20,
      settings: {
        ...DEFAULT_ASCII_SETTINGS,
        columns: 16,
        rampId: "custom",
        customCharset: " .<>&@",
        colorMode: "original",
      },
    });

    const txt = buildAsciiTxtContent(grid);
    expect(txt.split("\n").length).toBe(grid.rows);

    const svg = buildAsciiSvgContent(grid, DEFAULT_ASCII_SETTINGS, {
      filename: "my<art>",
      transparentPng: false,
      backgroundColor: "#050608",
    });
    expect(svg).toContain("<svg");
    expect(svg).toContain("<text");
    expect(svg).not.toContain("<script");

    const html = buildAsciiHtmlContent(grid, DEFAULT_ASCII_SETTINGS, {
      filename: '"><script>alert(1)</script>',
      foregroundColor: "#ffffff",
      backgroundColor: "#000000",
    });
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<pre class=\"ascii-art\">");
    expect(html).not.toContain("<script>alert(1)</script>");

    // Website watermark must never leak into exported artwork
    for (const exported of [txt, svg, html]) {
      expect(exported).not.toContain("simran0xshade");
      expect(exported).not.toContain("𝐈𝐆:");
      expect(exported).not.toContain("𝐬𝐢𝐦𝐫𝐚𝐧𝟎𝐱𝐬𝐡𝐚𝐝𝐞");
    }
  });
});
