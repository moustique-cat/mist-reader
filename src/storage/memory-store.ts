import type { Progress, TextMeta } from "../core/types";
import { StoreError } from "./errors";
import { createNotifier } from "./notifier";
import type { Store } from "./store";

/** Fallback when localStorage is unavailable: nothing survives a reload. */
export function createMemoryStore(): Store {
  const texts = new Map<string, TextMeta>();
  const progress = new Map<string, Progress>();
  const bodies = new Map<string, string>();
  const notifier = createNotifier(texts, progress);
  return {
    persistent: false,
    subscribeLibrary: (cb) => notifier.subscribe(cb),
    readBody(id) {
      const b: unknown = bodies.get(id);
      return typeof b === "string"
        ? Promise.resolve(b)
        : Promise.reject(new StoreError("missing"));
    },
    readProgress: (id) => progress.get(id) ?? null,
    createText(id, meta, body, prog) {
      bodies.set(id, body);
      progress.set(id, { ...prog });
      texts.set(id, { ...meta });
      notifier.changed(id);
      return Promise.resolve();
    },
    updateMeta(id, patch) {
      const m = texts.get(id);
      if (m) {
        texts.set(id, { ...m, ...patch });
        notifier.changed(id);
      }
      return Promise.resolve();
    },
    writeProgress(id, data) {
      progress.set(id, { ...data });
      notifier.changed(id);
      return Promise.resolve();
    },
    deleteText(id) {
      texts.delete(id);
      progress.delete(id);
      bodies.delete(id);
      notifier.changed(id);
      return Promise.resolve();
    },
  };
}
