import { SAVE_EVERY_MS, SAVE_RETRY_MS } from "../core/constants";
import { encodeLevels } from "../core/levels";
import { progressToSave, remoteUpdate } from "../core/progress";
import type { Progress } from "../core/types";
import type { AppState, ReaderSession } from "./app-state";
import { updateLens } from "./mist";
import { errorText, SAVE_NOTE, showNote } from "./notes";
import { checkMarker, paint, updateStatus, type ReaderUi } from "./reader";

/** Notes unsaved progress; it goes out within SAVE_EVERY_MS. */
export function markDirty(
  state: AppState,
  r: ReaderSession,
  ui: ReaderUi,
): void {
  r.dirty = true;
  if (!r.saveTimer)
    r.saveTimer = setTimeout(() => {
      r.saveTimer = 0;
      flush(state, r, ui);
    }, SAVE_EVERY_MS);
}

/**
 * Saves the session's progress. Everything up to the store call is
 * synchronous, so a flush during page close still lands.
 */
export function flush(state: AppState, r: ReaderSession, ui: ReaderUi): void {
  if (!r.dirty) return;
  r.dirty = false;
  const data = progressToSave(
    {
      gen: r.gen,
      levels: encodeLevels(r.words.map((w) => w.c)),
      lastWord: r.lastWord,
      activeMs: r.activeMs,
      wordCount: r.words.length,
    },
    state.store.readProgress(r.id),
    Date.now(),
  );
  // A newer start-over in another tab wins; onRemote adopts it.
  if (!data) return;
  r.lastWritten = data.levels;
  const first = state.unsaved.get(r.id);
  const write = first
    ? state.store
        .createText(
          r.id,
          { ...first.meta, title: r.meta.title },
          first.body,
          data,
        )
        .then(() => {
          state.unsaved.delete(r.id);
        })
    : state.store.writeProgress(r.id, data);
  write.then(
    () => {
      if (state.reader === r && ui.note.dataset.kind === SAVE_NOTE) {
        showNote(ui.note, "");
        delete ui.note.dataset.kind;
      }
    },
    (e: unknown) => {
      r.dirty = true;
      if (state.reader === r) {
        showNote(ui.note, "Your latest progress isn’t saved. " + errorText(e));
        ui.note.dataset.kind = SAVE_NOTE;
      }
      setTimeout(() => flush(state, r, ui), SAVE_RETRY_MS);
    },
  );
}

/** Adopts progress another tab saved for the open text. */
export function onRemote(state: AppState, ui: ReaderUi, p: Progress): void {
  const r = state.reader;
  if (!r || p.levels === r.lastWritten) return;
  const u = remoteUpdate({ gen: r.gen, cs: r.words.map((w) => w.c) }, p);
  if (!u) return;
  if (u.kind === "reset") {
    r.gen = u.gen;
    r.cleared = 0;
    r.lastWord = u.lastWord;
    r.words.forEach((w, i) => {
      w.c = u.cs[i];
      paint(w);
      if (w.c >= 1) r.cleared++;
    });
  } else {
    r.words.forEach((w, i) => {
      if (u.cs[i] > w.c) {
        const was = w.c;
        w.c = u.cs[i];
        paint(w);
        if (w.c >= 1 && was < 1) r.cleared++;
      }
    });
  }
  r.lastWritten = p.levels;
  updateLens(state, ui);
  updateStatus(state, ui);
  checkMarker(state, ui);
}
