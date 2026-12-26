export interface DeviceCapabilities {
  pointerEvents: boolean;
  touchCapable: boolean;
  coarsePointer: boolean;
  canvas2d: boolean;
  offscreenCanvas: boolean;
  webWorkers: boolean;
  webGL: boolean;
  webGPU: boolean;
  indexedDB: boolean;
  cameraCaptureSupported: boolean;
  hardwareConcurrency: number;
  deviceMemoryGb: number | null;
  isLowPowerDevice: boolean;
}

let cachedCapabilities: DeviceCapabilities | null = null;

export function detectDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === "undefined") {
    return {
      pointerEvents: false,
      touchCapable: false,
      coarsePointer: false,
      canvas2d: false,
      offscreenCanvas: false,
      webWorkers: false,
      webGL: false,
      webGPU: false,
      indexedDB: false,
      cameraCaptureSupported: false,
      hardwareConcurrency: 4,
      deviceMemoryGb: null,
      isLowPowerDevice: false,
    };
  }

  if (cachedCapabilities) return cachedCapabilities;

  const nav = navigator as Navigator & { deviceMemory?: number };
  const pointerEvents = typeof window.PointerEvent !== "undefined";
  const touchCapable =
    "ontouchstart" in window || (navigator.maxTouchPoints ?? 0) > 0;
  const coarsePointer =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(pointer: coarse)").matches
      : touchCapable;

  let canvas2d = false;
  let webGL = false;
  try {
    const testCanvas = document.createElement("canvas");
    canvas2d = Boolean(testCanvas.getContext("2d"));
    webGL = Boolean(
      testCanvas.getContext("webgl2") || testCanvas.getContext("webgl"),
    );
  } catch {
    canvas2d = false;
    webGL = false;
  }

  const offscreenCanvas = typeof OffscreenCanvas !== "undefined";
  const webWorkers = typeof Worker !== "undefined";
  const webGPU = "gpu" in nav;
  const indexedDBAvailable = typeof indexedDB !== "undefined";
  const hardwareConcurrency = navigator.hardwareConcurrency || 4;
  const deviceMemoryGb =
    typeof nav.deviceMemory === "number" ? nav.deviceMemory : null;

  const isLowPowerDevice =
    hardwareConcurrency <= 4 ||
    (deviceMemoryGb !== null && deviceMemoryGb <= 4);

  cachedCapabilities = {
    pointerEvents,
    touchCapable,
    coarsePointer,
    canvas2d,
    offscreenCanvas,
    webWorkers,
    webGL,
    webGPU,
    indexedDB: indexedDBAvailable,
    cameraCaptureSupported: touchCapable || Boolean(navigator.mediaDevices),
    hardwareConcurrency,
    deviceMemoryGb,
    isLowPowerDevice,
  };

  return cachedCapabilities;
}

export function getRecommendedMobileDefaultColumns(): number {
  if (typeof window === "undefined") return 120;
  const w = window.innerWidth;
  if (w < 420) return 68;
  if (w < 768) return 86;
  if (w < 1024) return 104;
  return 120;
}
