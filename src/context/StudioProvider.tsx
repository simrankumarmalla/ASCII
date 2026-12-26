"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createEmptyLandmarksResult,
  detectFacialLandmarks,
  estimatePortraitLandmarks,
} from "@/core/facial-landmarks";
import {
  extractTransformedImageData,
  importImageFile,
} from "@/core/image-loader";
import {
  BUILT_IN_STYLE_PRESETS,
  DEFAULT_ANIMATION_CONFIG,
  DEFAULT_APP_SETTINGS,
  DEFAULT_ASCII_SETTINGS,
  DEFAULT_CHARACTER_MOTION_CONFIG,
  DEFAULT_CURSOR_CONFIG,
  DEFAULT_IMAGE_TRANSFORM,
  DEFAULT_REVEAL_CONFIG,
  DEFAULT_WAVE_CONFIG,
} from "@/core/presets";
import { computeCanvasLogicalSize, renderAsciiToCanvas } from "@/rendering/canvas-renderer";
import { PerformanceManager } from "@/rendering/performance-manager";
import {
  clearAutosaveDraft,
  createOrSaveProject,
  deleteCustomPreset,
  deleteProject,
  duplicateProject,
  listCustomPresets,
  listProjects,
  listRecentImages,
  loadAutosaveDraft,
  saveAutosaveDraft,
  saveCustomPreset,
  saveRecentImage,
  type AutosaveDraft,
  type RecentImageRecord,
} from "@/storage/project-manager";
import {
  DEFAULT_SECURITY_LOCK_CONFIG,
  loadSecurityLockConfig,
  matchesUnlockShortcut,
  saveSecurityLockConfig,
} from "@/storage/security-lock";
import { loadAppSettings, saveAppSettings } from "@/storage/settings-manager";
import type {
  AppSettings,
  AsciiGridResult,
  AsciiSettings,
  CharacterMotionConfig,
  CursorConfig,
  FacialAnimationConfig,
  FacialLandmarksResult,
  ImageTransform,
  ImportedImageItem,
  PerformanceStats,
  RevealConfig,
  SavedProject,
  SecurityLockConfig,
  StylePreset,
  WaveConfig,
} from "@/types/ascii";
import { BUILTIN_SAMPLES, loadSampleImage, type SampleSpec } from "@/utils/sample-generator";
import { asciiWorkerClient } from "@/workers/worker-client";

interface StudioContextValue {
  // Active project & image
  projectId: string | undefined;
  projectName: string;
  setProjectName: (name: string) => void;
  activeImage: ImportedImageItem | null;
  transformedPixels: { rgba: Uint8ClampedArray; width: number; height: number } | null;
  batchImages: ImportedImageItem[];
  selectBatchImage: (id: string) => void;
  removeBatchImage: (id: string) => void;
  importFiles: (files: FileList | File[]) => Promise<void>;
  importClipboardBlob: (blob: Blob, filename?: string) => Promise<void>;
  loadSample: (sample?: SampleSpec) => Promise<void>;
  loadRecentImage: (record: RecentImageRecord) => Promise<void>;

  // Core settings & undo/redo
  settings: AsciiSettings;
  updateSettings: (
    patch: Partial<AsciiSettings>,
    options?: { recordHistory?: boolean; immediate?: boolean },
  ) => void;
  applyPreset: (preset: StylePreset) => void;
  resetSettings: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;

  // Image transform
  transform: ImageTransform;
  updateTransform: (patch: Partial<ImageTransform>) => void;
  resetTransform: () => void;

  // Engine output
  grid: AsciiGridResult | null;
  isConverting: boolean;
  isImporting: boolean;
  importProgress: { active: boolean; percent: number; label: string };
  errorMessage: string | null;
  clearError: () => void;
  statusBanner: string | null;
  setStatusBanner: (msg: string | null) => void;
  convertCustomImage: (
    item: ImportedImageItem,
    settingsOverride?: AsciiSettings,
  ) => Promise<AsciiGridResult>;

  // Facial detection
  landmarks: FacialLandmarksResult;
  showLandmarksOverlay: boolean;
  setShowLandmarksOverlay: (show: boolean) => void;
  isDetectingLandmarks: boolean;
  runFacialDetection: (options?: { allowEstimateFallback?: boolean }) => Promise<void>;

