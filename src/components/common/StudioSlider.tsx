"use client";

import React, { useEffect, useRef } from "react";
import { Minus, Plus } from "lucide-react";
import { clamp } from "@/utils/escape";

interface StudioSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  title?: string;
}

function roundToStep(val: number, step: number): number {
  const decimals = step.toString().split(".")[1]?.length ?? 0;
  return Number(val.toFixed(decimals));
}

export function StudioSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  title,
}: StudioSliderProps) {
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const stopHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (repeatRef.current) {
      clearInterval(repeatRef.current);
      repeatRef.current = null;
    }
  };

  useEffect(() => () => stopHold(), []);

  const stepBy = (delta: number) => {
    const next = roundToStep(clamp(valueRef.current + delta, min, max), step);
    valueRef.current = next;
    onChange(next);
  };

  const startHold = (delta: number) => {
    stepBy(delta);
    stopHold();
    holdTimerRef.current = setTimeout(() => {
      repeatRef.current = setInterval(() => {
        stepBy(delta);
      }, 65);
    }, 320);
  };

  const span = Math.max(0.0001, max - min);
  const pct = clamp(((value - min) / span) * 100, 0, 100);

  return (
    <div className="space-y-1.5" title={title}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-zinc-300">{label}</span>
        <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono-studio text-[10px] text-zinc-200 tabular-nums">
          {Number.isInteger(step) ? value : value.toFixed(2)}
          {unit}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onPointerDown={() => startHold(-step)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              stepBy(-step);
            }
          }}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.1] bg-[#090a0d] text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white active:scale-95 disabled:opacity-30"
        >
          <Minus className="h-3 w-3" />
        </button>

        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            background: `linear-gradient(to right, #22d3ee 0%, #22d3ee ${pct.toFixed(1)}%, rgba(255,255,255,0.14) ${pct.toFixed(1)}%, rgba(255,255,255,0.14) 100%)`,
          }}
          className="studio-slider flex-1 touch-none"
        />

        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onPointerDown={() => startHold(step)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              stepBy(step);
            }
          }}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.1] bg-[#090a0d] text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white active:scale-95 disabled:opacity-30"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
