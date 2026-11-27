import type { AppState } from "./app-state";
import { byId } from "./dom";
import { updateLens } from "./mist";
import { paint, placeMarker, updateStatus, type ReaderUi } from "./reader";
import { flush } from "./saving";

/** Puts the Start over row back to its question. */
export function closeReset(): void {
  byId("reset-confirm").hidden = true;
  byId("reset-btn").hidden = false;
  byId("reset-ask").hidden = false;
}

/** Start over, with a confirmation first and an undo after. */
export function wireStartOver(state: AppState, ui: ReaderUi): void {
  const resetBtn = byId("reset-btn");
  resetBtn.addEventListener("click", () => {
    byId("reset-confirm").hidden = false;
    resetBtn.hidden = true;
    byId("reset-ask").hidden = true;
  });
  byId("reset-no").addEventListener("click", closeReset);
  byId("reset-yes").addEventListener("click", () => {
    closeReset();
    const r = state.reader;
    if (!r) return;
    const prev = { cs: r.words.map((w) => w.c), lastWord: r.lastWord };
    const stored = state.store.readProgress(r.id);
    // Above any start-over saved elsewhere, so this one wins everywhere.
    r.gen = Math.max(r.gen, stored?.gen || 1) + 1;
    r.words.forEach((w) => {
      w.c = 0;
      paint(w);
    });
    r.cleared = 0;
    r.lastWord = -1;
    updateStatus(state, ui);
    placeMarker(state, ui);
    updateLens(state, ui);
    r.dirty = true;
    flush(state, r, ui);
    ui.undo.show("The mist is back over the whole text.", () => {
      if (state.reader !== r) return;
      r.gen += 1;
      r.cleared = 0;
      r.words.forEach((w, i) => {
        w.c = prev.cs[i];
        paint(w);
        if (w.c >= 1) r.cleared++;
      });
      r.lastWord = prev.lastWord;
      updateStatus(state, ui);
      placeMarker(state, ui);
      updateLens(state, ui);
      r.dirty = true;
      flush(state, r, ui);
    });
    window.scrollTo(0, 0);
  });
}
