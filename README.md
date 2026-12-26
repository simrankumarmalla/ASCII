# ASCII STUDIO

Professional, browser-first Photo-to-ASCII Converter, Portrait Animation Studio, and Multi-Format Exporter built with Next.js App Router, React, TypeScript, Tailwind CSS, Canvas 2D, and Web Workers.

## Key Features

- **100% Browser-First Architecture**: Photographs are decoded, preprocessed, converted into real character grids, animated, and exported locally inside the visitor's browser. No backend database, paid API keys, or image-upload server is required.
- **Complete Photo Import System**: Drag-and-drop, multi-file batch import, clipboard paste (`Ctrl+V`), curated sample assets, interactive crop/rotation/flip/resize, EXIF orientation parsing (`1–8`), transparency preservation, and multi-frame GIF static frame selection. Supports JPG, JPEG, PNG, WebP, BMP, and GIF.
- **Genuine Pixel-to-ASCII Engine (8 Algorithms)**:
  - **A. Standard Luminance Mapping**
  - **B. Adaptive Contrast Mapping** (integral-image local mean/variance normalization)
  - **C. Edge-Aware Contour Mapping** (Sobel gradient magnitude & directional strokes `/ \ | -`)
  - **D. Floyd–Steinberg Dithering** (error diffusion across quantized glyph levels)
  - **E. Portrait Enhancement** (region-weighted micro-contrast around eyes, eyebrows, nose, lips, and jawline)
  - **F. Glyph-Based Shape Mapping** (Canvas-measured ink density & 4-quadrant structural matching)
  - **G. Full Color ASCII** (per-cell source RGB preservation)
  - **H. High-Detail Micro Mapping** (up to 420 columns with unsharp enhancement + quadrant glyph matching)
- **Optional Browser-Side Facial Landmarks**: Integrates `@mediapipe/tasks-vision` (`FaceLandmarker`) with local WASM files served from `/mediapipe/wasm`. Clearly distinguishes real detected 478-point landmarks from estimated fallback anchors and never fabricates faces or forces facial symmetry.
- **15+ Built-in Style Presets + Custom Preset CRUD**: Classic Monochrome, Black on White, White on Black, Original Color ASCII, Matrix Green, Cyberpunk Neon, Retro Terminal, Cinematic Monochrome, Minimalist, High-Detail, Outline, Binary, Numeric, Alphabetic, and Custom Character ASCII.
- **Interactive ASCII Editor**: Original, ASCII, Split, and Before/After Slider views; zoom, pan, fit-to-screen, fullscreen exhibition mode, undo/redo history, real-time debounced Web Worker pipeline, and per-control customization.
- **Animated ASCII Portrait Studio**: Real-time procedural landmark-guided 2D mesh deformation (eye blinking, brow motion, head sway, micro-expressions, optional mouth cadence, and chest breathing) with Play/Pause/Resume/Restart and Animated GIF export.
- **Cinematic Reveal & Interactive Cursor Physics**: 12 reveal algorithms (particle assembly, random assembly, matrix rain, digital decoding, horizontal/vertical scan, center expansion, spiral, wave, glitch, fade-in, explosion reassembly) and 9 pointer physics interactions.
- **Mobile-First Touch Waves & Character Motion**: Unified Pointer Events interaction (`UnifiedPointerController`), object-pooled expanding tap ripples (`WaveEngine`) across 9 wave styles originating at exact pointer coordinates, and 5 **Character Motion** glyph-cycling modes across every character in the selected charset (including custom charsets), paired with a collapsible smartphone bottom-sheet editor, camera photo capture, tab visibility battery pause, and 12-viewport responsiveness (`320px` to `2560px`).
- **6 Export Formats + Batch ZIP**: Plain UTF-8 `.txt`, lossless/transparent `.png`, `.jpg`, vector `.svg`, self-contained `.html`, animated `.gif`, clipboard copy, and `.zip` batch archive.
- **Local Project Management & Privacy Lock**: IndexedDB storage for projects, custom presets, recent images, and autosave crash recovery; `localStorage` for lightweight settings; optional Web Crypto PBKDF2 workspace screen lock.

