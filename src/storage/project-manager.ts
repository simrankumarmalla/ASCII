import {
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_ASCII_SETTINGS,
  DEFAULT_CHARACTER_MOTION_CONFIG,
  DEFAULT_CURSOR_CONFIG,
  DEFAULT_IMAGE_TRANSFORM,
  DEFAULT_REVEAL_CONFIG,
  DEFAULT_WAVE_CONFIG,
} from "@/core/presets";
import { idbDelete, idbGet, idbGetAll, idbPut } from "@/storage/indexeddb";
import type {
  AsciiSettings,
  CharacterMotionConfig,
  CursorConfig,
  FacialAnimationConfig,
  ImageTransform,
  LoadedImageMeta,
  RevealConfig,
  SavedProject,
  StylePreset,
  WaveConfig,
} from "@/types/ascii";

const AUTOSAVE_DRAFT_ID = "autosave-draft";

export interface RecentImageRecord {
  id: string;
  meta: LoadedImageMeta;
  blob: Blob;
  thumbnailDataUrl: string;
  createdAt: number;
}

export interface AutosaveDraft {
  id: string;
  updatedAt: number;
  projectName: string;
  settings: AsciiSettings;
  transform: ImageTransform;
  revealConfig: RevealConfig;
  cursorConfig: CursorConfig;
  waveConfig?: WaveConfig;
  characterMotionConfig?: CharacterMotionConfig;
  animationConfig: FacialAnimationConfig;
  imageMeta: LoadedImageMeta | null;
  imageBlob: Blob | null;
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function saveProject(project: SavedProject): Promise<SavedProject> {
  const stamped: SavedProject = {
    ...project,
    id: project.id || makeId("proj"),
    updatedAt: Date.now(),
  };
  await idbPut("projects", stamped);
  return stamped;
}

export async function createOrSaveProject(params: {
  id?: string;
  name: string;
  settings: AsciiSettings;
  transform: ImageTransform;
  revealConfig: RevealConfig;
  cursorConfig: CursorConfig;
  waveConfig?: WaveConfig;
  characterMotionConfig?: CharacterMotionConfig;
  animationConfig: FacialAnimationConfig;
  imageMeta: LoadedImageMeta | null;
  imageBlob: Blob | null;
  thumbnailDataUrl: string;
  asciiTextSnapshot: string;
  columns: number;
  rows: number;
}): Promise<SavedProject> {
  const now = Date.now();
  const existing = params.id ? await idbGet<SavedProject>("projects", params.id) : null;
  const project: SavedProject = {
    id: params.id || makeId("proj"),
    name: params.name.trim() || "Untitled ASCII Project",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    settings: params.settings,
    transform: params.transform,
    revealConfig: params.revealConfig,
    cursorConfig: params.cursorConfig,
    waveConfig: params.waveConfig,
    characterMotionConfig: params.characterMotionConfig,
    animationConfig: params.animationConfig,
    imageMeta: params.imageMeta,
    imageBlob: params.imageBlob,
    thumbnailDataUrl: params.thumbnailDataUrl,
    asciiTextSnapshot: params.asciiTextSnapshot,
    columns: params.columns,
    rows: params.rows,
  };
  await idbPut("projects", project);
  return project;
}

export async function listProjects(): Promise<SavedProject[]> {
  const items = await idbGetAll<SavedProject>("projects");
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<SavedProject | null> {
  return idbGet<SavedProject>("projects", id);
}

export async function duplicateProject(id: string): Promise<SavedProject | null> {
  const existing = await idbGet<SavedProject>("projects", id);
  if (!existing) return null;
  const now = Date.now();
  const copy: SavedProject = {
    ...existing,
    id: makeId("proj"),
    name: `${existing.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };
  await idbPut("projects", copy);
  return copy;
}

export async function deleteProject(id: string): Promise<void> {
  await idbDelete("projects", id);
}

export function serializeProjectConfig(project: {
  name: string;
  settings: AsciiSettings;
  transform: ImageTransform;
  revealConfig: RevealConfig;
  cursorConfig: CursorConfig;
  waveConfig?: WaveConfig;
  characterMotionConfig?: CharacterMotionConfig;
  animationConfig: FacialAnimationConfig;
}): string {
  return JSON.stringify(
    {
      schema: "ascii-studio-config-v1",
      exportedAt: new Date().toISOString(),
      ...project,
    },
    null,
    2,
  );
}

export function parseImportedProjectConfig(rawJson: string): {
  name: string;
  settings: AsciiSettings;
  transform: ImageTransform;
  revealConfig: RevealConfig;
  cursorConfig: CursorConfig;
  waveConfig: WaveConfig;
  characterMotionConfig: CharacterMotionConfig;
  animationConfig: FacialAnimationConfig;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Configuration file is not valid JSON.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid configuration file structure.");
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.schema !== "ascii-studio-config-v1" && !obj.settings) {
    throw new Error("Unrecognized ASCII Studio configuration schema.");
  }

  return {
    name: typeof obj.name === "string" ? obj.name.slice(0, 100) : "Imported Config",
    settings: { ...DEFAULT_ASCII_SETTINGS, ...(obj.settings as Partial<AsciiSettings>) },
    transform: { ...DEFAULT_IMAGE_TRANSFORM, ...(obj.transform as Partial<ImageTransform>) },
    revealConfig: { ...DEFAULT_REVEAL_CONFIG, ...(obj.revealConfig as Partial<RevealConfig>) },
    cursorConfig: { ...DEFAULT_CURSOR_CONFIG, ...(obj.cursorConfig as Partial<CursorConfig>) },
    waveConfig: { ...DEFAULT_WAVE_CONFIG, ...(obj.waveConfig as Partial<WaveConfig>) },
    characterMotionConfig: {
      ...DEFAULT_CHARACTER_MOTION_CONFIG,
      ...(obj.characterMotionConfig as Partial<CharacterMotionConfig>),
    },
    animationConfig: {
      ...DEFAULT_ANIMATION_CONFIG,
      ...(obj.animationConfig as Partial<FacialAnimationConfig>),
    },
  };
}

// Custom Presets
export async function listCustomPresets(): Promise<StylePreset[]> {
  return idbGetAll<StylePreset>("presets");
}

export async function saveCustomPreset(preset: StylePreset): Promise<StylePreset> {
  const normalized: StylePreset = {
    ...preset,
    id: preset.id || makeId("preset"),
    builtIn: false,
  };
  await idbPut("presets", normalized);
  return normalized;
}

export async function deleteCustomPreset(id: string): Promise<void> {
  await idbDelete("presets", id);
}

// Auto-recovery Drafts
export async function saveAutosaveDraft(
  draft: Omit<AutosaveDraft, "id" | "updatedAt">,
): Promise<void> {
  await idbPut<AutosaveDraft>("drafts", {
    ...draft,
    id: AUTOSAVE_DRAFT_ID,
    updatedAt: Date.now(),
  });
}

export async function loadAutosaveDraft(): Promise<AutosaveDraft | null> {
  return idbGet<AutosaveDraft>("drafts", AUTOSAVE_DRAFT_ID);
}

export async function clearAutosaveDraft(): Promise<void> {
  await idbDelete("drafts", AUTOSAVE_DRAFT_ID);
}

// Recent Images
export async function saveRecentImage(record: RecentImageRecord): Promise<void> {
  await idbPut("recentImages", record);
  const all = await idbGetAll<RecentImageRecord>("recentImages");
  if (all.length > 12) {
    all.sort((a, b) => b.createdAt - a.createdAt);
    for (const old of all.slice(12)) {
      await idbDelete("recentImages", old.id);
    }
  }
}

export async function listRecentImages(): Promise<RecentImageRecord[]> {
  const all = await idbGetAll<RecentImageRecord>("recentImages");
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteRecentImage(id: string): Promise<void> {
  await idbDelete("recentImages", id);
}
