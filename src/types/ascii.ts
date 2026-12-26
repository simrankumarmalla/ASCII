export type ConversionAlgorithm =
  | "standard"
  | "adaptive"
  | "edge-aware"
  | "dithering"
  | "portrait"
  | "glyph"
  | "color"
  | "high-detail";

export type CharacterRampId =
  | "default"
  | "basic"
  | "detailed"
  | "extended"
  | "blocks"
  | "binary"
  | "numeric"
  | "alphabetic"
  | "custom";

export type ColorMode = "monochrome" | "original" | "palette" | "grayscale";

export type FontFamilyId =
  | "jetbrains-mono"
  | "ibm-plex-mono"
  | "fira-code"
  | "space-mono"
  | "courier-new";

export type PerformanceMode = "battery-saver" | "balanced" | "ultra-quality";

export type WorkspaceViewMode = "ascii" | "original" | "split" | "slider";

export type ColorPaletteId =
  | "matrix"
  | "cyberpunk"
  | "amber-crt"
  | "ice-cyan"
  | "sunset"
  | "grayscale"
  | "custom";

export interface CropRect {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  width: number; // normalized 0..1
  height: number; // normalized 0..1
}

export interface ImageTransform {
  rotation: 0 | 90 | 180 | 270;
  fineRotation: number; // -45..45 degrees
  flipH: boolean;
  flipV: boolean;
  crop: CropRect | null;
  resizeMaxDimension: number | null;
  gifFrameIndex: number;
}

export type SkinTonePresetId =
  | "original"
  | "fair"
  | "light"
  | "medium"
  | "tan"
  | "brown"
  | "deep"
  | "custom";

export interface AsciiSettings {
  // Resolution
  columns: number;
  rows: number; // used when autoAspectRatio is false
  autoAspectRatio: boolean;
  aspectRatioCorrection: number; // ~0.52-0.62 depending on font metrics
  cellWidthOverride: number; // 0 = auto from fontSize
  cellHeightOverride: number; // 0 = auto from fontSize

  // Visual adjustments
  brightness: number; // -100..100
  contrast: number; // -100..100
  gamma: number; // 0.2..3.0
  sharpness: number; // 0..100
  saturation: number; // -100..100
  exposure: number; // -2.0..2.0
  noiseReduction: number; // 0..100
  edgeSensitivity: number; // 0..100
  ditheringStrength: number; // 0..100

  // Skin tone customization
  skinTonePreset: SkinTonePresetId;
  skinToneColor: string;
  skinToneStrength: number; // 0..100
  skinToneWarmth: number; // -30..30

  // Character customization
  fontFamily: FontFamilyId;
  fontSize: number; // 6..36 px
  rampId: CharacterRampId;
  customCharset: string;
  characterDensity: number; // -50..50
  letterSpacing: number; // -2..8 px
  lineSpacing: number; // 0.7..2.0 multiplier
  characterOpacity: number; // 0.1..1.0

  // Color
  colorMode: ColorMode;
  foregroundColor: string;
  backgroundColor: string;
  transparentBackground: boolean;
  paletteId: ColorPaletteId;
  customPalette: string[];
  invertColors: boolean;
  preserveTransparency: boolean;

  // Engine & Portrait
  algorithm: ConversionAlgorithm;
  portraitEnhancement: boolean;
  portraitStrength: number; // 0..100
}

export interface NormalizedPoint {
  x: number;
  y: number;
  z?: number;
}

export interface FacialLandmarkRegions {
  leftEye: NormalizedPoint[];
  rightEye: NormalizedPoint[];
  leftEyebrow: NormalizedPoint[];
  rightEyebrow: NormalizedPoint[];
  nose: NormalizedPoint[];
  lips: NormalizedPoint[];
  jawline: NormalizedPoint[];
  forehead: NormalizedPoint[];
  hairline: NormalizedPoint[];
  cheeks: NormalizedPoint[];
}

export interface FacialLandmarksResult {
  source: "mediapipe" | "estimated" | "none";
  faceCount: number;
  confidence: number;
  modelStatus: "ready" | "loading" | "unavailable" | "disabled";
  boundingBox: CropRect | null;
  regions: FacialLandmarkRegions;
  allPoints: NormalizedPoint[];
  message: string;
}

export interface GlyphMetric {
  char: string;
  density: number; // 0..1
  quadrants: [number, number, number, number]; // TL, TR, BL, BR ink coverage
}

export interface AsciiGridResult {
  columns: number;
  rows: number;
  lines: string[];
  text: string;
  cells: string[]; // length = columns * rows
  colors: Uint8ClampedArray; // length = columns * rows * 4 (RGBA per cell)
  luminance: Float32Array; // length = columns * rows (0..1)
  edges: Float32Array; // length = columns * rows (0..1)
  alphaMask: Uint8Array; // length = columns * rows (0..255)
  processingMs: number;
  algorithmUsed: ConversionAlgorithm;
  cellAspectRatio: number;
}

export type RevealMode =
  | "none"
  | "particle-assembly"
  | "random-assembly"
  | "matrix-rain"
  | "digital-decoding"
  | "horizontal-scan"
  | "vertical-scan"
  | "center-expansion"
  | "spiral-formation"
  | "wave-formation"
  | "glitch-reveal"
  | "fade-in"
  | "explosion-reassembly";

