import { decodeGifFrames } from "@/core/gif-decoder";
import type {
  GifFrameData,
  ImageTransform,
  ImportedImageItem,
  LoadedImageMeta,
} from "@/types/ascii";

export const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/bmp",
  "image/x-ms-bmp",
  "image/gif",
]);

export const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "bmp",
  "gif",
]);

export const MAX_IMAGE_DIMENSION = 12000;
export const MAX_PIXEL_COUNT = 64_000_000;

export interface ImageValidationResult {
  valid: boolean;
  detectedType: string;
  error?: string;
}

/**
 * Inspect magic bytes to verify genuine image content regardless of filename spoofing.
 */
export function detectImageSignature(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return "image/bmp";
  }
  return null;
}

/**
 * Parse EXIF Orientation tag (0x0112) from JPEG APP1 segment (returns 1..8, default 1).
 */
export function parseExifOrientation(bytes: Uint8Array): number {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return 1;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;

  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      // APP1 Exif
      const segLength = view.getUint16(offset, false);
      if (offset + segLength > view.byteLength) return 1;
      if (offset + 8 > view.byteLength) return 1;

      const exifHeader = view.getUint32(offset + 2, false);
      if (exifHeader !== 0x45786966) {
        offset += segLength;
        continue;
      }

      const tiffStart = offset + 8;
      if (tiffStart + 8 > view.byteLength) return 1;
      const byteOrder = view.getUint16(tiffStart, false);
      const littleEndian = byteOrder === 0x4949;
      if (!littleEndian && byteOrder !== 0x4d4d) return 1;

      const ifdOffset = view.getUint32(tiffStart + 4, littleEndian);
      const ifdStart = tiffStart + ifdOffset;
      if (ifdStart + 2 > view.byteLength) return 1;

      const entries = view.getUint16(ifdStart, littleEndian);
      for (let i = 0; i < entries; i++) {
        const entryOffset = ifdStart + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) break;
        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag === 0x0112) {
          const val = view.getUint16(entryOffset + 8, littleEndian);
          return val >= 1 && val <= 8 ? val : 1;
        }
      }
      return 1;
    } else if ((marker & 0xff00) !== 0xff00) {
      break;
    } else if (marker === 0xffda || marker === 0xffd9) {
      break;
    } else {
      const segLen = view.getUint16(offset, false);
      if (segLen < 2) break;
      offset += segLen;
    }
  }

  return 1;
}

