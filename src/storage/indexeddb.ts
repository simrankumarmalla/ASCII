const DB_NAME = "ascii-studio-db";
const DB_VERSION = 1;

export type StoreName = "projects" | "presets" | "recentImages" | "drafts";

export interface StorageQuotaStatus {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
}

function assertIndexedDbAvailable(): IDBFactory {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is not supported in this browser environment.");
  }
  return indexedDB;
}

export function openStudioDatabase(): Promise<IDBDatabase> {
  const idb = assertIndexedDbAvailable();
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = idb.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(
        new Error(
          `Failed to open local IndexedDB storage: ${err instanceof Error ? err.message : "Unknown error"}`,
        ),
      );
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("projects")) {
        const store = db.createObjectStore("projects", { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("presets")) {
        db.createObjectStore("presets", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("recentImages")) {
        const store = db.createObjectStore("recentImages", { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("drafts")) {
        db.createObjectStore("drafts", { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        new Error(
          request.error?.message ?? "Unable to access local browser IndexedDB database.",
        ),
      );
  });
}

function formatIdbError(error: DOMException | null, action: string): Error {
  if (error?.name === "QuotaExceededError") {
    return new Error(
      `Browser storage quota exceeded while attempting to ${action}. Delete older saved projects or export them to free local storage.`,
    );
  }
  return new Error(error?.message || `IndexedDB error during ${action}.`);
}

export async function idbPut<T>(storeName: StoreName, value: T): Promise<void> {
  const db = await openStudioDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(formatIdbError(tx.error, `save to ${storeName}`));
      tx.onabort = () => reject(formatIdbError(tx.error, `save to ${storeName}`));
    });
  } finally {
    db.close();
  }
}

export async function idbGet<T>(storeName: StoreName, key: string): Promise<T | null> {
  const db = await openStudioDatabase();
  try {
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(formatIdbError(req.error, `read from ${storeName}`));
    });
  } finally {
    db.close();
  }
}

export async function idbGetAll<T>(storeName: StoreName): Promise<T[]> {
  const db = await openStudioDatabase();
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(formatIdbError(req.error, `list ${storeName}`));
    });
  } finally {
    db.close();
  }
}

export async function idbDelete(storeName: StoreName, key: string): Promise<void> {
  const db = await openStudioDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(formatIdbError(tx.error, `delete from ${storeName}`));
    });
  } finally {
    db.close();
  }
}

export async function getStorageQuotaStatus(): Promise<StorageQuotaStatus> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
    return { supported: false, usageBytes: 0, quotaBytes: 0 };
  }
  try {
    const est = await navigator.storage.estimate();
    return {
      supported: true,
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
    };
  } catch {
    return { supported: false, usageBytes: 0, quotaBytes: 0 };
  }
}
