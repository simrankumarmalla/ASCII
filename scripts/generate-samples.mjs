import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import gifenc from "gifenc";
const { applyPalette, GIFEncoder, quantize } = gifenc;

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../public/samples");
mkdirSync(outDir, { recursive: true });

// Minimal standards-compliant RGBA PNG encoder using Node zlib
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    const srcStart = y * width * 4;
    Buffer.from(rgba.buffer, rgba.byteOffset + srcStart, width * 4).copy(
      raw,
      y * stride + 1,
    );
  }
  const compressed = deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function paintPortrait(width, height, cyber = false) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1);
      const cx = nx - 0.5;
      const cy = ny - 0.42;

      // Studio backdrop vignette
      const bgGlow = Math.exp(-(cx * cx * 3.5 + (ny - 0.4) ** 2 * 2.5));
      let r = cyber ? 12 + bgGlow * 28 : 16 + bgGlow * 38;
      let g = cyber ? 16 + bgGlow * 55 : 18 + bgGlow * 40;
      let b = cyber ? 32 + bgGlow * 95 : 24 + bgGlow * 48;

      // Shoulders & torso silhouette
      const shoulderMask = smoothstep(0.45, 0.41, Math.hypot(cx * 0.9, (ny - 0.94) * 1.1));
      // Neck
      const neckMask =
        ny > 0.54 && ny < 0.78
          ? smoothstep(0.11, 0.085, Math.abs(cx))
          : 0;
      // Head oval
      const headDist = Math.hypot(cx / 0.21, cy / 0.24);
      const headMask = smoothstep(1.03, 0.96, headDist);

      // Hair crown
      const hairDist = Math.hypot(cx / 0.235, (ny - 0.36) / 0.25);
      const hairMask =
        ny < 0.48 ? smoothstep(1.03, 0.95, hairDist) * (1 - headMask * 0.65) : 0;

      const skinMask = clamp(Math.max(headMask, neckMask * 0.95), 0, 1);

      if (shoulderMask > 0.01) {
        const lapel = smoothstep(0.12, 0.02, Math.abs(cx) - (ny - 0.7) * 0.35);
        const shade = 0.26 + (1 - Math.abs(cx) * 1.8) * 0.22 - lapel * 0.08;
        const sr = cyber ? shade * 60 : shade * 150;
        const sg = cyber ? shade * 195 : shade * 160;
        const sb = cyber ? shade * 235 : shade * 185;
        r = r * (1 - shoulderMask) + sr * shoulderMask;
        g = g * (1 - shoulderMask) + sg * shoulderMask;
        b = b * (1 - shoulderMask) + sb * shoulderMask;
      }

      if (hairMask > 0.01) {
        const strand = Math.sin(nx * 140 + ny * 35) * 0.05;
        const hr = (cyber ? 32 : 42) + strand * 120;
        const hg = (cyber ? 28 : 34) + strand * 90;
        const hb = (cyber ? 64 : 38) + strand * 110;
        r = r * (1 - hairMask) + hr * hairMask;
        g = g * (1 - hairMask) + hg * hairMask;
        b = b * (1 - hairMask) + hb * hairMask;
      }

      if (skinMask > 0.01) {
        // 3D sphere normal shading for cheekbones, nose bridge, brow ridge
        const nxFace = clamp(cx / 0.21, -1, 1);
        const nyFace = clamp(cy / 0.24, -1, 1);
        const nzFace = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, nxFace * nxFace + nyFace * nyFace)));

        // Key light top-left, rim light right
        const keyLight = clamp(nxFace * -0.45 + nyFace * -0.35 + nzFace * 0.82, 0.1, 1);
        const rimRight = smoothstep(0.4, 0.95, nxFace) * 0.65;

        // Nose bridge highlight & nostrils shadow
        const noseBridge = Math.exp(-((cx / 0.025) ** 2 + ((ny - 0.43) / 0.08) ** 2)) * 0.28;
        const noseShadow = Math.exp(-(((cx - 0.028) / 0.028) ** 2 + ((ny - 0.48) / 0.025) ** 2)) * 0.24;

        // Eye sockets, irises, pupils
        let eyeShade = 0;
        let eyeWhite = 0;
        for (const ex of [-0.075, 0.075]) {
          const dx = (cx - ex) / 0.036;
          const dy = (ny - 0.39) / 0.019;
          const dEye = Math.hypot(dx, dy);
          if (dEye < 1.3) {
            eyeShade += smoothstep(1.3, 0.7, dEye) * 0.32;
          }
          if (dEye < 0.88) {
            eyeWhite = Math.max(eyeWhite, smoothstep(0.88, 0.62, dEye));
            const irisD = Math.hypot((cx - ex) / 0.014, (ny - 0.39) / 0.014);
            if (irisD < 1.0) {
              eyeWhite *= smoothstep(0.35, 0.95, irisD) * 0.35;
            }
          }
          // Eyebrow arc
          const browY = 0.348 - Math.cos((cx - ex) * 32) * 0.008;
          const browD = Math.hypot((cx - ex) / 0.044, (ny - browY) / 0.009);
          if (browD < 1.0) {
            eyeShade += smoothstep(1.0, 0.3, browD) * 0.55;
          }
        }

        // Lips
        const lipUpper = Math.exp(-((cx / 0.062) ** 2 + ((ny - 0.535) / 0.013) ** 2));
        const lipLower = Math.exp(-((cx / 0.052) ** 2 + ((ny - 0.555) / 0.016) ** 2));
        const lipLine = Math.exp(-((cx / 0.06) ** 2 + ((ny - 0.545) / 0.004) ** 2));
        const lipStrength = clamp((lipUpper + lipLower) * 0.7, 0, 1);

        let baseLum = clamp(keyLight * 0.88 + noseBridge - noseShadow - eyeShade * 0.55, 0.08, 0.98);
        baseLum = baseLum * (1 - eyeWhite) + 0.95 * eyeWhite;

        let sr = cyber ? baseLum * 205 + rimRight * 220 : baseLum * 238 + rimRight * 75;
        let sg = cyber ? baseLum * 190 + rimRight * 90 : baseLum * 202 + rimRight * 110;
        let sb = cyber ? baseLum * 245 + rimRight * 255 : baseLum * 184 + rimRight * 145;

        if (lipStrength > 0.05) {
          sr = sr * (1 - lipStrength * 0.45) + (cyber ? 230 : 185) * (lipStrength * 0.45);
          sg = sg * (1 - lipStrength * 0.65) + (cyber ? 65 : 88) * (lipStrength * 0.65);
          sb = sb * (1 - lipStrength * 0.55) + (cyber ? 160 : 95) * (lipStrength * 0.55);
          sr *= 1 - lipLine * 0.45;
          sg *= 1 - lipLine * 0.55;
          sb *= 1 - lipLine * 0.55;
        }

        r = r * (1 - skinMask) + sr * skinMask;
        g = g * (1 - skinMask) + sg * skinMask;
        b = b * (1 - skinMask) + sb * skinMask;
      }

      const i = (y * width + x) * 4;
      rgba[i] = clamp(Math.round(r), 0, 255);
      rgba[i + 1] = clamp(Math.round(g), 0, 255);
      rgba[i + 2] = clamp(Math.round(b), 0, 255);
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

