"use client";

import React, { useEffect, useState } from "react";
import { Lock, ShieldAlert, Unlock } from "lucide-react";
import { useStudio } from "@/context/StudioProvider";
import { verifyWorkspacePasscode } from "@/storage/security-lock";

export function WorkspaceLockOverlay() {
  const {
    isWorkspaceLocked,
    securityConfig,
    setSecurityConfig,
    unlockWorkspaceNow,
  } = useStudio();

  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!isWorkspaceLocked) return;
    const tick = setInterval(() => {
      const rem = Math.max(
        0,
        Math.ceil((securityConfig.lockedUntilTimestamp - Date.now()) / 1000),
      );
      setCooldownSec(rem);
    }, 300);
    return () => clearInterval(tick);
  }, [isWorkspaceLocked, securityConfig.lockedUntilTimestamp]);

  if (!isWorkspaceLocked || !securityConfig.enabled) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying || cooldownSec > 0) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await verifyWorkspacePasscode(passcode, securityConfig);
      setSecurityConfig(res.updatedConfig);
      if (res.valid) {
        setPasscode("");
        unlockWorkspaceNow();
      } else {
        setCooldownSec(res.retryAfterSec);
        setError(
          `Incorrect passcode. Wait ${res.retryAfterSec}s before trying again.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unlock failed.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-lock-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-md p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0c0f14] p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 id="workspace-lock-title" className="text-lg font-semibold text-zinc-100">
              Workspace Locked
            </h2>
            <p className="text-xs text-slate-400">
              Shortcut: <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-zinc-200">{securityConfig.unlockShortcut}</kbd>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="lock-passcode-input" className="block text-xs font-medium text-slate-300 mb-1.5">
              Enter PIN or Passcode
            </label>
            <input
              id="lock-passcode-input"
              type="password"
              autoFocus
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter passcode..."
              className="w-full rounded-lg border border-slate-700 bg-black/60 px-3 py-2.5 text-sm text-zinc-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-400" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={verifying || cooldownSec > 0 || passcode.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-cyan-400 disabled:opacity-50"
          >
            <Unlock className="h-4 w-4" />
            {cooldownSec > 0
              ? `Locked (${cooldownSec}s)`
              : verifying
                ? "Deriving Key..."
                : "Unlock Workspace"}
          </button>
        </form>

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-[11px] text-amber-200/80">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
          <p>
            Browser-side workspace locking uses Web Crypto PBKDF2 as a local privacy screen lock.
            It does not protect stored browser data against someone with OS-level access or browser DevTools.
          </p>
        </div>
      </div>
    </div>
  );
}
