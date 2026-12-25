import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const wasmSrc = resolve(rootDir, "node_modules/@mediapipe/tasks-vision/wasm");
const wasmDest = resolve(rootDir, "public/mediapipe/wasm");

if (existsSync(wasmSrc)) {
  mkdirSync(wasmDest, { recursive: true });
  cpSync(wasmSrc, wasmDest, { recursive: true, force: true });
  console.log("[ascii-studio] Copied MediaPipe WASM assets to public/mediapipe/wasm");
} else {
  console.warn("[ascii-studio] MediaPipe WASM source not found yet; skipping copy.");
}