## Tested & Pinned Stack

| Package | Version | Role |
|---|---|---|
| `next` | `16.5.3` | App Router & static/production build |
| `react` / `react-dom` | `19.3.1` | UI runtime |
| `typescript` | `5.9.3` | Strict TypeScript type checking |
| `tailwindcss` / `@tailwindcss/postcss` | `4.3.5` | Responsive styling system |
| `lucide-react` | `1.96.0` | Minimalist vector icons |
| `@mediapipe/tasks-vision` | `1.5.0` | Optional client-side facial landmark detection |
| `gifenc` | `1.0.3` | Browser animated GIF encoder |
| `omggif` | `1.0.10` | Multi-frame GIF decoder |
| `jszip` | `3.10.2` | Batch ZIP export bundling |
| `vitest` / `jsdom` / `fake-indexeddb` | `5.1.2` / `31.3.0` / `6.2.9` | Unit & storage integration tests |
| `@playwright/test` | `1.66.1` | Headless Chromium E2E & responsive verification |

## Installation & Development

```bash
# 1. Install pinned dependencies (also copies MediaPipe WASM files into public/mediapipe/wasm)
npm install

# 2. Generate curated built-in sample media (optional; already included in public/samples/)
node scripts/generate-samples.mjs

# 3. Start local development server
npm run dev
```

Open `http://localhost:3000`.

### Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Copy MediaPipe WASM assets and build production bundle
- `npm run start` — Serve production build
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run ESLint
- `npm test` — Run Vitest unit & integration suite
- `npm run test:e2e` — Run Playwright Chromium end-to-end verification

## Privacy & Security Architecture

- **Zero Server Uploads**: All core image conversion runs inside the visitor's browser memory and Web Worker.
- **Optional MediaPipe Model Download**: When you explicitly enable MediaPipe Facial Landmark Detection in Engine or Settings, the browser downloads `face_landmarker.task` (~3.8 MB) directly from Google MediaPipe storage (`storage.googleapis.com`). Uploaded photos never leave your device.
- **Local Workspace Lock Notice**: The optional PIN/passcode lock uses Web Crypto PBKDF2 (`SHA-256`, 120,000 iterations) as a local privacy screen overlay. It does not encrypt IndexedDB records against someone with access to your OS user account or browser DevTools.

## Known Limitations & Future Roadmap

- **Procedural Portrait Animation**: Static photographs do not contain hidden 3D geometry or unseen frames; Animation Studio uses smooth 2D landmark-guided mesh warping rather than generative video synthesis.
- **Browser Memory Caps**: Raster exports cap edges at `4096px` and GIF exports cap frame count/width (`<= 45` frames, `<= 1080px`) to prevent browser tab out-of-memory errors.
- **MediaPipe Offline Behavior**: If the visitor is offline or blocks `storage.googleapis.com`, facial landmark detection automatically falls back to standard image conversion or clearly labeled estimated portrait anchors.
- **Modular Future Extensions**: Storage and engine interfaces are isolated so optional cloud authentication/sync (e.g., Supabase) or heavy server-side ML endpoints can be layered later without modifying core browser conversion.

## GitHub & Vercel Deployment

### GitHub Setup

```bash
git init
git add .
git commit -m "feat: implement ASCII STUDIO browser-first photo-to-ASCII application"
git branch -M main
git remote add origin https://github.com/simrankumarmalla/ASCII.git
git push -u origin main
```

### Vercel Deployment

1. Open [Vercel](https://vercel.com/new) and import `simrankumarmalla/ASCII`.
2. Keep the default **Next.js** framework preset (`Build Command: npm run build`, `Output Directory: .next`).
3. **No environment variables are required** for the core application.
4. Click **Deploy** to generate your live production URL and automatic preview deployments for pull requests.
