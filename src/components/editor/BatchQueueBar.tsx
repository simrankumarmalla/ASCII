"use client";

import React from "react";
import { Layers, X } from "lucide-react";
import { useStudio } from "@/context/StudioProvider";

export function BatchQueueBar() {
  const { batchImages, activeImage, selectBatchImage, removeBatchImage } = useStudio();

  if (batchImages.length <= 1) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto rounded-xl border border-slate-800 bg-[#0b0e14] p-2">
      <div className="flex items-center gap-1.5 px-2 text-[11px] font-medium text-slate-400 shrink-0">
        <Layers className="h-3.5 w-3.5 text-cyan-400" />
        <span>Batch ({batchImages.length})</span>
      </div>

      {batchImages.map((item) => {
        const selected = activeImage?.meta.id === item.meta.id;
        return (
          <div
            key={item.meta.id}
            className={`group flex items-center gap-2 rounded-lg border px-2 py-1 shrink-0 transition ${
              selected
                ? "border-cyan-400 bg-cyan-500/12 text-zinc-100"
                : "border-slate-800 bg-black/40 text-slate-300 hover:border-slate-700"
            }`}
          >
            <button
              type="button"
              aria-label={`Select ${item.meta.name}`}
              onClick={() => selectBatchImage(item.meta.id)}
              className="flex items-center gap-2 text-left"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.previewUrl}
                alt={item.meta.name}
                className="h-6 w-6 rounded object-cover"
              />
              <span className="max-w-[110px] truncate text-[11px]">{item.meta.name}</span>
            </button>

            <button
              type="button"
              onClick={() => removeBatchImage(item.meta.id)}
              aria-label={`Remove ${item.meta.name} from batch`}
              className="rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-rose-300"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