  // Reveal, cursor, wave, character motion, portrait animation
  revealConfig: RevealConfig;
  updateRevealConfig: (patch: Partial<RevealConfig>) => void;
  revealTriggerCount: number;
  triggerRevealPlayback: () => void;
  cursorConfig: CursorConfig;
  updateCursorConfig: (patch: Partial<CursorConfig>) => void;
  waveConfig: WaveConfig;
  updateWaveConfig: (patch: Partial<WaveConfig>) => void;
  characterMotionConfig: CharacterMotionConfig;
  updateCharacterMotionConfig: (patch: Partial<CharacterMotionConfig>) => void;
  animationConfig: FacialAnimationConfig;
  updateAnimationConfig: (patch: Partial<FacialAnimationConfig>) => void;

  // Presets & projects
  allPresets: StylePreset[];
  customPresets: StylePreset[];
  saveUserPreset: (preset: Omit<StylePreset, "builtIn">) => Promise<StylePreset>;
  removeUserPreset: (id: string) => Promise<void>;
  projects: SavedProject[];
  recentImages: RecentImageRecord[];
  saveCurrentProject: (saveAsNew?: boolean, customName?: string) => Promise<SavedProject | null>;
  openSavedProject: (project: SavedProject) => Promise<void>;
  duplicateSavedProject: (id: string) => Promise<void>;
  deleteSavedProject: (id: string) => Promise<void>;
  pendingRecoveryDraft: AutosaveDraft | null;
  recoverPendingDraft: () => Promise<void>;
  dismissPendingDraft: () => Promise<void>;
  refreshStorageLists: () => Promise<void>;

  // App settings & performance
  appSettings: AppSettings;
  updateAppSettings: (patch: Partial<AppSettings>) => void;
  performanceManager: PerformanceManager;
  perfStats: PerformanceStats;
  systemPrefersReducedMotion: boolean;
  effectiveReducedMotion: boolean;

  // Security workspace lock
  securityConfig: SecurityLockConfig;
  setSecurityConfig: React.Dispatch<React.SetStateAction<SecurityLockConfig>>;
  isWorkspaceLocked: boolean;
  lockWorkspaceNow: () => void;
  unlockWorkspaceNow: () => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const MAX_HISTORY = 40;

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [projectName, setProjectName] = useState("Untitled ASCII Study");

  const [batchImages, setBatchImages] = useState<ImportedImageItem[]>([]);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [transformedPixels, setTransformedPixels] = useState<{
    rgba: Uint8ClampedArray;
    width: number;
    height: number;
  } | null>(null);

  const [settings, setSettings] = useState<AsciiSettings>(DEFAULT_ASCII_SETTINGS);
  const [historyPast, setHistoryPast] = useState<AsciiSettings[]>([]);
  const [historyFuture, setHistoryFuture] = useState<AsciiSettings[]>([]);

  const [transform, setTransform] = useState<ImageTransform>(DEFAULT_IMAGE_TRANSFORM);
  const [revealConfig, setRevealConfig] = useState<RevealConfig>(DEFAULT_REVEAL_CONFIG);
  const [revealTriggerCount, setRevealTriggerCount] = useState(0);
  const [cursorConfig, setCursorConfig] = useState<CursorConfig>(DEFAULT_CURSOR_CONFIG);
  const [waveConfig, setWaveConfig] = useState<WaveConfig>(DEFAULT_WAVE_CONFIG);
  const [characterMotionConfig, setCharacterMotionConfig] = useState<CharacterMotionConfig>(
    DEFAULT_CHARACTER_MOTION_CONFIG,
  );
  const [animationConfig, setAnimationConfig] = useState<FacialAnimationConfig>(
    DEFAULT_ANIMATION_CONFIG,
  );

