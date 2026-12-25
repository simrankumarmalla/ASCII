import type {
  FacialLandmarkRegions,
  FacialLandmarksResult,
  NormalizedPoint,
} from "@/types/ascii";

const MEDIAPIPE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

// Canonical MediaPipe Face Mesh 478-point landmark indices per region
const REGION_INDICES = {
  leftEye: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 468],
  rightEye: [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398, 473],
  leftEyebrow: [46, 53, 52, 65, 55, 70, 63, 105, 66, 107],
  rightEyebrow: [276, 283, 282, 295, 285, 300, 293, 334, 296, 336],
  nose: [168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 98, 327],
  lips: [
    61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 185, 40, 39, 37, 0, 267, 269, 270, 409,
    78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308,
  ],
  jawline: [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
    152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
  ],
  forehead: [10, 67, 69, 108, 151, 337, 299, 297],
  hairline: [10, 109, 67, 103, 54, 21, 338, 297, 332, 284, 251],
  cheeks: [116, 123, 147, 187, 205, 50, 345, 352, 376, 411, 425, 280],
};

function emptyRegions(): FacialLandmarkRegions {
  return {
    leftEye: [],
    rightEye: [],
    leftEyebrow: [],
    rightEyebrow: [],
    nose: [],
    lips: [],
    jawline: [],
    forehead: [],
    hairline: [],
    cheeks: [],
  };
}

export function createEmptyLandmarksResult(
  modelStatus: FacialLandmarksResult["modelStatus"] = "disabled",
  message = "Facial landmark detection is disabled; using standard pixel-to-ASCII conversion.",
): FacialLandmarksResult {
  return {
    source: "none",
    faceCount: 0,
    confidence: 0,
    modelStatus,
    boundingBox: null,
    regions: emptyRegions(),
    allPoints: [],
    message,
  };
}

/**
 * Fallback portrait geometry estimate based on portrait composition heuristics when MediaPipe
 * is disabled, offline, or unable to confirm landmarks. Explicitly tagged source='estimated'.
 */
export function estimatePortraitLandmarks(
  rgba?: Uint8ClampedArray,
  width?: number,
  height?: number,
  reason = "Estimated portrait proportions (MediaPipe landmarks unavailable or no face matched).",
): FacialLandmarksResult {
  // Find brightness/skin centroid in upper-middle frame to center estimated anchors accurately
  let cx = 0.5;
  let cy = 0.44;

  if (rgba && width && height && width > 8 && height > 8) {
    let weightSum = 0;
    let wx = 0;
    let wy = 0;
    const step = Math.max(2, Math.floor(Math.min(width, height) / 48));
    for (let y = Math.floor(height * 0.12); y < Math.floor(height * 0.72); y += step) {
      for (let x = Math.floor(width * 0.2); x < Math.floor(width * 0.8); x += step) {
        const idx = (y * width + x) * 4;
        const r = rgba[idx] ?? 0;
        const g = rgba[idx + 1] ?? 0;
        const b = rgba[idx + 2] ?? 0;
        const a = rgba[idx + 3] ?? 255;
        if (a < 20) continue;
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const skinBias = r > g && g >= b * 0.85 ? 1.35 : 0.7;
        const w = (0.25 + lum * 0.75) * skinBias;
        wx += (x / width) * w;
        wy += (y / height) * w;
        weightSum += w;
      }
    }
    if (weightSum > 0.001) {
      cx = Math.min(0.68, Math.max(0.32, wx / weightSum));
      cy = Math.min(0.56, Math.max(0.28, wy / weightSum));
    }
  }

  const regions: FacialLandmarkRegions = {
    leftEye: [
      { x: cx - 0.1, y: cy - 0.04 },
      { x: cx - 0.075, y: cy - 0.044 },
      { x: cx - 0.05, y: cy - 0.04 },
      { x: cx - 0.075, y: cy - 0.036 },
    ],
    rightEye: [
      { x: cx + 0.05, y: cy - 0.04 },
      { x: cx + 0.075, y: cy - 0.044 },
      { x: cx + 0.1, y: cy - 0.04 },
      { x: cx + 0.075, y: cy - 0.036 },
    ],
    leftEyebrow: [
      { x: cx - 0.11, y: cy - 0.075 },
      { x: cx - 0.075, y: cy - 0.082 },
      { x: cx - 0.042, y: cy - 0.074 },
    ],
    rightEyebrow: [
      { x: cx + 0.042, y: cy - 0.074 },
      { x: cx + 0.075, y: cy - 0.082 },
      { x: cx + 0.11, y: cy - 0.075 },
    ],
    nose: [
      { x: cx, y: cy - 0.03 },
      { x: cx, y: cy + 0.01 },
      { x: cx - 0.025, y: cy + 0.035 },
      { x: cx, y: cy + 0.042 },
      { x: cx + 0.025, y: cy + 0.035 },
    ],
    lips: [
      { x: cx - 0.055, y: cy + 0.105 },
      { x: cx, y: cy + 0.095 },
      { x: cx + 0.055, y: cy + 0.105 },
      { x: cx, y: cy + 0.122 },
    ],
    jawline: [
      { x: cx - 0.17, y: cy - 0.02 },
      { x: cx - 0.14, y: cy + 0.11 },
      { x: cx - 0.07, y: cy + 0.19 },
      { x: cx, y: cy + 0.22 },
      { x: cx + 0.07, y: cy + 0.19 },
      { x: cx + 0.14, y: cy + 0.11 },
      { x: cx + 0.17, y: cy - 0.02 },
    ],
    forehead: [
      { x: cx - 0.1, y: cy - 0.14 },
      { x: cx, y: cy - 0.16 },
      { x: cx + 0.1, y: cy - 0.14 },
    ],
    hairline: [
      { x: cx - 0.14, y: cy - 0.17 },
      { x: cx, y: cy - 0.21 },
      { x: cx + 0.14, y: cy - 0.17 },
    ],
    cheeks: [
      { x: cx - 0.11, y: cy + 0.04 },
      { x: cx + 0.11, y: cy + 0.04 },
    ],
  };

  const allPoints = Object.values(regions).flat();

  return {
    source: "estimated",
    faceCount: 1,
    confidence: 0.35,
    modelStatus: "unavailable",
    boundingBox: {
      x: Math.max(0, cx - 0.2),
      y: Math.max(0, cy - 0.23),
      width: 0.4,
      height: 0.48,
    },
    regions,
    allPoints,
    message: reason,
  };
}