function paintAlpineTwilight(width, height) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1);
      // Twilight sky gradient
      let r = 12 + (1 - ny) * 14 + Math.exp(-(((ny - 0.56) * 5) ** 2)) * 130;
      let g = 18 + (1 - ny) * 32 + Math.exp(-(((ny - 0.58) * 5) ** 2)) * 75;
      let b = 38 + (1 - ny) * 85 + Math.exp(-(((ny - 0.54) * 5) ** 2)) * 95;

      // Moon / Sun disk
      const sunD = Math.hypot((nx - 0.62) * (width / height), ny - 0.34);
      const sunGlow = Math.exp(-sunD * 8) * 0.9 + smoothstep(0.085, 0.068, sunD);
      r += sunGlow * 210;
      g += sunGlow * 220;
      b += sunGlow * 240;

      // Distant & foreground mountain ridges
      const ridge1 = 0.44 - Math.abs(Math.sin(nx * 5.2 + 0.6)) * 0.14 - Math.sin(nx * 17) * 0.02;
      const ridge2 = 0.54 - Math.abs(Math.cos(nx * 7.8 - 0.4)) * 0.13 - Math.cos(nx * 23) * 0.015;
      const lakeY = 0.64;

      if (ny > ridge1 && ny <= lakeY) {
        const shade = ny > ridge2 ? 0.15 : 0.34;
        const snow = Math.max(0, 1 - (ny - ridge1) * 16) * (nx > 0.45 ? 0.55 : 0.25);
        r = 25 * shade + snow * 210;
        g = 38 * shade + snow * 225;
        b = 64 * shade + snow * 245;
      } else if (ny > lakeY) {
        // Water reflection ripples
        const reflY = lakeY - (ny - lakeY) * 0.92;
        const ripple = Math.sin(ny * 190 + Math.sin(nx * 35) * 2) * 0.14;
        const sunPath = Math.exp(-Math.abs(nx - 0.62) * 12) * (0.65 + ripple);
        r = 16 + sunPath * 185 + (reflY < ridge2 ? 8 : 0);
        g = 28 + sunPath * 205;
        b = 54 + sunPath * 235;
      }

      const i = (y * width + x) * 4;
      rgba[i] = clamp(Math.round(r), 0, 255);
      rgba[i + 1] = clamp(Math.round(g), 0, 255);
      rgba[i + 2] = clamp(Math.round(b), 0, 255);
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

