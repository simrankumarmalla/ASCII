"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  FolderKanban,
  Home,
  Lock,
  RotateCcw,
  Settings,
  Sliders,
  X,
} from "lucide-react";
import { SmoothCursorOverlay } from "@/components/common/SmoothCursorOverlay";
import { Watermark } from "@/components/common/Watermark";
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
    securityConfig,
    lockWorkspaceNow,
  } = useStudio();

  return (
    <div className="min-h-screen flex flex-col bg-[#08090c] text-zinc-100">
      {/* Studio Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090a0d]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-4 px-3 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-zinc-100 hover:text-white transition shrink-0"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-white/[0.05] font-mono-studio text-[11px] font-bold tracking-tighter text-cyan-400">
              @#
            </span>
            <span className="font-semibold tracking-tight text-sm text-zinc-100">
              ASCII STUDIO
            </span>
          </Link>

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
                      ? "bg-white/[0.09] text-white"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Document Status & Quick Lock */}
          <div className="flex items-center gap-2 shrink-0">
            {activeImage ? (
              <Link
                href="/editor"
                className="hidden sm:inline-block max-w-[180px] truncate rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:border-white/20 hover:text-white transition"
              >
                {activeImage.meta.name}
              </Link>
            ) : (
              <Link
                href="/#how-to-use"
                className="hidden sm:inline-flex items-center rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.07] transition"
              >
                How to Use
              </Link>
            )}

            {securityConfig.enabled && (
              <button
                type="button"
                onClick={lockWorkspaceNow}
                aria-label="Lock workspace"
                title={`Lock workspace (${securityConfig.unlockShortcut})`}
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-white/[0.08] transition"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lock</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Auto-recovery notice */}
      {pendingRecoveryDraft && (
        <div className="border-b border-white/[0.08] bg-[#111318] px-4 py-2 text-xs text-zinc-200">
          <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <span>
                Previous unsaved session available:{" "}
                <strong className="text-white">{pendingRecoveryDraft.projectName}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void recoverPendingDraft()}
                className="rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-white"
              >
                Recover Session
              </button>
              <button
                type="button"
                onClick={() => void dismissPendingDraft()}
                className="rounded-md border border-white/10 px-2.5 py-1 text-[11px] text-zinc-400 hover:text-white"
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

      {/* Non-intrusive floating toast notification */}
      {statusBanner && !errorMessage && (
        <div
          role="status"
          className="fixed bottom-[108px] md:bottom-12 left-4 sm:left-auto right-4 z-50 flex items-center justify-between gap-2.5 rounded-xl border border-white/15 bg-[#151821]/95 px-3.5 py-2.5 text-xs text-zinc-100 shadow-2xl backdrop-blur-md max-w-[calc(100vw-2rem)] sm:max-w-md"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss status message"
            className="rounded p-0.5 text-zinc-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Semantic Footer with internal links and local-first privacy summary */}
      <footer className="border-t border-white/[0.07] bg-[#07080b] px-4 pt-5 pb-[108px] md:pb-12 text-xs text-zinc-500">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="leading-relaxed">
            <strong className="font-semibold text-zinc-300">ASCII STUDIO</strong> — Free
            browser-first Photo to ASCII Converter. Images stay locally on your device.
          </p>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {NAV_ITEMS.map((item) => (
              <Link
                key={`footer-${item.href}`}
                href={item.href}
                className="text-zinc-400 hover:text-zinc-100 transition"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>

      {/* Mobile Compact Bottom Navigation — extra bottom clearance preserves unobstructed watermark */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 border-t border-white/[0.08] bg-[#090a0d]/96 backdrop-blur-md pb-[calc(44px+env(safe-area-inset-bottom,0px))] md:hidden"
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
                active ? "text-white" : "text-zinc-500 hover:text-zinc-200"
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
      <Watermark />
    </div>
  );
}
