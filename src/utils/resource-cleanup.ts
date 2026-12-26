/**
 * Shared resource disposal utilities for Blob Object URLs, canvases, and animation frames
 * to prevent memory growth across repeated mobile photo uploads and conversions.
 */

export function revokeObjectUrlSafely(url: string | null | undefined): void {
  if (!url || !url.startsWith("blob:")) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore revoke errors on already-released URLs
  }
}

export function releaseCanvasMemory(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Ignore resize teardown errors on detached canvases
  }
}

export function cancelFrameSafely(rafId: number | null): void {
  if (rafId !== null && typeof cancelAnimationFrame !== "undefined") {
    cancelAnimationFrame(rafId);
  }
}