export async function validateImageFile(
  file: File | Blob,
  filename: string,
  maxSizeMb = 35,
): Promise<ImageValidationResult> {
  if (file.size === 0) {
    return {
      valid: false,
      detectedType: "",
      error: `"${filename}" is empty (0 bytes).`,
    };
  }

  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      detectedType: file.type,
      error: `"${filename}" exceeds the ${maxSizeMb} MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const mimeAllowed = !file.type || SUPPORTED_IMAGE_MIME_TYPES.has(file.type.toLowerCase());
  const extAllowed = !ext || SUPPORTED_IMAGE_EXTENSIONS.has(ext);

  if (!mimeAllowed && !extAllowed) {
    return {
      valid: false,
      detectedType: file.type,
      error: `Unsupported format "${file.type || ext}". Supported formats: JPG, JPEG, PNG, WebP, BMP, and GIF.`,
    };
  }

  const headerSlice = await file.slice(0, 64).arrayBuffer();
  const signature = detectImageSignature(new Uint8Array(headerSlice));
  if (!signature) {
    return {
      valid: false,
      detectedType: file.type || ext,
      error: `"${filename}" does not have a valid JPG, PNG, WebP, BMP, or GIF file header.`,
    };
  }

  return {
    valid: true,
    detectedType: signature,
  };
}

/**
 * Apply EXIF orientation transformation on a 2D canvas context so pixels match visual upright orientation.
 */
function drawWithExifOrientation(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  width: number,
  height: number,
  orientation: number,
): void {
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, width, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, width, height);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, height);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, height, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, height, width);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, width);
      break;
    default:
      break;
  }
  ctx.drawImage(source, 0, 0);
}

/**
 * Decode any validated image file/blob in the browser, normalize EXIF orientation,
 * detect alpha transparency, and extract GIF frames when applicable.
 */
export async function importImageFile(
  file: File | Blob,
  filename = file instanceof File ? file.name : "pasted-image.png",
  maxSizeMb = 35,
): Promise<ImportedImageItem> {
  const validation = await validateImageFile(file, filename, maxSizeMb);
  if (!validation.valid) {
    throw new Error(validation.error ?? "Unsupported or corrupted image.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const exifOrientation =
    validation.detectedType === "image/jpeg" ? parseExifOrientation(bytes) : 1;

  let gifFrames: GifFrameData[] | undefined;
  let width = 0;
  let height = 0;
  let hasAlpha = false;
  let normalizedBlob: Blob = file;

  if (validation.detectedType === "image/gif") {
    try {
      gifFrames = decodeGifFrames(bytes, 60);
      const first = gifFrames[0]!;
      width = first.width;
      height = first.height;
      for (let i = 3; i < first.rgba.length; i += 4) {
        if ((first.rgba[i] ?? 255) < 250) {
          hasAlpha = true;
          break;
        }
      }
    } catch (err) {
      throw new Error(
        `Failed to decode GIF "${filename}": ${err instanceof Error ? err.message : "Corrupted GIF stream"}`,
      );
    }
  } else {
    // Decode via createImageBitmap with explicit 'none' orientation so our EXIF transform applies uniformly without double-rotating
    let bitmap: ImageBitmap | null = null;
    let htmlImg: HTMLImageElement | null = null;
    let rawW = 0;
    let rawH = 0;

    try {
      if (typeof createImageBitmap === "function") {
        bitmap = await createImageBitmap(file, { imageOrientation: "none" });
        rawW = bitmap.width;
        rawH = bitmap.height;
      } else {
        throw new Error("Fallback to Image element");
      }
    } catch {
      // Fallback to HTMLImageElement decoding
      const tempUrl = URL.createObjectURL(file);
      try {
        htmlImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error(`Browser could not decode "${filename}".`));
          img.src = tempUrl;
        });
        rawW = htmlImg.naturalWidth;
        rawH = htmlImg.naturalHeight;
      } finally {
        URL.revokeObjectURL(tempUrl);
      }
    }

    if (rawW <= 0 || rawH <= 0) {
      bitmap?.close();
      throw new Error(`Image "${filename}" decoded with invalid dimensions (${rawW}x${rawH}).`);
    }
    if (rawW > MAX_IMAGE_DIMENSION || rawH > MAX_IMAGE_DIMENSION || rawW * rawH > MAX_PIXEL_COUNT) {
      bitmap?.close();
      throw new Error(
        `Image dimensions (${rawW}x${rawH}) exceed safe browser memory limits (${MAX_IMAGE_DIMENSION}px max edge).`,
      );
    }

    const swapped = exifOrientation >= 5 && exifOrientation <= 8;
    const orientedW = swapped ? rawH : rawW;
    const orientedH = swapped ? rawW : rawH;

    // Limit working raster size to 2400px max edge for snappy memory-safe client editing
    const maxWorkingEdge = 2400;
    const scale =
      Math.max(orientedW, orientedH) > maxWorkingEdge
        ? maxWorkingEdge / Math.max(orientedW, orientedH)
        : 1;
    width = Math.max(1, Math.round(orientedW * scale));
    height = Math.max(1, Math.round(orientedH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = orientedW;
    canvas.height = orientedH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bitmap?.close();
      throw new Error("Could not initialize 2D canvas context while decoding image.");
    }

    const srcObj = bitmap ?? htmlImg!;
    drawWithExifOrientation(ctx, srcObj, rawW, rawH, exifOrientation);
    bitmap?.close();

    // Scale down if oversized
    let finalCanvas = canvas;
    if (scale < 1) {
      finalCanvas = document.createElement("canvas");
      finalCanvas.width = width;
      finalCanvas.height = height;
      const sCtx = finalCanvas.getContext("2d", { willReadFrequently: true });
      if (sCtx) {
        sCtx.imageSmoothingEnabled = true;
        sCtx.imageSmoothingQuality = "high";
        sCtx.drawImage(canvas, 0, 0, width, height);
      }
    }

    // Check alpha presence by sampling every 8th pixel
    const sampleCtx = finalCanvas.getContext("2d", { willReadFrequently: true });
    if (sampleCtx && (validation.detectedType === "image/png" || validation.detectedType === "image/webp")) {
      const px = sampleCtx.getImageData(0, 0, width, height).data;
      for (let i = 3; i < px.length; i += 32) {
        if ((px[i] ?? 255) < 250) {
          hasAlpha = true;
          break;
        }
      }
    }

    if (exifOrientation !== 1 || scale < 1) {
      const blob = await new Promise<Blob | null>((resolve) =>
        finalCanvas.toBlob(resolve, hasAlpha ? "image/png" : "image/jpeg", 0.94),
      );
      if (blob) {
        normalizedBlob = blob;
      }
    }
  }

  const previewUrl =
    gifFrames && gifFrames.length > 0
      ? frameToObjectUrl(gifFrames[0]!)
      : URL.createObjectURL(normalizedBlob);

  const meta: LoadedImageMeta = {
    id: crypto.randomUUID ? crypto.randomUUID() : `img-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: filename,
    mimeType: validation.detectedType,
    sizeBytes: file.size,
    width,
    height,
    exifOrientation,
    hasAlpha,
    frameCount: gifFrames ? gifFrames.length : 1,
    createdAt: Date.now(),
  };

  return {
    meta,
    previewUrl,
    blob: normalizedBlob,
    gifFrames,
  };
}