export type RevealEasing =
  | "linear"
  | "easeOutCubic"
  | "easeInOutQuad"
  | "easeOutExpo"
  | "spring";

export type RevealDirection = "forward" | "reverse" | "center-out" | "edges-in";

export type MovingFontsStyle = "wave" | "pulse" | "float" | "shimmer";

export interface RevealConfig {
  mode: RevealMode;
  durationMs: number; // 600..8000
  characterSpeed: number; // 0.3..3.0
  particleDensity: number; // 0.2..1.0
  direction: RevealDirection;
  intensity: number; // 0.1..2.0
  delayMs: number; // 0..2000
  easing: RevealEasing;
  backgroundEffect: "none" | "scanlines" | "grid" | "phosphor";
  movingFonts: boolean;
  movingFontsStyle: MovingFontsStyle;
  movingFontsSpeed: number; // 0.3..2.5
}

export type CursorEffectMode =
  | "none"
  | "attraction"
  | "repulsion"
  | "ripple"
  | "scattering"
  | "glow"
  | "magnification"
  | "wave"
  | "explosion";

export interface CursorConfig {
  enabled: boolean;
  mode: CursorEffectMode;
  radius: number; // 40..320 px
  intensity: number; // 0.1..2.0
  speed: number; // 0.2..3.0
  recoveryTimeMs: number; // 150..2500
}

export type WaveStyle =
  | "circular-ripple"
  | "radial-wave"
  | "double-ripple"
  | "concentric"
  | "displacement"
  | "brightness"
  | "distortion"
  | "trail"
  | "scattering";

export interface WaveConfig {
  enabled: boolean;
  style: WaveStyle;
  speed: number; // 0.3..3.0
  radius: number; // 60..420 px
  intensity: number; // 0.2..2.5
  durationMs: number; // 400..4000
  rings: number; // 1..6
  distortion: number; // 0..2.0
  glowIntensity: number; // 0..2.0
  frequency: number; // 0.5..3.5
  trailOnDrag: boolean;
}

export type CharacterMotionMode =
  | "sequential"
  | "randomized"
  | "luminance-preserved"
  | "wave-reactive"
  | "global-flow";

export interface CharacterMotionConfig {
  enabled: boolean;
  playing: boolean;
  mode: CharacterMotionMode;
  speed: number; // 0.2..3.0
  changeFrequency: number; // 0.5..12.0 steps/sec
  intensity: number; // 0.1..1.0
  reactToWave: boolean;
}

export interface FacialAnimationConfig {
  enabled: boolean;
  playing: boolean;
  intensity: number; // 0..2.0
  speed: number; // 0.2..3.0
  eyeBlinking: boolean;
  eyebrowMovement: boolean;
  headMovement: boolean;
  facialExpressions: boolean;
  mouthMovement: boolean;
  breathing: boolean;
  loopDurationSec: number; // 2..12
}

export interface StylePreset {
  id: string;
  name: string;
  description: string;
  category: "classic" | "neon" | "editorial" | "symbolic" | "custom";
  builtIn: boolean;
  previewAccent: string;
  settings: Partial<AsciiSettings>;
}

export interface LoadedImageMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  exifOrientation: number;
  hasAlpha: boolean;
  frameCount: number;
  createdAt: number;
}

export interface ImportedImageItem {
  meta: LoadedImageMeta;
  previewUrl: string;
  blob: Blob;
  imageDataUrl?: string;
  gifFrames?: GifFrameData[];
}

export interface GifFrameData {
  index: number;
  delayMs: number;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export interface SavedProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  settings: AsciiSettings;
  transform: ImageTransform;
  revealConfig: RevealConfig;
  cursorConfig: CursorConfig;
  waveConfig?: WaveConfig;
  characterMotionConfig?: CharacterMotionConfig;
  animationConfig: FacialAnimationConfig;
  imageMeta: LoadedImageMeta | null;
  imageBlob: Blob | null;
  thumbnailDataUrl: string;
  asciiTextSnapshot: string;
  columns: number;
  rows: number;
}

export type ExportFormat = "txt" | "png" | "jpg" | "svg" | "html" | "gif";

export interface ExportOptions {
  format: ExportFormat;
  filename: string;
  scale: number; // 1..4 for PNG/JPG
  jpgQuality: number; // 0.1..1.0
  transparentPng: boolean;
  customWidth: number | null;
  customHeight: number | null;
  foregroundColor: string;
  backgroundColor: string;
  fontFamily: FontFamilyId;
  gifFps: number;
  gifDurationSec: number;
  gifLoop: boolean;
}

export interface AppSettings {
  performanceMode: PerformanceMode;
  enableFacialLandmarks: boolean;
  autoSaveEnabled: boolean;
  reducedMotionOverride: "system" | "reduce" | "allow";
  showPerformanceHud: boolean;
  smoothUiCursor: boolean;
  defaultColumns: number;
  maxUploadMb: number;
}

export interface SecurityLockConfig {
  enabled: boolean;
  saltBase64: string;
  hashBase64: string;
  iterations: number;
  unlockShortcut: string; // e.g. "Alt+L" or "Ctrl+Shift+L"
  autoLockMinutes: number; // 0 = off
  failedAttempts: number;
  lockedUntilTimestamp: number;
}

export interface PerformanceStats {
  conversionMs: number;
  renderMs: number;
  fps: number;
  workerActive: boolean;
  adaptiveScaleFactor: number;
  gridCells: number;
}
