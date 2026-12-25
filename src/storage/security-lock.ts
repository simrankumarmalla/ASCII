import type { SecurityLockConfig } from "@/types/ascii";

const LOCK_STORAGE_KEY = "ascii-studio:workspace-lock:v1";
const PBKDF2_ITERATIONS = 120_000;

export const DEFAULT_SECURITY_LOCK_CONFIG: SecurityLockConfig = {
  enabled: false,
  saltBase64: "",
  hashBase64: "",
  iterations: PBKDF2_ITERATIONS,
  unlockShortcut: "Ctrl+Shift+L",
  autoLockMinutes: 0,
  failedAttempts: 0,
  lockedUntilTimestamp: 0,
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function assertWebCrypto(): SubtleCrypto {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("Web Crypto API is unavailable in this browser context (HTTPS or localhost required).");
  }
  return crypto.subtle;
}

async function derivePasscodeHash(
  passcode: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS,
): Promise<string> {
  const subtle = assertWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    "raw",
    encoder.encode(passcode),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: new Uint8Array(salt),
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

export function loadSecurityLockConfig(): SecurityLockConfig {
  if (typeof window === "undefined") return DEFAULT_SECURITY_LOCK_CONFIG;
  try {
    const raw = window.localStorage.getItem(LOCK_STORAGE_KEY);
    if (!raw) return DEFAULT_SECURITY_LOCK_CONFIG;
    return {
      ...DEFAULT_SECURITY_LOCK_CONFIG,
      ...(JSON.parse(raw) as Partial<SecurityLockConfig>),
    };
  } catch {
    return DEFAULT_SECURITY_LOCK_CONFIG;
  }
}

export function saveSecurityLockConfig(config: SecurityLockConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export async function configureWorkspacePasscode(
  passcode: string,
  unlockShortcut = "Ctrl+Shift+L",
  autoLockMinutes = 0,
): Promise<SecurityLockConfig> {
  if (passcode.trim().length < 4) {
    throw new Error("Passcode or PIN must be at least 4 characters long.");
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hashBase64 = await derivePasscodeHash(passcode, salt, PBKDF2_ITERATIONS);

  const config: SecurityLockConfig = {
    enabled: true,
    saltBase64: bytesToBase64(salt),
    hashBase64,
    iterations: PBKDF2_ITERATIONS,
    unlockShortcut,
    autoLockMinutes,
    failedAttempts: 0,
    lockedUntilTimestamp: 0,
  };
  saveSecurityLockConfig(config);
  return config;
}

export async function verifyWorkspacePasscode(
  passcode: string,
  config: SecurityLockConfig,
): Promise<{ valid: boolean; updatedConfig: SecurityLockConfig; retryAfterSec: number }> {
  const now = Date.now();
  if (config.lockedUntilTimestamp > now) {
    return {
      valid: false,
      updatedConfig: config,
      retryAfterSec: Math.ceil((config.lockedUntilTimestamp - now) / 1000),
    };
  }

  const salt = base64ToBytes(config.saltBase64);
  const candidate = await derivePasscodeHash(passcode, salt, config.iterations);

  // Constant-length comparison
  let diff = candidate.length ^ config.hashBase64.length;
  const len = Math.min(candidate.length, config.hashBase64.length);
  for (let i = 0; i < len; i++) {
    diff |= candidate.charCodeAt(i) ^ config.hashBase64.charCodeAt(i);
  }

  if (diff === 0) {
    const updatedConfig: SecurityLockConfig = {
      ...config,
      failedAttempts: 0,
      lockedUntilTimestamp: 0,
    };
    saveSecurityLockConfig(updatedConfig);
    return { valid: true, updatedConfig, retryAfterSec: 0 };
  }

  const attempts = config.failedAttempts + 1;
  const delaySec = attempts <= 2 ? 1 : attempts === 3 ? 5 : attempts === 4 ? 15 : 30;
  const updatedConfig: SecurityLockConfig = {
    ...config,
    failedAttempts: attempts,
    lockedUntilTimestamp: now + delaySec * 1000,
  };
  saveSecurityLockConfig(updatedConfig);
  return { valid: false, updatedConfig, retryAfterSec: delaySec };
}

export function disableWorkspaceLock(): SecurityLockConfig {
  const cleared = { ...DEFAULT_SECURITY_LOCK_CONFIG };
  saveSecurityLockConfig(cleared);
  return cleared;
}

export function matchesUnlockShortcut(e: KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut
    .toLowerCase()
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  const key = parts[parts.length - 1];
  const needsCtrl = parts.includes("ctrl") || parts.includes("control");
  const needsAlt = parts.includes("alt");
  const needsShift = parts.includes("shift");
  const needsMeta = parts.includes("meta") || parts.includes("cmd");

  return (
    e.ctrlKey === needsCtrl &&
    e.altKey === needsAlt &&
    e.shiftKey === needsShift &&
    e.metaKey === needsMeta &&
    e.key.toLowerCase() === key
  );
}
