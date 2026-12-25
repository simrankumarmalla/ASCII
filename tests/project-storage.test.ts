import { describe, expect, it } from "vitest";
import {
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_ASCII_SETTINGS,
  DEFAULT_CURSOR_CONFIG,
  DEFAULT_IMAGE_TRANSFORM,
  DEFAULT_REVEAL_CONFIG,
} from "@/core/presets";
import {
  createOrSaveProject,
  deleteCustomPreset,
  deleteProject,
  duplicateProject,
  listCustomPresets,
  listProjects,
  loadAutosaveDraft,
  parseImportedProjectConfig,
  saveAutosaveDraft,
  saveCustomPreset,
  serializeProjectConfig,
} from "@/storage/project-manager";
import {
  configureWorkspacePasscode,
  verifyWorkspacePasscode,
} from "@/storage/security-lock";

describe("IndexedDB Project Storage & Local Security Lock", () => {
  it("creates, lists, duplicates, deletes, and auto-recovers projects locally", async () => {
    const saved = await createOrSaveProject({
      name: "Portrait Study 1",
      settings: DEFAULT_ASCII_SETTINGS,
      transform: DEFAULT_IMAGE_TRANSFORM,
      revealConfig: DEFAULT_REVEAL_CONFIG,
      cursorConfig: DEFAULT_CURSOR_CONFIG,
      animationConfig: DEFAULT_ANIMATION_CONFIG,
      imageMeta: null,
      imageBlob: null,
      thumbnailDataUrl: "",
      asciiTextSnapshot: "@@@\n###",
      columns: 3,
      rows: 2,
    });

    const listed = await listProjects();
    expect(listed.some((p) => p.id === saved.id)).toBe(true);

    const dup = await duplicateProject(saved.id);
    expect(dup).not.toBeNull();
    expect(dup?.name).toContain("(Copy)");

    await deleteProject(saved.id);
    if (dup) await deleteProject(dup.id);

    await saveAutosaveDraft({
      projectName: "Crash Recovery Draft",
      settings: DEFAULT_ASCII_SETTINGS,
      transform: DEFAULT_IMAGE_TRANSFORM,
      revealConfig: DEFAULT_REVEAL_CONFIG,
      cursorConfig: DEFAULT_CURSOR_CONFIG,
      animationConfig: DEFAULT_ANIMATION_CONFIG,
      imageMeta: null,
      imageBlob: null,
    });
    const draft = await loadAutosaveDraft();
    expect(draft?.projectName).toBe("Crash Recovery Draft");
  });

  it("saves and deletes custom presets and round-trips exported config JSON", async () => {
    const preset = await saveCustomPreset({
      id: "test-preset-1",
      name: "Test Cyan Ink",
      description: "Custom unit test style",
      category: "custom",
      builtIn: false,
      previewAccent: "#22d3ee",
      settings: { foregroundColor: "#22d3ee" },
    });
    const list = await listCustomPresets();
    expect(list.some((p) => p.id === preset.id)).toBe(true);

    await deleteCustomPreset(preset.id);
    const afterDelete = await listCustomPresets();
    expect(afterDelete.some((p) => p.id === preset.id)).toBe(false);

    const json = serializeProjectConfig({
      name: "Exported Studio",
      settings: DEFAULT_ASCII_SETTINGS,
      transform: DEFAULT_IMAGE_TRANSFORM,
      revealConfig: DEFAULT_REVEAL_CONFIG,
      cursorConfig: DEFAULT_CURSOR_CONFIG,
      animationConfig: DEFAULT_ANIMATION_CONFIG,
    });
    const parsed = parseImportedProjectConfig(json);
    expect(parsed.name).toBe("Exported Studio");
    expect(parsed.settings.columns).toBe(DEFAULT_ASCII_SETTINGS.columns);
  });

  it("derives PBKDF2 passcode hashes via Web Crypto and enforces cooldown on failures", async () => {
    const cfg = await configureWorkspacePasscode("4829", "Ctrl+Shift+L", 5);
    expect(cfg.enabled).toBe(true);
    expect(cfg.hashBase64).not.toContain("4829");

    const bad = await verifyWorkspacePasscode("0000", cfg);
    expect(bad.valid).toBe(false);
    expect(bad.retryAfterSec).toBeGreaterThanOrEqual(1);

    const ok = await verifyWorkspacePasscode("4829", cfg);
    expect(ok.valid).toBe(true);
  });
});
