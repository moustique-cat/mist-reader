import { STORAGE_PREFIX as PFX } from "../core/constants";
import type { Progress, TextMeta } from "../core/types";
import { StoreError, toStoreError } from "./errors";
import { createNotifier } from "./notifier";
import type { Store } from "./store";

export function storageWorks(storage?: Storage): boolean {
  try {
    const s = storage ?? localStorage;
    s.setItem(PFX + "probe", "1");
    s.removeItem(PFX + "probe");
    return true;
  } catch {
    return false;
  }
}

/**
 * Keeps the library maps in memory: loaded once on the first subscribe, then
 * updated in place after each write and from `storage` events of other tabs.
 */
export function createLocalStore(
  storage: Storage = localStorage,
  win: Window = window,
): Store {
  const texts = new Map<string, TextMeta>();
  const progress = new Map<string, Progress>();
  const notifier = createNotifier(texts, progress);
  let loaded = false;

  const get = <T>(k: string): T | null => {
    const v = storage.getItem(PFX + k);
    return v === null ? null : (JSON.parse(v) as T);
  };
  const put = (k: string, v: unknown): void =>
    storage.setItem(PFX + k, JSON.stringify(v));

  /** Reads one text./prog. entry into its map; a corrupt or missing one is dropped. */
  function loadEntry(rest: string): string | null {
    const kind = rest.slice(0, 5);
    const id = rest.slice(5);
    if (kind !== "text." && kind !== "prog.") return null;
    const map = kind === "text." ? texts : progress;
    try {
      const v = get<TextMeta & Progress>(rest);
      if (v === null) map.delete(id);
      else map.set(id, v);
    } catch {
      map.delete(id); // corrupt JSON: skipped, as when listing
    }
    return id;
  }

  function loadAll(): void {
    texts.clear();
    progress.clear();
    try {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith(PFX)) loadEntry(k.slice(PFX.length));
      }
      loaded = true;
    } catch {
      // storage unreadable: list nothing and retry on the next subscribe
    }
  }

  win.addEventListener("storage", (e) => {
    if (!loaded || (e.storageArea && e.storageArea !== storage)) return;
    if (e.key === null) {
      loadAll();
      notifier.changed(null);
    } else if (e.key.startsWith(PFX)) {
      const id = loadEntry(e.key.slice(PFX.length));
      if (id !== null) notifier.changed(id);
    }
  });

  function run(id: string, fn: () => void): Promise<void> {
    try {
      fn();
    } catch (e) {
      return Promise.reject(toStoreError(e));
    }
    notifier.changed(id);
    return Promise.resolve();
  }

  return {
    persistent: true,
    subscribeLibrary: (cb) =>
      notifier.subscribe(cb, () => {
        if (!loaded) loadAll();
      }),
    readBody(id) {
      try {
        const b = get<unknown>("body." + id);
        // A body that isn't a string can't be shown: treat it as gone.
        return typeof b === "string"
          ? Promise.resolve(b)
          : Promise.reject(new StoreError("missing"));
      } catch (e) {
        return Promise.reject(toStoreError(e));
      }
    },
    readProgress(id) {
      try {
        return get<Progress>("prog." + id);
      } catch {
        return null;
      }
    },
    createText: (id, meta, body, prog) =>
      run(id, () => {
        try {
          put("body." + id, body);
          put("prog." + id, prog);
          put("text." + id, meta);
        } catch (e) {
          try {
            for (const k of ["body.", "prog.", "text."])
              storage.removeItem(PFX + k + id);
          } catch {
            // best effort: the original write error is the one to report
          }
          throw e;
        }
        progress.set(id, { ...prog });
        texts.set(id, { ...meta });
      }),
    updateMeta: (id, patch) =>
      run(id, () => {
        const m = get<TextMeta>("text." + id);
        if (!m) return;
        const next = { ...m, ...patch };
        put("text." + id, next);
        texts.set(id, next);
      }),
    writeProgress: (id, data) =>
      run(id, () => {
        put("prog." + id, data);
        progress.set(id, { ...data });
      }),
    deleteText: (id) =>
      run(id, () => {
        for (const k of ["text.", "prog.", "body."])
          storage.removeItem(PFX + k + id);
        texts.delete(id);
        progress.delete(id);
      }),
  };
}
