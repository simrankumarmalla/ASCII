"use client";

import React, { useRef, useState } from "react";
import { Sliders, Sparkles, Type, Waves } from "lucide-react";
import { CharacterMotionPanel } from "@/components/editor/CharacterMotionPanel";
import { EditorControlsSidebar } from "@/components/editor/EditorControlsSidebar";
import { WaveSettings } from "@/components/editor/WaveSettings";
import { BottomSheet } from "@/components/mobile/BottomSheet";
import { TouchControls, type MobileSheetSection } from "@/components/mobile/TouchControls";
import { useStudio } from "@/context/StudioProvider";

interface MobileEditorProps {
  children: React.ReactNode;
  onOpenPresets: () => void;
  onOpenExport: () => void;
  onOpenFullscreen: () => void;
}

export function MobileEditor({
  children,
  onOpenPresets,
  onOpenExport,
  onOpenFullscreen,
}: MobileEditorProps) {
  const {
    activeImage,
    settings,
    updateSettings,
    importFiles,
    waveConfig,
    updateWaveConfig,
    characterMotionConfig,
    updateCharacterMotionConfig,
    isConverting,
    setStatusBanner,
  } = useStudio();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [section, setSection] = useState<MobileSheetSection>("style");

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const openSection = (target: MobileSheetSection) => {
    setSection(target);
    setSheetOpen(true);
  };

  return (
    <>
      {/* Hidden native gallery + camera pickers for thumb bar */}
      <input
        ref={galleryInputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.bmp,.gif,image/jpeg,image/png,image/webp,image/bmp,image/gif"
        aria-label="Mobile gallery photo picker"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void importFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Mobile device camera capture"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void importFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Mobile compact thumbnail & tap guidance header */}
      {activeImage && (
        <div className="lg:hidden flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#101217] px-2.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeImage.previewUrl}
              alt={activeImage.meta.name}
              className="h-9 w-9 rounded-lg object-cover border border-white/10 shrink-0"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-zinc-100">
                {activeImage.meta.name}
              </p>
              <p className="text-[10px] text-cyan-300/90">
                {waveConfig.enabled
                  ? "Tap anywhere on artwork to ripple"
                  : "Enable Wave below for tap ripples"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openSection("waves")}
            className="shrink-0 inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 text-[11px] font-medium text-cyan-200"
          >
            <Waves className="h-3.5 w-3.5" />
            <span>Wave Setup</span>
          </button>
        </div>
      )}

      {/* Shared Single ASCII Canvas Stage */}
      {children}

      {/* Mobile Thumb Controls Dock */}
      {activeImage && (
        <TouchControls
          onUploadClick={() => galleryInputRef.current?.click()}
          onCameraClick={() => cameraInputRef.current?.click()}
          onConvertClick={() => {
            updateSettings({ contrast: settings.contrast }, { immediate: true });
            setStatusBanner("Refreshed ASCII conversion at full crispness.");
          }}
          onOpenSheet={openSection}
          onOpenFullscreen={onOpenFullscreen}
          onOpenExport={onOpenExport}
          waveConfig={waveConfig}
          onToggleWave={() => updateWaveConfig({ enabled: !waveConfig.enabled })}
          characterMotionConfig={characterMotionConfig}
          onToggleCharacterMotion={() =>
            updateCharacterMotionConfig({
              enabled: !characterMotionConfig.enabled,
              playing: !characterMotionConfig.enabled ? true : characterMotionConfig.playing,
            })
          }
          isConverting={isConverting}
        />
      )}

      {/* Collapsible Bottom Sheet Customization Drawer */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Customize ASCII Portrait"
        headerActions={
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: "style", label: "Style & Grid", icon: Type },
                { id: "tone", label: "Tone & Skin", icon: Sliders },
                { id: "waves", label: "Touch Waves", icon: Waves },
                { id: "motion", label: "Char Motion", icon: Sparkles },
              ] as const
            ).map((chip) => {
              const Icon = chip.icon;
              const active = section === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSection(chip.id)}
                  className={`inline-flex shrink-0 min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/50"
                      : "bg-white/[0.04] text-zinc-400 border border-white/[0.08]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        }
      >
        {section === "waves" ? (
          <WaveSettings />
        ) : section === "motion" ? (
          <CharacterMotionPanel />
        ) : (
          <EditorControlsSidebar
            key={section === "tone" ? "tone" : "style"}
            embedded
            defaultTab={section === "tone" ? "tone" : "style"}
            onOpenPresets={() => {
              setSheetOpen(false);
              onOpenPresets();
            }}
          />
        )}
      </BottomSheet>
    </>
  );
}
