"use client";

import React, { useEffect, useRef, useState } from "react";
import { useStudio } from "@/context/StudioProvider";

/**
 * GPU-composited trailing cursor halo & precision ring for desktop fine-pointer devices.
 * Automatically sleeps when idle and hides on touch screens or reduced-motion mode.
 */
export function SmoothCursorOverlay() {
  const { appSettings, effectiveReducedMotion } = useStudio();
  const [finePointer, setFinePointer] = useState(false);

  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const auraRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setFinePointer(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const enabled = appSettings.smoothUiCursor && finePointer && !effectiveReducedMotion;

  useEffect(() => {
    if (!enabled) return;

    let targetX = -200;
    let targetY = -200;
    let ringX = -200;
    let ringY = -200;
    let dotX = -200;
    let dotY = -200;
    let visible = false;
    let hoveringInteractive = false;
    let pressed = false;
    let ringScale = 1;
    let rafId: number | null = null;
    let lastNow = performance.now();

    const setOpacity = (opacity: string) => {
      if (ringRef.current) ringRef.current.style.opacity = opacity;
      if (dotRef.current) dotRef.current.style.opacity = opacity;
      if (auraRef.current) auraRef.current.style.opacity = opacity;
    };

    const tick = (now: number) => {
      rafId = null;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      const ringLerp = 1 - Math.exp(-12 * dt);
      const dotLerp = 1 - Math.exp(-28 * dt);
      const scaleLerp = 1 - Math.exp(-18 * dt);

      ringX += (targetX - ringX) * ringLerp;
      ringY += (targetY - ringY) * ringLerp;
      dotX += (targetX - dotX) * dotLerp;
      dotY += (targetY - dotY) * dotLerp;

      const targetScale = pressed ? 0.78 : hoveringInteractive ? 1.45 : 1.0;
      ringScale += (targetScale - ringScale) * scaleLerp;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX - 18}px, ${ringY - 18}px, 0) scale(${ringScale.toFixed(3)})`;
        ringRef.current.style.borderColor = hoveringInteractive
          ? "rgba(34, 211, 238, 0.75)"
          : "rgba(34, 211, 238, 0.42)";
      }
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${dotX - 3}px, ${dotY - 3}px, 0)`;
      }
      if (auraRef.current) {
        auraRef.current.style.transform = `translate3d(${ringX - 90}px, ${ringY - 90}px, 0)`;
      }

      const settled =
        Math.abs(targetX - ringX) < 0.15 &&
        Math.abs(targetY - ringY) < 0.15 &&
        Math.abs(targetScale - ringScale) < 0.01;

      if (!settled && visible) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (rafId === null) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        ringX = targetX;
        ringY = targetY;
        dotX = targetX;
        dotY = targetY;
        visible = true;
        setOpacity("1");
      }
      const el = e.target as HTMLElement | null;
      hoveringInteractive = Boolean(
        el?.closest("a, button, input, select, canvas, [role='slider'], [role='button']"),
      );
      ensureLoop();
    };

    const onDown = () => {
      pressed = true;
      ensureLoop();
    };

    const onUp = () => {
      pressed = false;
      ensureLoop();
    };

    const onLeave = () => {
      visible = false;
      setOpacity("0");
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      {/* Soft radial ambient glow */}
      <div
        ref={auraRef}
        style={{
          opacity: 0,
          background:
            "radial-gradient(circle, rgba(34,211,238,0.11) 0%, rgba(34,197,94,0.04) 45%, transparent 72%)",
          transition: "opacity 220ms ease",
        }}
        className="fixed top-0 left-0 h-[180px] w-[180px] rounded-full will-change-transform"
      />
      {/* Trailing precision ring */}
      <div
        ref={ringRef}
        style={{
          opacity: 0,
          transition: "opacity 200ms ease, border-color 180ms ease",
        }}
        className="fixed top-0 left-0 h-9 w-9 rounded-full border border-cyan-400/45 shadow-[0_0_16px_rgba(34,211,238,0.18)] will-change-transform"
      />
      {/* Responsive inner center pip */}
      <div
        ref={dotRef}
        style={{
          opacity: 0,
          transition: "opacity 160ms ease",
        }}
        className="fixed top-0 left-0 h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.8)] will-change-transform"
      />
    </div>
  );
}
