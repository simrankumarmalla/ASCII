"use client";

import { useEffect, useState } from "react";

export function useReducedMotion(override: "system" | "reduce" | "allow" = "system"): boolean {
  const [systemPrefers, setSystemPrefers] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSystemPrefers(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  if (override === "reduce") return true;
  if (override === "allow") return false;
  return systemPrefers;
}
