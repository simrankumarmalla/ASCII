"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import {
  Activity,
  Cpu,
  Lock,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { useStudio } from "@/context/StudioProvider";
import {
  configureWorkspacePasscode,
  disableWorkspaceLock,
} from "@/storage/security-lock";
import type { PerformanceMode } from "@/types/ascii";
import { detectDeviceCapabilities } from "@/utils/device-capabilities";

const emptySubscribe = () => () => undefined;
const getServerSnapshot = () => null;
export default function SettingsPage() {
  const {
    appSettings,
    updateAppSettings,
    performanceManager,
    perfStats,
    securityConfig,
    setSecurityConfig,
    lockWorkspaceNow,
    setStatusBanner,
  } = useStudio();

  const capabilities = useSyncExternalStore(
    emptySubscribe,
    detectDeviceCapabilities,
    getServerSnapshot,
  );
  const [liveStats, setLiveStats] = useState(perfStats);

  useEffect(() => {
    const sync = () => {
      setLiveStats(
        performanceManager.getStats(perfStats.workerActive, perfStats.gridCells),
      );
    };
    const t0 = setTimeout(sync, 0);
    const id = setInterval(sync, 800);
    return () => {
      clearTimeout(t0);
      clearInterval(id);
    };
  }, [performanceManager, perfStats.workerActive, perfStats.gridCells]);

  const [pinInput, setPinInput] = useState("");
  const [shortcutInput, setShortcutInput] = useState(securityConfig.unlockShortcut);
  const [autoLockMin, setAutoLockMin] = useState(securityConfig.autoLockMinutes);
  const [lockError, setLockError] = useState<string | null>(null);

  const handleSaveLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    try {
      const updated = await configureWorkspacePasscode(
        pinInput,
        shortcutInput.trim() || "Ctrl+Shift+L",
        autoLockMin,
      );
      setSecurityConfig(updated);
      setPinInput("");
      setStatusBanner("Local workspace lock enabled using Web Crypto PBKDF2.");
    } catch (err) {
      setLockError(err instanceof Error ? err.message : "Failed to enable lock.");
    }
  };

  const handleDisableLock = () => {
    const cleared = disableWorkspaceLock();
    setSecurityConfig(cleared);
    setStatusBanner("Workspace privacy lock disabled.");
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <SettingsIcon className="h-5 w-5 text-cyan-400" />
          Studio Settings, Performance & Local Privacy
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Configure hardware performance modes, accessibility, optional AI model downloads, and browser privacy lock.
        </p>
      </div>

      {/* Performance Mode */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b0e14] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-zinc-100">Performance & Rendering Profile</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          {(
            [
              {
                id: "battery-saver",
                title: "Battery Saver",
                desc: "Caps preview grid density and throttles cursor particle physics for low-power devices.",
              },
              {
                id: "balanced",
                title: "Balanced",
                desc: "Smooth 60 FPS interactions with adaptive preview scaling during rapid slider drags.",
              },
              {
                id: "ultra-quality",
                title: "Ultra Quality",
                desc: "Full preview resolution up to 420+ columns with maximum visual fidelity.",
              },
            ] as Array<{ id: PerformanceMode; title: string; desc: string }>
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => updateAppSettings({ performanceMode: mode.id })}
              className={`rounded-xl border p-3 text-left transition ${
                appSettings.performanceMode === mode.id
                  ? "border-cyan-400 bg-cyan-500/12 text-white"
                  : "border-slate-800 bg-[#080a0f] text-slate-300 hover:border-slate-700"
              }`}
            >
              <div className="font-semibold">{mode.title}</div>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{mode.desc}</p>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-xs pt-2">
          <label className="block">
            <span className="text-slate-300 block mb-1">Default Grid Columns</span>
            <input
              type="number"
              min={20}
              max={400}
              value={appSettings.defaultColumns}
              onChange={(e) =>
                updateAppSettings({
                  defaultColumns: Math.min(400, Math.max(20, Number(e.target.value) || 120)),
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-black px-3 py-2 text-zinc-100"
            />
          </label>

          <label className="block">
            <span className="text-slate-300 block mb-1">Max Upload File Size (MB)</span>
            <input
              type="number"
              min={2}
              max={100}
              value={appSettings.maxUploadMb}
              onChange={(e) =>
                updateAppSettings({
                  maxUploadMb: Math.min(100, Math.max(2, Number(e.target.value) || 35)),
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-black px-3 py-2 text-zinc-100"
            />
          </label>
        </div>

        <div className="space-y-2 text-xs pt-2">
          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2.5">
            <span className="text-slate-200">Automatic Session Draft Recovery (IndexedDB)</span>
            <input
              type="checkbox"
              checked={appSettings.autoSaveEnabled}
              onChange={(e) => updateAppSettings({ autoSaveEnabled: e.target.checked })}
              className="accent-cyan-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2.5">
            <span className="text-slate-200">Show Performance Telemetry HUD</span>
            <input
              type="checkbox"
              checked={appSettings.showPerformanceHud}
              onChange={(e) => updateAppSettings({ showPerformanceHud: e.target.checked })}
              className="accent-cyan-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2.5">
            <span className="text-slate-200">Smooth UI Trailing Cursor Glow</span>
            <input
              type="checkbox"
              checked={appSettings.smoothUiCursor}
              onChange={(e) => updateAppSettings({ smoothUiCursor: e.target.checked })}
              className="accent-cyan-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-black/40 px-3 py-2.5">
            <span className="text-slate-200">Reduced Motion Preference</span>
            <select
              value={appSettings.reducedMotionOverride}
              onChange={(e) =>
                updateAppSettings({
                  reducedMotionOverride: e.target.value as "system" | "reduce" | "allow",
                })
              }
              className="rounded border border-slate-700 bg-black px-2 py-1 text-zinc-100"
            >
              <option value="system">Follow System</option>
              <option value="reduce">Reduce Motion</option>
              <option value="allow">Allow All Animations</option>
            </select>
          </label>
        </div>
      </section>

      {/* Browser-First Privacy Summary */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#101217] p-5 space-y-3 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Browser-First Privacy
          </h2>
        </div>

        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-zinc-300 leading-relaxed">
          <strong className="text-emerald-300">100% Local Processing:</strong> ASCII STUDIO
          performs all image decoding, conversion, skin-tone adjustments, animations, and
          exports directly on your device. Zero accounts, zero analytics, and zero server uploads.
        </div>
      </section>

      {/* Browser Capabilities & Real Performance Diagnostics */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b0e14] p-5 space-y-4 text-xs">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Browser Capabilities & Measured Performance
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "Pointer Events", ok: capabilities?.pointerEvents ?? false },
            { label: "Canvas 2D", ok: capabilities?.canvas2d ?? false },
            { label: "Web Workers", ok: capabilities?.webWorkers ?? false },
            { label: "OffscreenCanvas", ok: capabilities?.offscreenCanvas ?? false },
            { label: "WebGL", ok: capabilities?.webGL ?? false },
            { label: "WebGPU", ok: capabilities?.webGPU ?? false },
            { label: "IndexedDB", ok: capabilities?.indexedDB ?? false },
            { label: "Camera Capture", ok: capabilities?.cameraCaptureSupported ?? false },
          ].map((cap) => (
            <div
              key={cap.label}
              className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#101217] px-2.5 py-2"
            >
              <span className="text-zinc-300 truncate pr-2">{cap.label}</span>
              <span
                className={`shrink-0 font-mono-studio text-[10px] font-semibold ${
                  !capabilities ? "text-zinc-500" : cap.ok ? "text-emerald-400" : "text-zinc-500"
                }`}
              >
                {!capabilities ? "Checking" : cap.ok ? "Supported" : "Fallback"}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 rounded-lg border border-white/[0.07] bg-black/40 px-3 py-2.5 font-mono-studio text-[11px] text-zinc-300">
          <span>Convert: {liveStats.conversionMs}ms</span>
          <span>Frame Render: {liveStats.renderMs}ms</span>
          <span>FPS: {liveStats.fps || "Idle"}</span>
          <span>Scale: {Math.round(liveStats.adaptiveScaleFactor * 100)}%</span>
          <span>CPU Cores: {capabilities?.hardwareConcurrency ?? "-"}</span>
        </div>
      </section>

      {/* Optional Local Security Lock */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b0e14] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Optional Local Workspace Lock
            </h2>
          </div>
          <span
            className={`rounded px-2 py-0.5 text-[11px] font-medium ${
              securityConfig.enabled
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            {securityConfig.enabled ? "Enabled" : "Disabled"}
          </span>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-amber-200/85">
          <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <p>
            <strong>Honest Security Notice:</strong> Browser-side locking is a quick privacy screen
            overlay derived via Web Crypto PBKDF2 (120,000 SHA-256 iterations). It does{" "}
            <strong>not</strong> encrypt IndexedDB blobs against someone with direct access to your
            unlocked OS profile or browser Developer Tools.
          </p>
        </div>

        <form onSubmit={handleSaveLock} className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-slate-300 block mb-1">
              {securityConfig.enabled ? "New PIN / Passcode" : "Set PIN / Passcode (min 4 chars)"}
            </span>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              className="w-full rounded-lg border border-slate-700 bg-black px-3 py-2 text-zinc-100"
            />
          </label>

          <label className="block">
            <span className="text-slate-300 block mb-1">Lock Shortcut</span>
            <input
              type="text"
              value={shortcutInput}
              onChange={(e) => setShortcutInput(e.target.value)}
              placeholder="Ctrl+Shift+L"
              className="w-full rounded-lg border border-slate-700 bg-black px-3 py-2 text-zinc-100"
            />
          </label>

          <label className="block">
            <span className="text-slate-300 block mb-1">Auto-Lock Inactivity</span>
            <select
              value={autoLockMin}
              onChange={(e) => setAutoLockMin(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-black px-2.5 py-2 text-zinc-100"
            >
              <option value={0}>Off (Manual Only)</option>
              <option value={1}>1 minute</option>
              <option value={5}>5 minutes</option>
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
            </select>
          </label>

          {lockError && (
            <p className="sm:col-span-3 text-rose-400" role="alert">
              {lockError}
            </p>
          )}

          <div className="sm:col-span-3 flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 font-semibold text-black hover:bg-cyan-400"
            >
              <Lock className="h-3.5 w-3.5" />
              {securityConfig.enabled ? "Update Passcode" : "Enable Workspace Lock"}
            </button>

            {securityConfig.enabled && (
              <>
                <button
                  type="button"
                  onClick={lockWorkspaceNow}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-zinc-200 hover:border-cyan-500/40"
                >
                  Lock Now
                </button>
                <button
                  type="button"
                  onClick={handleDisableLock}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-rose-300 hover:bg-rose-500/20"
                >
                  <Unlock className="h-3.5 w-3.5" /> Disable Lock
                </button>
              </>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
