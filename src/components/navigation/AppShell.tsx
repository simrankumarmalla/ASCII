"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Film,
  FolderKanban,
  Home,
  Lock,
  RotateCcw,
  Settings,
  Sliders,
  Terminal,
  X,
} from "lucide-react";
import { SmoothCursorOverlay } from "@/components/common/SmoothCursorOverlay";
import { WorkspaceLockOverlay } from "@/components/common/WorkspaceLockOverlay";
import { useStudio } from "@/context/StudioProvider";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/editor", label: "ASCII Editor", icon: Sliders },
  { href: "/animation", label: "Animation Studio", icon: Film },
  { href: "/gallery", label: "Gallery", icon: FolderKanban },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    activeImage,
    errorMessage,
    clearError,
    statusBanner,
    setStatusBanner,
    pendingRecoveryDraft,
    recoverPendingDraft,
    dismissPendingDraft,
    appSettings,
    perfStats,
    securityConfig,
    lockWorkspaceNow,
  } = useStudio();

  return (
    <div className="min-h-screen flex flex-col bg-[#050608] text-zinc-100">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#07090d]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-zinc-100 hover:text-cyan-300 transition shrink-0"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-cyan-400">
                <Terminal className="h-4 w-4" />
              </span>
              <span className="font-semibold tracking-tight text-sm sm:text-base">
                ASCII <span className="text-cyan-400">STUDIO</span>
              </span>
            </Link>

            <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Browser-First · Zero Upload
            </span>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                      : "text-slate-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Status & Quick Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {appSettings.showPerformanceHud && activeImage && (
              <div
                className="hidden lg:flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0d1117] px-2.5 py-1 text-[11px] font-mono-studio text-slate-300"
                title="Measured browser engine telemetry"
              >
                <Activity className="h-3 w-3 text-emerald-400" />
                <span>{perfStats.conversionMs}ms</span>
                <span className="text-slate-600">|</span>
                <span>{perfStats.gridCells.toLocaleString()} cells</span>
              </div>
            )}

            {activeImage && (
              <span className="hidden sm:inline-block max-w-[140px] truncate rounded-md border border-slate-800 bg-slate-900/70 px-2 py-1 text-[11px] text-slate-300">
                {activeImage.meta.name}
              </span>
            )}

            {securityConfig.enabled && (
              <button
                type="button"
                onClick={lockWorkspaceNow}
                aria-label="Lock workspace"
                title={`Lock workspace (${securityConfig.unlockShortcut})`}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 transition"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lock</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Auto-recovery banner */}
      {pendingRecoveryDraft && (
        <div className="border-b border-cyan-500/25 bg-cyan-500/10 px-4 py-2 text-xs text-cyan-100">
          <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              <span>
                Unsaved local session found:{" "}
                <strong className="text-white">{pendingRecoveryDraft.projectName}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void recoverPendingDraft()}
                className="rounded-md bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-black hover:bg-cyan-400"
              >
                Recover Session
              </button>
              <button
                type="button"
                onClick={() => void dismissPendingDraft()}
                className="rounded-md border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error alert */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="studio-error-alert"
          className="border-b border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
        >
          <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss error"
              className="rounded p-1 text-rose-300 hover:bg-rose-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Transient status notice */}
      {statusBanner && !errorMessage && (
        <div
          role="status"
          className="border-b border-emerald-500/20 bg-emerald-500/8 px-4 py-1.5 text-xs text-emerald-200"
        >
          <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-3">
            <span>{statusBanner}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              aria-label="Dismiss status message"
              className="rounded p-0.5 text-emerald-300 hover:bg-emerald-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-16 md:pb-0">{children}</main>

      {/* Mobile Compact Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 border-t border-slate-800 bg-[#07090d]/96 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition ${
                active ? "text-cyan-400" : "text-slate-400 hover:text-zinc-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[64px]">
                {item.label === "ASCII Editor"
                  ? "Editor"
                  : item.label === "Animation Studio"
                    ? "Animate"
                    : item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      <WorkspaceLockOverlay />
      <SmoothCursorOverlay />
    </div>
  );
}
