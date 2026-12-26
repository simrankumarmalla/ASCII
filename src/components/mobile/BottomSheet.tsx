"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  headerActions,
  children,
}: BottomSheetProps) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 lg:hidden flex flex-col justify-end">
      {/* Tap-outside backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 flex flex-col rounded-t-3xl border-t border-white/[0.12] bg-[#0e1015] shadow-2xl transition-all duration-200 pb-[calc(98px+env(safe-area-inset-bottom,0px))] ${
          expanded ? "h-[88vh]" : "h-[68vh]"
        }`}
      >
        {/* Drag / expand bar */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Half height drawer" : "Expand settings drawer"}
            className="inline-flex min-h-[38px] items-center gap-2 text-xs font-semibold text-zinc-100"
          >
            <span className="h-1.5 w-8 rounded-full bg-zinc-600" />
            <span>{title}</span>
            {expanded ? (
              <ChevronDown className="h-4 w-4 text-zinc-400" />
            ) : (
              <ChevronUp className="h-4 w-4 text-zinc-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close mobile settings"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-zinc-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {headerActions && (
          <div className="border-b border-white/[0.07] bg-[#0a0c10] px-3 py-2">
            {headerActions}
          </div>
        )}

        <div className="bottom-sheet-scroll safe-pb flex-1 overflow-y-auto px-3.5 py-3">
          {children}
        </div>
      </section>
    </div>
  );
}
