"use client";

import { useEffect, useState } from "react";

export interface ResponsiveLayoutState {
  viewportWidth: number;
  viewportHeight: number;
  isMobile: boolean; // < 768
  isTablet: boolean; // 768..1023
  isDesktop: boolean; // >= 1024
  isCompactLayout: boolean; // < 1024 (uses mobile-first sheet editor)
  isLandscape: boolean;
}

export function useResponsiveLayout(): ResponsiveLayoutState {
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 1280, h: 800 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const update = () => {
      setDims({ w: window.innerWidth, h: window.innerHeight });
    };
    update();
    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return {
    viewportWidth: dims.w,
    viewportHeight: dims.h,
    isMobile: dims.w < 768,
    isTablet: dims.w >= 768 && dims.w < 1024,
    isDesktop: dims.w >= 1024,
    isCompactLayout: dims.w < 1024,
    isLandscape: dims.w > dims.h,
  };
}