function frameToObjectUrl(frame: GifFrameData): string {
  const canvas = document.createElement("canvas");
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const imgData = new ImageData(new Uint8ClampedArray(frame.rgba), frame.width, frame.height);
    ctx.putImageData(imgData, 0, 0);
  }
  return canvas.toDataURL("image/png");
}

/**
 * Render an ImportedImageItem + ImageTransform (crop, rotation, fineRotation, flip, resize, gifFrame)
 * into clean RGBA ImageData ready for the ASCII conversion worker.
 */
export async function extractTransformedImageData(
  item: ImportedImageItem,
  transform: ImageTransform,
): Promise<{ rgba: Uint8ClampedArray; width: number; height: number }> {
  let srcCanvas: HTMLCanvasElement;

  if (item.gifFrames && item.gifFrames.length > 0) {
    const frameIdx = Math.min(
      item.gifFrames.length - 1,
      Math.max(0, transform.gifFrameIndex),
    );
    const frame = item.gifFrames[frameIdx]!;
    srcCanvas = document.createElement("canvas");
    srcCanvas.width = frame.width;
    srcCanvas.height = frame.height;
    const ctx = srcCanvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable.");
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(frame.rgba), frame.width, frame.height),
      0,
      0,
    );
  } else {
    const bitmap = await createImageBitmap(item.blob);
    srcCanvas = document.createElement("canvas");
    srcCanvas.width = bitmap.width;
    srcCanvas.height = bitmap.height;
    const ctx = srcCanvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      throw new Error("2D canvas unavailable.");
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
  }

  // 1. Apply normalized crop
  const crop = transform.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const cx = Math.max(0, Math.round(crop.x * srcCanvas.width));
  const cy = Math.max(0, Math.round(crop.y * srcCanvas.height));
  const cw = Math.max(1, Math.min(srcCanvas.width - cx, Math.round(crop.width * srcCanvas.width)));
  const ch = Math.max(1, Math.min(srcCanvas.height - cy, Math.round(crop.height * srcCanvas.height)));

  // 2. Compute rotated dimensions
  const totalRad = ((transform.rotation + transform.fineRotation) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(totalRad));
  const sin = Math.abs(Math.sin(totalRad));
  let outW = Math.max(1, Math.round(cw * cos + ch * sin));
  let outH = Math.max(1, Math.round(cw * sin + ch * cos));

  // 3. Apply optional user resize cap
  if (transform.resizeMaxDimension && Math.max(outW, outH) > transform.resizeMaxDimension) {
    const scale = transform.resizeMaxDimension / Math.max(outW, outH);
    outW = Math.max(1, Math.round(outW * scale));
    outH = Math.max(1, Math.round(outH * scale));
  }

  const dstCanvas = document.createElement("canvas");
  dstCanvas.width = outW;
  dstCanvas.height = outH;
  const dstCtx = dstCanvas.getContext("2d", { willReadFrequently: true });
  if (!dstCtx) throw new Error("Failed to allocate transformed image canvas.");

  dstCtx.imageSmoothingEnabled = true;
  dstCtx.imageSmoothingQuality = "high";
  dstCtx.translate(outW / 2, outH / 2);
  if (transform.flipH) dstCtx.scale(-1, 1);
  if (transform.flipV) dstCtx.scale(1, -1);
  dstCtx.rotate(totalRad);

  const scaleToFit =
    transform.resizeMaxDimension &&
    Math.max(cw * cos + ch * sin, cw * sin + ch * cos) > transform.resizeMaxDimension
      ? transform.resizeMaxDimension / Math.max(cw * cos + ch * sin, cw * sin + ch * cos)
      : 1;

  const drawW = cw * scaleToFit;
  const drawH = ch * scaleToFit;
  dstCtx.drawImage(srcCanvas, cx, cy, cw, ch, -drawW / 2, -drawH / 2, drawW, drawH);

  const imageData = dstCtx.getImageData(0, 0, outW, outH);
  return {
    rgba: new Uint8ClampedArray(imageData.data),
    width: outW,
    height: outH,
  };
}
