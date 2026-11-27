import type { LibraryListener } from "./store";
import type { Progress, TextMeta } from "../core/types";

export interface Notifier {
  subscribe(cb: LibraryListener, onFirst?: () => void): () => void;
  /** Marks ids changed (or everything, with null); listeners hear once per microtask. */
  changed(id: string | null): void;
}

/** Shared by both stores: initial emit to the new listener, batched emits after. */
export function createNotifier(
  texts: ReadonlyMap<string, TextMeta>,
  progress: ReadonlyMap<string, Progress>,
): Notifier {
  const listeners = new Set<LibraryListener>();
  const pending = new Set<string>();
  let all = false;
  let queued = false;

  function flush(): void {
    queued = false;
    const ids = [...pending];
    const id = !all && ids.length === 1 ? ids[0]! : null;
    pending.clear();
    all = false;
    for (const cb of [...listeners]) cb(texts, progress, id);
  }

  return {
    subscribe(cb, onFirst) {
      if (listeners.size === 0) onFirst?.();
      listeners.add(cb);
      queueMicrotask(() => {
        if (listeners.has(cb)) cb(texts, progress, null);
      });
      return () => {
        listeners.delete(cb);
      };
    },
    changed(id) {
      if (listeners.size === 0) return;
      if (id === null) all = true;
      else pending.add(id);
      if (queued) return;
      queued = true;
      queueMicrotask(flush);
    },
  };
}
