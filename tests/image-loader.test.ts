import { describe, expect, it } from "vitest";
import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { decodeGifFrames } from "@/core/gif-decoder";
import {
  detectImageSignature,
  parseExifOrientation,
  validateImageFile,
} from "@/core/image-loader";

describe("Image Validation, EXIF Orientation & GIF Decoding", () => {
  it("recognizes valid magic byte signatures and rejects spoofed files", () => {
    expect(detectImageSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("image/jpeg");
    expect(detectImageSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe("image/png");
    expect(detectImageSignature(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]))).toBe("image/gif");
    expect(detectImageSignature(new Uint8Array([0x42, 0x4d, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("image/bmp");
    expect(detectImageSignature(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
    expect(detectImageSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
  });

  it("rejects empty files, oversized files, and fake PNGs", async () => {
    const emptyBlob = new Blob([], { type: "image/png" });
    const emptyCheck = await validateImageFile(emptyBlob, "empty.png");
    expect(emptyCheck.valid).toBe(false);

    const fakePng = new Blob(["not actually a png file"], { type: "image/png" });
    const fakeCheck = await validateImageFile(fakePng, "fake.png");
    expect(fakeCheck.valid).toBe(false);
    expect(fakeCheck.error).toContain("valid");

    const bigBlob = new Blob([new Uint8Array(1024 * 1024 * 3)], { type: "image/png" });
    const sizeCheck = await validateImageFile(bigBlob, "large.png", 2);
    expect(sizeCheck.valid).toBe(false);
    expect(sizeCheck.error).toContain("exceeds");
  });

  it("parses JPEG EXIF Orientation tag 0x0112 accurately", () => {
    // Minimal JPEG with APP1 Exif header (Big Endian MM, 1 IFD entry: tag=0x0112, value=6)
    const jpeg = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xe1, // APP1
      0x00, 0x20, // length 32
      0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
      0x4d, 0x4d, // Big-endian "MM"
      0x00, 0x2a, // TIFF magic 42
      0x00, 0x00, 0x00, 0x08, // IFD0 offset = 8
      0x00, 0x01, // 1 entry
      0x01, 0x12, // Tag Orientation
      0x00, 0x03, // SHORT
      0x00, 0x00, 0x00, 0x01, // Count 1
      0x00, 0x06, 0x00, 0x00, // Value = 6 (Rotate 90 CW)
      0xff, 0xd9, // EOI
    ]);
    expect(parseExifOrientation(jpeg)).toBe(6);
  });

  it("decodes multi-frame GIF buffers cleanly for static frame selection", () => {
    const encoder = GIFEncoder();
    const w = 16;
    const h = 16;
    for (let f = 0; f < 3; f++) {
      const rgba = new Uint8ClampedArray(w * h * 4);
      rgba.fill(f * 80 + 40);
      for (let p = 3; p < rgba.length; p += 4) rgba[p] = 255;
      const pal = quantize(rgba, 16);
      const idx = applyPalette(rgba, pal);
      encoder.writeFrame(idx, w, h, { palette: pal, delay: 100 });
    }
    encoder.finish();
    const frames = decodeGifFrames(encoder.bytes());
    expect(frames.length).toBe(3);
    expect(frames[0]?.width).toBe(16);
    expect(frames[2]?.rgba.length).toBe(16 * 16 * 4);
  });
});