function paintTransparentPrism(width, height) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const ny = (y / (height - 1)) * 2 - 1;
    for (let x = 0; x < width; x++) {
      const nx = (x / (width - 1)) * 2 - 1;
      // Diamond prism + outer orbital ring with true alpha=0 background
      const diamond = Math.abs(nx) * 0.95 + Math.abs(ny) * 0.85;
      const ringD = Math.abs(Math.hypot(nx, ny) - 0.78);
      const inDiamond = diamond < 0.62;
      const inRing = ringD < 0.045;

      const i = (y * width + x) * 4;
      if (!inDiamond && !inRing) {
        rgba[i] = 0;
        rgba[i + 1] = 0;
        rgba[i + 2] = 0;
        rgba[i + 3] = 0;
        continue;
      }

      if (inDiamond) {
        const facet = nx < 0 ? (ny < 0 ? 0.95 : 0.72) : ny < 0 ? 0.82 : 0.55;
        rgba[i] = clamp(Math.round(facet * 60 + Math.abs(ny) * 140), 0, 255);
        rgba[i + 1] = clamp(Math.round(facet * 225), 0, 255);
        rgba[i + 2] = clamp(Math.round(facet * 255), 0, 255);
        rgba[i + 3] = Math.round(smoothstep(0.62, 0.58, diamond) * 255);
      } else {
        const alpha = smoothstep(0.045, 0.02, ringD);
        rgba[i] = 74;
        rgba[i + 1] = 222;
        rgba[i + 2] = 128;
        rgba[i + 3] = Math.round(alpha * 255);
      }
    }
  }
  return rgba;
}

function writeAnimatedOrbitGif(outPath) {
  const w = 220;
  const h = 220;
  const encoder = GIFEncoder();
  const totalFrames = 10;

  for (let f = 0; f < totalFrames; f++) {
    const angle = (f / totalFrames) * Math.PI * 2;
    const ox = Math.cos(angle) * 0.48;
    const oy = Math.sin(angle) * 0.48;
    const rgba = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
      const ny = (y / (h - 1)) * 2 - 1;
      for (let x = 0; x < w; x++) {
        const nx = (x / (w - 1)) * 2 - 1;
        const ring = Math.exp(-Math.abs(Math.hypot(nx, ny) - 0.48) * 18);
        const orb = Math.exp(-Math.hypot(nx - ox, ny - oy) * 9);
        const core = Math.exp(-Math.hypot(nx, ny) * 6);
        const i = (y * w + x) * 4;
        rgba[i] = clamp(Math.round(8 + core * 60 + orb * 230), 0, 255);
        rgba[i + 1] = clamp(Math.round(10 + ring * 180 + core * 200 + orb * 160), 0, 255);
        rgba[i + 2] = clamp(Math.round(18 + ring * 230 + core * 255 + orb * 90), 0, 255);
        rgba[i + 3] = 255;
      }
    }

    const palette = quantize(rgba, 64);
    const indexed = applyPalette(rgba, palette);
    encoder.writeFrame(indexed, w, h, {
      palette,
      delay: 90,
      repeat: f === 0 ? 0 : undefined,
    });
  }
  encoder.finish();
  writeFileSync(outPath, Buffer.from(encoder.bytes()));
}

writeFileSync(
  resolve(outDir, "studio-portrait.png"),
  encodePngRgba(560, 700, paintPortrait(560, 700, false)),
);
writeFileSync(
  resolve(outDir, "cyber-portrait.png"),
  encodePngRgba(560, 700, paintPortrait(560, 700, true)),
);
writeFileSync(
  resolve(outDir, "alpine-twilight.png"),
  encodePngRgba(800, 500, paintAlpineTwilight(800, 500)),
);
writeFileSync(
  resolve(outDir, "transparent-prism.png"),
  encodePngRgba(512, 512, paintTransparentPrism(512, 512)),
);
writeAnimatedOrbitGif(resolve(outDir, "orbital-pulse.gif"));

console.log("[ascii-studio] Generated 5 sample media assets in public/samples/");
