export interface TrackedPointer {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startTimeMs: number;
}

export interface CanvasCoordMapper {
  getLogicalSize: () => { width: number; height: number };
  getZoom: () => number;
}

export interface PointerControllerCallbacks {
  onWaveTap: (x: number, y: number) => void;
  onWaveTrail: (x: number, y: number) => void;
  onPointerHover: (active: boolean, x: number, y: number) => void;
  onTapExplosion?: (x: number, y: number) => void;
}

const TAP_MAX_TRAVEL_PX = 14;
const TAP_MAX_DURATION_MS = 380;
const TRAIL_MIN_STEP_PX = 18;
const TRAIL_MIN_INTERVAL_MS = 46;

/**
 * Unified Pointer Events controller handling touch taps, drag trails, multi-touch pinch suppression,
 * stylus input, and desktop mouse clicks/hover without duplicate touch+mouse events.
 */
export class UnifiedPointerController {
  private activePointers = new Map<number, TrackedPointer>();
  private multiTouchGestureActive = false;
  private lastTrailTimeMs = 0;
  private lastTrailX = 0;
  private lastTrailY = 0;

  public mapClientToCanvas(
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number,
    mapper: CanvasCoordMapper,
  ): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    const logical = mapper.getLogicalSize();
    const zoom = Math.max(0.1, mapper.getZoom());
    const scaleX = rect.width > 0 ? logical.width / rect.width : 1;
    const scaleY = rect.height > 0 ? logical.height / rect.height : 1;
    return {
      x: ((clientX - rect.left) * scaleX) / zoom,
      y: ((clientY - rect.top) * scaleY) / zoom,
    };
  }

  public handlePointerDown(
    e: PointerEvent | React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement,
    mapper: CanvasCoordMapper,
  ): void {
    const now = performance.now();
    this.activePointers.set(e.pointerId, {
      pointerId: e.pointerId,
      pointerType: e.pointerType || "mouse",
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      startTimeMs: now,
    });

    if (this.activePointers.size >= 2) {
      // Pinch/multi-finger gesture detected: suppress accidental single-tap waves
      this.multiTouchGestureActive = true;
    }

    const pt = this.mapClientToCanvas(canvas, e.clientX, e.clientY, mapper);
    this.lastTrailX = pt.x;
    this.lastTrailY = pt.y;
    this.lastTrailTimeMs = now;
  }

  public handlePointerMove(
    e: PointerEvent | React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement,
    mapper: CanvasCoordMapper,
    callbacks: PointerControllerCallbacks,
    options: { allowHover: boolean; allowDragTrail: boolean },
  ): void {
    if (this.activePointers.size >= 2 || this.multiTouchGestureActive) {
      return;
    }

    const pt = this.mapClientToCanvas(canvas, e.clientX, e.clientY, mapper);
    const tracked = this.activePointers.get(e.pointerId);

    if (tracked) {
      tracked.lastX = e.clientX;
      tracked.lastY = e.clientY;
    }

    if (options.allowHover && (e.pointerType === "mouse" || tracked)) {
      callbacks.onPointerHover(true, pt.x, pt.y);
    }

    // Generate smooth continuous wave trail when dragging finger/mouse across artwork
    if (options.allowDragTrail && tracked) {
      const now = performance.now();
      const moved = Math.hypot(pt.x - this.lastTrailX, pt.y - this.lastTrailY);
      if (
        moved >= TRAIL_MIN_STEP_PX &&
        now - this.lastTrailTimeMs >= TRAIL_MIN_INTERVAL_MS
      ) {
        this.lastTrailX = pt.x;
        this.lastTrailY = pt.y;
        this.lastTrailTimeMs = now;
        callbacks.onWaveTrail(pt.x, pt.y);
      }
    }
  }

  public handlePointerUp(
    e: PointerEvent | React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement,
    mapper: CanvasCoordMapper,
    callbacks: PointerControllerCallbacks,
  ): void {
    const tracked = this.activePointers.get(e.pointerId);
    this.activePointers.delete(e.pointerId);

    if (this.activePointers.size === 0) {
      const wasMultiTouch = this.multiTouchGestureActive;
      this.multiTouchGestureActive = false;

      if (tracked && !wasMultiTouch) {
        const travel = Math.hypot(
          e.clientX - tracked.startX,
          e.clientY - tracked.startY,
        );
        const duration = performance.now() - tracked.startTimeMs;
        if (travel <= TAP_MAX_TRAVEL_PX && duration <= TAP_MAX_DURATION_MS) {
          const pt = this.mapClientToCanvas(canvas, e.clientX, e.clientY, mapper);
          callbacks.onWaveTap(pt.x, pt.y);
          callbacks.onTapExplosion?.(pt.x, pt.y);
        }
      }

      if (tracked?.pointerType === "touch") {
        callbacks.onPointerHover(false, 0, 0);
      }
    }
  }

  public handlePointerCancel(
    e: PointerEvent | React.PointerEvent<HTMLCanvasElement>,
    callbacks: PointerControllerCallbacks,
  ): void {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size === 0) {
      this.multiTouchGestureActive = false;
      callbacks.onPointerHover(false, 0, 0);
    }
  }

  public handlePointerLeave(callbacks: PointerControllerCallbacks): void {
    this.reset();
    callbacks.onPointerHover(false, 0, 0);
  }

  public reset(): void {
    this.activePointers.clear();
    this.multiTouchGestureActive = false;
  }
}