let landmarkerInstance: unknown | null = null;
let landmarkerInitPromise: Promise<unknown | null> | null = null;

async function getOrInitFaceLandmarker(): Promise<unknown | null> {
  if (landmarkerInstance) return landmarkerInstance;
  if (landmarkerInitPromise) return landmarkerInitPromise;

  landmarkerInitPromise = (async () => {
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
      const detector = await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: MEDIAPIPE_MODEL_URL,
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        numFaces: 3,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
      landmarkerInstance = detector;
      return detector;
    } catch {
      landmarkerInitPromise = null;
      return null;
    }
  })();

  return landmarkerInitPromise;
}

/**
 * Run browser-side MediaPipe FaceLandmarker detection.
 * Discloses optional one-time model fetch from Google MediaPipe storage and gracefully falls back
 * if offline, blocked, or no face is detected.
 */
export async function detectFacialLandmarks(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: { allowNetworkModel: boolean; fallbackToEstimate?: boolean },
): Promise<FacialLandmarksResult> {
  if (!options.allowNetworkModel) {
    if (options.fallbackToEstimate) {
      return estimatePortraitLandmarks(
        rgba,
        width,
        height,
        "Using estimated portrait anchors (MediaPipe model download disabled in Settings).",
      );
    }
    return createEmptyLandmarksResult(
      "disabled",
      "MediaPipe model download is disabled. Enable it to detect actual 478-point facial landmarks.",
    );
  }

  if (typeof document === "undefined") {
    return createEmptyLandmarksResult("unavailable", "Browser DOM unavailable for landmark detection.");
  }

  const detector = (await getOrInitFaceLandmarker()) as {
    detect: (img: HTMLCanvasElement) => {
      faceLandmarks?: Array<Array<{ x: number; y: number; z?: number }>>;
    };
  } | null;

  if (!detector) {
    if (options.fallbackToEstimate) {
      return estimatePortraitLandmarks(
        rgba,
        width,
        height,
        "MediaPipe Face Landmarker model unavailable (offline/blocked); showing clearly labeled estimated regions.",
      );
    }
    return createEmptyLandmarksResult(
      "unavailable",
      "MediaPipe Face Landmarker could not load (offline or blocked). Standard conversion remains active.",
    );
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return createEmptyLandmarksResult("unavailable", "Canvas unavailable for landmark detection.");
    }
    ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);

    const output = detector.detect(canvas);
    const faces = output.faceLandmarks ?? [];
    if (faces.length === 0 || !faces[0] || faces[0].length === 0) {
      return {
        source: "none",
        faceCount: 0,
        confidence: 0,
        modelStatus: "ready",
        boundingBox: null,
        regions: emptyRegions(),
        allPoints: [],
        message: "MediaPipe analyzed image locally: no human faces detected; standard conversion active.",
      };
    }

    const primary = faces[0];
    const mapRegion = (indices: number[]): NormalizedPoint[] =>
      indices
        .map((idx) => primary[idx])
        .filter((p): p is { x: number; y: number; z?: number } => Boolean(p))
        .map((p) => ({ x: p.x, y: p.y, z: p.z }));

    let minX = 1;
    let minY = 1;
    let maxX = 0;
    let maxY = 0;
    for (const pt of primary) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }

    const regions: FacialLandmarkRegions = {
      leftEye: mapRegion(REGION_INDICES.leftEye),
      rightEye: mapRegion(REGION_INDICES.rightEye),
      leftEyebrow: mapRegion(REGION_INDICES.leftEyebrow),
      rightEyebrow: mapRegion(REGION_INDICES.rightEyebrow),
      nose: mapRegion(REGION_INDICES.nose),
      lips: mapRegion(REGION_INDICES.lips),
      jawline: mapRegion(REGION_INDICES.jawline),
      forehead: mapRegion(REGION_INDICES.forehead),
      hairline: mapRegion(REGION_INDICES.hairline),
      cheeks: mapRegion(REGION_INDICES.cheeks),
    };

    return {
      source: "mediapipe",
      faceCount: faces.length,
      confidence: 0.94,
      modelStatus: "ready",
      boundingBox: {
        x: Math.max(0, minX),
        y: Math.max(0, minY),
        width: Math.min(1, maxX - minX),
        height: Math.min(1, maxY - minY),
      },
      regions,
      allPoints: primary.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      message: `Detected ${faces.length} face${faces.length > 1 ? "s" : ""} (${primary.length} real facial landmarks) locally in browser.`,
    };
  } catch {
    return createEmptyLandmarksResult(
      "unavailable",
      "Facial detection encountered a runtime error; automatically fell back to standard conversion.",
    );
  }
}