  const [grid, setGrid] = useState<AsciiGridResult | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({
    active: false,
    percent: 0,
    label: "",
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!statusBanner) return;
    const timer = setTimeout(() => setStatusBanner(null), 3600);
    return () => clearTimeout(timer);
  }, [statusBanner]);

  const [landmarks, setLandmarks] = useState<FacialLandmarksResult>(() =>
    createEmptyLandmarksResult("disabled"),
  );
  const [showLandmarksOverlay, setShowLandmarksOverlay] = useState(false);
  const [isDetectingLandmarks, setIsDetectingLandmarks] = useState(false);

  const [customPresets, setCustomPresets] = useState<StylePreset[]>([]);
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [recentImages, setRecentImages] = useState<RecentImageRecord[]>([]);
  const [pendingRecoveryDraft, setPendingRecoveryDraft] = useState<AutosaveDraft | null>(null);

  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [securityConfig, setSecurityConfig] = useState<SecurityLockConfig>(
    DEFAULT_SECURITY_LOCK_CONFIG,
  );
  const [isWorkspaceLocked, setIsWorkspaceLocked] = useState(false);
  const [systemPrefersReducedMotion, setSystemPrefersReducedMotion] = useState(false);

  const performanceManager = useMemo(() => new PerformanceManager(), []);
  const [perfStats, setPerfStats] = useState<PerformanceStats>(() =>
    performanceManager.getStats(true, 0),
  );

  const activeImage = useMemo(
    () => batchImages.find((img) => img.meta.id === activeImageId) ?? batchImages[0] ?? null,
    [batchImages, activeImageId],
  );

  const allPresets = useMemo(
    () => [...BUILT_IN_STYLE_PRESETS, ...customPresets],
    [customPresets],
  );

  const effectiveReducedMotion = useMemo(() => {
    if (appSettings.reducedMotionOverride === "reduce") return true;
    if (appSettings.reducedMotionOverride === "allow") return false;
    return systemPrefersReducedMotion;
  }, [appSettings.reducedMotionOverride, systemPrefersReducedMotion]);

  // Keep refs for debounced conversion & cleanup
  const batchRef = useRef<ImportedImageItem[]>([]);
  const settingsRef = useRef<AsciiSettings>(settings);
  const conversionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conversionSeqRef = useRef(0);
  const immediateNextConvertRef = useRef(false);
  const lastHistoryPushRef = useRef(0);
  const lastActivityRef = useRef<number>(0);

  useEffect(() => {
    batchRef.current = batchImages;
  }, [batchImages]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const refreshStorageLists = useCallback(async () => {
    try {
      const [loadedPresets, loadedProjects, loadedRecent] = await Promise.all([
        listCustomPresets(),
        listProjects(),
        listRecentImages(),
      ]);
      setCustomPresets(loadedPresets);
      setProjects(loadedProjects);
      setRecentImages(loadedRecent);
    } catch {
      // IndexedDB unavailable (e.g. restricted private tab); handled gracefully
    }
  }, []);

  // Hydrate client prefs, lock config, reduced motion, IndexedDB lists, and autosave draft
  useEffect(() => {
    let active = true;
    lastActivityRef.current = Date.now();

    void Promise.resolve().then(() => {
      if (!active) return;
      const loadedPrefs = loadAppSettings();
      setAppSettings(loadedPrefs);
      performanceManager.setMode(loadedPrefs.performanceMode);

      const loadedLock = loadSecurityLockConfig();
      setSecurityConfig(loadedLock);
      if (loadedLock.enabled) {
        setIsWorkspaceLocked(true);
      }

      void refreshStorageLists();
      void loadAutosaveDraft()
        .then((draft) => {
          if (active && draft && (draft.imageBlob || draft.settings)) {
            setPendingRecoveryDraft(draft);
          }
        })
        .catch(() => undefined);
    });

    if (typeof window !== "undefined" && window.matchMedia) {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      void Promise.resolve().then(() => {
        if (active) setSystemPrefersReducedMotion(mq.matches);
      });
      const handler = (e: MediaQueryListEvent) => setSystemPrefersReducedMotion(e.matches);
      mq.addEventListener("change", handler);
      return () => {
        active = false;
        mq.removeEventListener("change", handler);
      };
    }
    return () => {
      active = false;
    };
  }, [performanceManager, refreshStorageLists]);

  useEffect(() => {
    return () => {
      for (const item of batchRef.current) {
        if (item.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    };
  }, []);

  // Global inactivity auto-lock and unlock shortcut handler
  useEffect(() => {
    const touch = () => {
      lastActivityRef.current = Date.now();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      touch();
      if (securityConfig.enabled && matchesUnlockShortcut(e, securityConfig.unlockShortcut)) {
        e.preventDefault();
        setIsWorkspaceLocked(true);
      }
    };
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", onKeyDown);

    const interval = setInterval(() => {
      if (
        securityConfig.enabled &&
        securityConfig.autoLockMinutes > 0 &&
        !isWorkspaceLocked &&
        Date.now() - lastActivityRef.current > securityConfig.autoLockMinutes * 60_000
      ) {
        setIsWorkspaceLocked(true);
      }
    }, 5000);

    return () => {
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", onKeyDown);
      clearInterval(interval);
    };
  }, [securityConfig, isWorkspaceLocked]);

  // Re-extract transformed RGBA whenever activeImage or transform changes
  useEffect(() => {
    let cancelled = false;
    if (!activeImage) {
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setTransformedPixels(null);
        setGrid(null);
      });
      return () => {
        cancelled = true;
      };
    }

    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setLandmarks(
        createEmptyLandmarksResult(
          appSettings.enableFacialLandmarks ? "ready" : "disabled",
        ),
      );
      try {
        const pixels = await extractTransformedImageData(activeImage, transform);
        if (!cancelled) {
          setTransformedPixels(pixels);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to prepare image buffer.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeImage, transform, appSettings.enableFacialLandmarks]);

  // Optional automatic facial landmark detection when image updates and user enabled feature
  useEffect(() => {
    if (!transformedPixels || !appSettings.enableFacialLandmarks) return;
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setIsDetectingLandmarks(true);
      try {
        const res = await detectFacialLandmarks(
          transformedPixels.rgba,
          transformedPixels.width,
          transformedPixels.height,
          { allowNetworkModel: true, fallbackToEstimate: false },
        );
        if (!cancelled) setLandmarks(res);
      } finally {
        if (!cancelled) setIsDetectingLandmarks(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [transformedPixels, appSettings.enableFacialLandmarks]);

  // Core ASCII Conversion Worker trigger (debounced on rapid setting tweaks)
  const triggerConversion = useCallback(
    (
      pixels: { rgba: Uint8ClampedArray; width: number; height: number },
      currSettings: AsciiSettings,
      currLandmarks: FacialLandmarksResult,
      immediate = false,
    ) => {
      if (conversionTimerRef.current) {
        clearTimeout(conversionTimerRef.current);
        conversionTimerRef.current = null;
      }

      const run = async () => {
        const seq = ++conversionSeqRef.current;
        setIsConverting(true);
        try {
          const adaptiveCols = performanceManager.getRecommendedPreviewColumns(
            currSettings.columns,
            !immediate,
          );
          const effectiveSettings: AsciiSettings =
            adaptiveCols !== currSettings.columns
              ? { ...currSettings, columns: adaptiveCols }
              : currSettings;

          const { result } = await asciiWorkerClient.convert(
            pixels.rgba,
            pixels.width,
            pixels.height,
            effectiveSettings,
            currLandmarks,
          );

          if (seq !== conversionSeqRef.current) return; // Discard stale superseded result
          setGrid(result);
          performanceManager.recordConversion(result.processingMs);
          setPerfStats(
            performanceManager.getStats(
              asciiWorkerClient.isUsingWorker(),
              result.columns * result.rows,
            ),
          );
        } catch (err) {
          if (seq !== conversionSeqRef.current) return;
          setErrorMessage(
            err instanceof Error ? err.message : "ASCII conversion failed unexpectedly.",
          );
        } finally {
          if (seq === conversionSeqRef.current) {
            setIsConverting(false);
          }
        }
      };

      if (immediate) {
        void run();
      } else {
        conversionTimerRef.current = setTimeout(() => {
          void run();
        }, 16);
      }
    },
    [performanceManager],
  );

  useEffect(() => {
    if (!transformedPixels) return;
    const isImmediate = immediateNextConvertRef.current;
    immediateNextConvertRef.current = false;
    triggerConversion(transformedPixels, settings, landmarks, isImmediate);
  }, [transformedPixels, settings, landmarks, triggerConversion]);

  // Autosave draft periodically when active image/settings change
  useEffect(() => {
    if (!appSettings.autoSaveEnabled || !activeImage) return;
    const timer = setTimeout(() => {
      void saveAutosaveDraft({
        projectName,
        settings,
        transform,
        revealConfig,
        cursorConfig,
        waveConfig,
        characterMotionConfig,
        animationConfig,
        imageMeta: activeImage.meta,
        imageBlob: activeImage.blob,
      }).catch(() => undefined);
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    appSettings.autoSaveEnabled,
    activeImage,
    projectName,
    settings,
    transform,
    revealConfig,
    cursorConfig,
    waveConfig,
    characterMotionConfig,
    animationConfig,
  ]);

  const registerImportedItems = useCallback(
    async (items: ImportedImageItem[]) => {
      if (items.length === 0) return;
      setBatchImages((prev) => [...prev, ...items]);
      const first = items[0]!;
      setActiveImageId(first.meta.id);
      setTransform(DEFAULT_IMAGE_TRANSFORM);
      setProjectName(first.meta.name.replace(/\.[^/.]+$/, "") || "Untitled Study");

      // Persist lightweight recent thumbnails asynchronously so editor transition stays instant
      void (async () => {
        for (const item of items.slice(0, 4)) {
          try {
            const thumbCanvas = document.createElement("canvas");
            const bmp = await createImageBitmap(item.blob);
            const scale = Math.min(1, 180 / Math.max(bmp.width, bmp.height));
            thumbCanvas.width = Math.max(1, Math.round(bmp.width * scale));
            thumbCanvas.height = Math.max(1, Math.round(bmp.height * scale));
            const ctx = thumbCanvas.getContext("2d");
            ctx?.drawImage(bmp, 0, 0, thumbCanvas.width, thumbCanvas.height);
            bmp.close();
            await saveRecentImage({
              id: item.meta.id,
              meta: item.meta,
              blob: item.blob,
              thumbnailDataUrl: thumbCanvas.toDataURL("image/jpeg", 0.75),
              createdAt: Date.now(),
            });
          } catch {
            // Non-fatal if recent image persistence fails
          }
        }
        void refreshStorageLists();
      })();
    },
    [refreshStorageLists],
  );

  const importFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setIsImporting(true);
      setImportProgress({
        active: true,
        percent: 8,
        label: `Preparing ${files.length} image${files.length > 1 ? "s" : ""}...`,
      });
      setErrorMessage(null);

      const imported: ImportedImageItem[] = [];
      const errors: string[] = [];

      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx]!;
        setImportProgress({
          active: true,
          percent: Math.round(((idx + 0.35) / files.length) * 85),
          label: `Decoding ${file.name} (${idx + 1}/${files.length})...`,
        });
        try {
          const item = await importImageFile(file, file.name, appSettings.maxUploadMb);
          imported.push(item);
        } catch (err) {
          errors.push(err instanceof Error ? err.message : `Failed to import ${file.name}`);
        }
      }

      if (imported.length > 0) {
        setImportProgress({
          active: true,
          percent: 94,
          label: "Building ASCII artwork...",
        });
        await registerImportedItems(imported);
        setStatusBanner(
          `Loaded ${imported.length} image${imported.length > 1 ? "s" : ""} locally in browser.`,
        );
      }
      if (errors.length > 0) {
        setErrorMessage(errors.join(" "));
      }
      setIsImporting(false);
      setImportProgress({ active: false, percent: 100, label: "" });
    },
    [appSettings.maxUploadMb, registerImportedItems],
  );

  const importClipboardBlob = useCallback(
    async (blob: Blob, filename = "clipboard-photo.png") => {
      setIsImporting(true);
      setErrorMessage(null);
      try {
        const item = await importImageFile(blob, filename, appSettings.maxUploadMb);
        await registerImportedItems([item]);
        setStatusBanner("Imported photograph from clipboard locally.");
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Clipboard import failed.");
      } finally {
        setIsImporting(false);
      }
    },
    [appSettings.maxUploadMb, registerImportedItems],
  );

  const loadSample = useCallback(
    async (sample: SampleSpec = BUILTIN_SAMPLES[0]!) => {
      setIsImporting(true);
      setErrorMessage(null);
      try {
        const item = await loadSampleImage(sample);
        await registerImportedItems([item]);
        setStatusBanner(`Loaded sample "${sample.label}" locally.`);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Failed to load sample image.");
      } finally {
        setIsImporting(false);
      }
    },
    [registerImportedItems],
  );

  const loadRecentImage = useCallback(
    async (record: RecentImageRecord) => {
      setIsImporting(true);
      setErrorMessage(null);
      try {
        const item = await importImageFile(
          record.blob,
          record.meta.name,
          appSettings.maxUploadMb,
        );
        await registerImportedItems([item]);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Could not reload recent image.",
        );
      } finally {
        setIsImporting(false);
      }
    },
    [appSettings.maxUploadMb, registerImportedItems],
  );

  const selectBatchImage = useCallback((id: string) => {
    setActiveImageId(id);
    setTransform(DEFAULT_IMAGE_TRANSFORM);
  }, []);

  const removeBatchImage = useCallback(
    (id: string) => {
      setBatchImages((prev) => {
        const victim = prev.find((i) => i.meta.id === id);
        if (victim?.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(victim.previewUrl);
        }
        const next = prev.filter((i) => i.meta.id !== id);
        if (activeImageId === id) {
          setActiveImageId(next[0]?.meta.id ?? null);
        }
        return next;
      });
    },
    [activeImageId],
  );

  const updateSettings = useCallback(
    (
      patch: Partial<AsciiSettings>,
      options: { recordHistory?: boolean; immediate?: boolean } = {},
    ) => {
      const prev = settingsRef.current;
      const next = { ...prev, ...patch };
      settingsRef.current = next;

      if (options.recordHistory !== false) {
        const now = Date.now();
        // Coalesce rapid slider ticks within 350ms so Undo jumps meaningfully
        if (options.immediate || now - lastHistoryPushRef.current > 350) {
          lastHistoryPushRef.current = now;
          setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), prev]);
          setHistoryFuture([]);
        }
      }
      if (options.immediate) {
        immediateNextConvertRef.current = true;
      }
      setSettings(next);
    },
    [],
  );

  const applyPreset = useCallback(
    (preset: StylePreset) => {
      updateSettings(
        {
          ...DEFAULT_ASCII_SETTINGS,
          columns: settings.columns,
          fontFamily: settings.fontFamily,
          fontSize: settings.fontSize,
          ...preset.settings,
        },
        { recordHistory: true, immediate: true },
      );
      setStatusBanner(`Applied style preset: ${preset.name}`);
    },
    [settings.columns, settings.fontFamily, settings.fontSize, updateSettings],
  );

  const resetSettings = useCallback(() => {
    updateSettings(
      { ...DEFAULT_ASCII_SETTINGS, columns: appSettings.defaultColumns },
      { recordHistory: true, immediate: true },
    );
    setStatusBanner("Reset ASCII settings to defaults.");
  }, [appSettings.defaultColumns, updateSettings]);

  const undo = useCallback(() => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1]!;
    const current = settingsRef.current;
    settingsRef.current = previous;
    immediateNextConvertRef.current = true;
    setHistoryPast((past) => past.slice(0, -1));
    setHistoryFuture((fut) => [current, ...fut.slice(0, MAX_HISTORY - 1)]);
    setSettings(previous);
  }, [historyPast]);

  const redo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0]!;
    const current = settingsRef.current;
    settingsRef.current = next;
    immediateNextConvertRef.current = true;
    setHistoryFuture((fut) => fut.slice(1));
    setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), current]);
    setSettings(next);
  }, [historyFuture]);

  const updateTransform = useCallback((patch: Partial<ImageTransform>) => {
    setTransform((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetTransform = useCallback(() => {
    setTransform(DEFAULT_IMAGE_TRANSFORM);
  }, []);

  const runFacialDetection = useCallback(
    async (options: { allowEstimateFallback?: boolean } = {}) => {
      if (!transformedPixels) return;
      setIsDetectingLandmarks(true);
      try {
        const res = await detectFacialLandmarks(
          transformedPixels.rgba,
          transformedPixels.width,
          transformedPixels.height,
          {
            allowNetworkModel: appSettings.enableFacialLandmarks,
            fallbackToEstimate: options.allowEstimateFallback ?? false,
          },
        );
        setLandmarks(res);
        setStatusBanner(res.message);
      } finally {
        setIsDetectingLandmarks(false);
      }
    },
    [appSettings.enableFacialLandmarks, transformedPixels],
  );

  const updateRevealConfig = useCallback((patch: Partial<RevealConfig>) => {
    setRevealConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const triggerRevealPlayback = useCallback(() => {
    setRevealTriggerCount((c) => c + 1);
  }, []);

  const updateCursorConfig = useCallback((patch: Partial<CursorConfig>) => {
    setCursorConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateWaveConfig = useCallback((patch: Partial<WaveConfig>) => {
    setWaveConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateCharacterMotionConfig = useCallback((patch: Partial<CharacterMotionConfig>) => {
    setCharacterMotionConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateAnimationConfig = useCallback((patch: Partial<FacialAnimationConfig>) => {
    setAnimationConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const convertCustomImage = useCallback(
    async (item: ImportedImageItem, settingsOverride?: AsciiSettings) => {
      const pixels = await extractTransformedImageData(item, DEFAULT_IMAGE_TRANSFORM);
      const { result } = await asciiWorkerClient.convert(
        pixels.rgba,
        pixels.width,
        pixels.height,
        settingsOverride ?? settings,
        null,
      );
      return result;
    },
    [settings],
  );

  const saveUserPreset = useCallback(
    async (preset: Omit<StylePreset, "builtIn">) => {
      const saved = await saveCustomPreset({ ...preset, builtIn: false });
      await refreshStorageLists();
      setStatusBanner(`Saved custom preset "${saved.name}".`);
      return saved;
    },
    [refreshStorageLists],
  );

  const removeUserPreset = useCallback(
    async (id: string) => {
      await deleteCustomPreset(id);
      await refreshStorageLists();
      setStatusBanner("Deleted custom preset.");
    },
    [refreshStorageLists],
  );

  const saveCurrentProject = useCallback(
    async (saveAsNew = false, customName?: string): Promise<SavedProject | null> => {
      if (!grid) {
        setErrorMessage("Import an image and generate ASCII output before saving a project.");
        return null;
      }
      try {
        const thumbCanvas = document.createElement("canvas");
        const layout = computeCanvasLogicalSize(grid, settings, 1);
        const zoom = Math.min(1, 320 / Math.max(layout.width, layout.height));
        renderAsciiToCanvas(thumbCanvas, grid, settings, { zoom, dpr: 1 });
        const thumbUrl = thumbCanvas.toDataURL("image/png");

        const saved = await createOrSaveProject({
          id: saveAsNew ? undefined : projectId,
          name: customName ?? projectName,
          settings,
          transform,
          revealConfig,
          cursorConfig,
          waveConfig,
          characterMotionConfig,
          animationConfig,
          imageMeta: activeImage?.meta ?? null,
          imageBlob: activeImage?.blob ?? null,
          thumbnailDataUrl: thumbUrl,
          asciiTextSnapshot: grid.text,
          columns: grid.columns,
          rows: grid.rows,
        });
        setProjectId(saved.id);
        setProjectName(saved.name);
        await refreshStorageLists();
        setStatusBanner(`Saved project "${saved.name}" locally in IndexedDB.`);
        return saved;
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to save project locally.",
        );
        return null;
      }
    },
    [
      activeImage,
      animationConfig,
      characterMotionConfig,
      cursorConfig,
      grid,
      projectId,
      projectName,
      refreshStorageLists,
      revealConfig,
      settings,
      transform,
      waveConfig,
    ],
  );

  const openSavedProject = useCallback(async (project: SavedProject) => {
    setErrorMessage(null);
    setProjectId(project.id);
    setProjectName(project.name);
    setSettings({ ...DEFAULT_ASCII_SETTINGS, ...project.settings });
    setTransform({ ...DEFAULT_IMAGE_TRANSFORM, ...project.transform });
    setRevealConfig({ ...DEFAULT_REVEAL_CONFIG, ...project.revealConfig });
    setCursorConfig({ ...DEFAULT_CURSOR_CONFIG, ...project.cursorConfig });
    setWaveConfig({ ...DEFAULT_WAVE_CONFIG, ...(project.waveConfig ?? {}) });
    setCharacterMotionConfig({
      ...DEFAULT_CHARACTER_MOTION_CONFIG,
      ...(project.characterMotionConfig ?? {}),
    });
    setAnimationConfig({ ...DEFAULT_ANIMATION_CONFIG, ...project.animationConfig });

    if (project.imageBlob) {
      try {
        const item = await importImageFile(
          project.imageBlob,
          project.imageMeta?.name ?? `${project.name}.png`,
        );
        setBatchImages([item]);
        setActiveImageId(item.meta.id);
        setStatusBanner(`Opened project "${project.name}".`);
        return;
      } catch (err) {
        setErrorMessage(
          `Project settings restored, but source image blob could not be decoded: ${err instanceof Error ? err.message : "Unknown error"}`,
        );
      }
    } else {
      setStatusBanner(
        `Opened project "${project.name}" (no embedded source image; upload a photo to re-render).`,
      );
    }
  }, []);

  const duplicateSavedProject = useCallback(
    async (id: string) => {
      await duplicateProject(id);
      await refreshStorageLists();
      setStatusBanner("Duplicated saved project.");
    },
    [refreshStorageLists],
  );

  const deleteSavedProject = useCallback(
    async (id: string) => {
      await deleteProject(id);
      if (projectId === id) setProjectId(undefined);
      await refreshStorageLists();
      setStatusBanner("Deleted project from IndexedDB.");
    },
    [projectId, refreshStorageLists],
  );

  const recoverPendingDraft = useCallback(async () => {
    if (!pendingRecoveryDraft) return;
    setProjectName(pendingRecoveryDraft.projectName);
    setSettings({ ...DEFAULT_ASCII_SETTINGS, ...pendingRecoveryDraft.settings });
    setTransform({ ...DEFAULT_IMAGE_TRANSFORM, ...pendingRecoveryDraft.transform });
    setRevealConfig({ ...DEFAULT_REVEAL_CONFIG, ...pendingRecoveryDraft.revealConfig });
    setCursorConfig({ ...DEFAULT_CURSOR_CONFIG, ...pendingRecoveryDraft.cursorConfig });
    setWaveConfig({ ...DEFAULT_WAVE_CONFIG, ...(pendingRecoveryDraft.waveConfig ?? {}) });
    setCharacterMotionConfig({
      ...DEFAULT_CHARACTER_MOTION_CONFIG,
      ...(pendingRecoveryDraft.characterMotionConfig ?? {}),
    });
    setAnimationConfig({
      ...DEFAULT_ANIMATION_CONFIG,
      ...pendingRecoveryDraft.animationConfig,
    });
    if (pendingRecoveryDraft.imageBlob) {
      try {
        const item = await importImageFile(
          pendingRecoveryDraft.imageBlob,
          pendingRecoveryDraft.imageMeta?.name ?? "recovered-photo.png",
        );
        setBatchImages([item]);
        setActiveImageId(item.meta.id);
      } catch {
        setErrorMessage("Recovered settings, but original draft image could not be decoded.");
      }
    }
    setPendingRecoveryDraft(null);
    setStatusBanner("Recovered your previous local session.");
  }, [pendingRecoveryDraft]);

  const dismissPendingDraft = useCallback(async () => {
    setPendingRecoveryDraft(null);
    await clearAutosaveDraft().catch(() => undefined);
  }, []);

  const updateAppSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setAppSettings((prev) => {
        const next = { ...prev, ...patch };
        saveAppSettings(next);
        performanceManager.setMode(next.performanceMode);
        return next;
      });
    },
    [performanceManager],
  );

  const lockWorkspaceNow = useCallback(() => {
    if (securityConfig.enabled) {
      setIsWorkspaceLocked(true);
    }
  }, [securityConfig.enabled]);

  const unlockWorkspaceNow = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIsWorkspaceLocked(false);
  }, []);

  // Ensure security config changes persist
  const updateSecurityConfigState: React.Dispatch<React.SetStateAction<SecurityLockConfig>> =
    useCallback((val) => {
      setSecurityConfig((prev) => {
        const next = typeof val === "function" ? val(prev) : val;
        saveSecurityLockConfig(next);
        return next;
      });
    }, []);

  // Helper to expose estimated landmarks easily for animation studio
  void estimatePortraitLandmarks;

  const value: StudioContextValue = {
    projectId,
    projectName,
    setProjectName,
    activeImage,
    transformedPixels,
    batchImages,
    selectBatchImage,
    removeBatchImage,
    importFiles,
    importClipboardBlob,
    loadSample,
    loadRecentImage,

    settings,
    updateSettings,
    applyPreset,
    resetSettings,
    canUndo: historyPast.length > 0,
    canRedo: historyFuture.length > 0,
    undo,
    redo,

    transform,
    updateTransform,
    resetTransform,

    grid,
    isConverting,
    isImporting,
    importProgress,
    errorMessage,
    clearError: () => setErrorMessage(null),
    statusBanner,
    setStatusBanner,
    convertCustomImage,

    landmarks,
    showLandmarksOverlay,
    setShowLandmarksOverlay,
    isDetectingLandmarks,
    runFacialDetection,

    revealConfig,
    updateRevealConfig,
    revealTriggerCount,
    triggerRevealPlayback,
    cursorConfig,
    updateCursorConfig,
    waveConfig,
    updateWaveConfig,
    characterMotionConfig,
    updateCharacterMotionConfig,
    animationConfig,
    updateAnimationConfig,

    allPresets,
    customPresets,
    saveUserPreset,
    removeUserPreset,
    projects,
    recentImages,
    saveCurrentProject,
    openSavedProject,
    duplicateSavedProject,
    deleteSavedProject,
    pendingRecoveryDraft,
    recoverPendingDraft,
    dismissPendingDraft,
    refreshStorageLists,

    appSettings,
    updateAppSettings,
    performanceManager,
    perfStats,
    systemPrefersReducedMotion,
    effectiveReducedMotion,

    securityConfig,
    setSecurityConfig: updateSecurityConfigState,
    isWorkspaceLocked,
    lockWorkspaceNow,
    unlockWorkspaceNow,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error("useStudio must be used inside StudioProvider.");
  }
  return ctx;
}
