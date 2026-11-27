import { decodeLevels } from "../core/levels";
import type { Progress, TextMeta } from "../core/types";
import type { AppState, ReaderSession } from "./app-state";
import { byId } from "./dom";
import { exitFocus } from "./focus";
import type { Library } from "./library";
import { errorText, showNote } from "./notes";
import { paint, placeMarker, updateStatus, type ReaderUi } from "./reader-view";
import { flush } from "./saving";
import { closeReset } from "./start-over";

export { createReaderUi, type ReaderUi } from "./reader-view";

/**
 * Shows the text in the reader. The caller hides the library first, which
 * also drops its pending delete and undo bar.
 */
export function openReader(
  state: AppState,
  ui: ReaderUi,
  id: string,
  meta: TextMeta,
  body: string,
  prog: Progress,
): void {
  if (state.reader) closeReader(state, ui);
  const paras = body.split("\n");
  const r: ReaderSession = {
    id,
    // A copy: a rename must not reach the store's cache unless it is saved.
    meta: { ...meta },
    words: [],
    paras: [],
    gen: prog.gen || 1,
    lastWord: typeof prog.lastWord === "number" ? prog.lastWord : -1,
    activeMs: prog.activeMs || 0,
    cleared: 0,
    dirty: false,
    saveTimer: 0,
    inside: false,
    armed: false,
    anchor: null,
    cx: 0,
    cy: 0,
    last: 0,
    lastMove: 0,
    raf: 0,
    zone: [],
    lastWritten: prog.levels || "",
    markerIdx: -1,
    lineHeight: 0,
    lineHeightV: -1,
  };
  state.reader = r;
  ui.paras.textContent = "";
  const frag = document.createDocumentFragment();
  paras.forEach((text, pi) => {
    const pEl = document.createElement("p");
    pEl.setAttribute("data-p", String(pi));
    const start = r.words.length;
    text.split(" ").forEach((word, k) => {
      if (k) pEl.appendChild(document.createTextNode(" "));
      const s = document.createElement("span");
      s.className = "w";
      s.textContent = word;
      pEl.appendChild(s);
      r.words.push({ el: s, c: 0, p: pi });
    });
    r.paras.push({ el: pEl, start, end: r.words.length, geo: null, geoV: -1 });
    frag.appendChild(pEl);
  });
  ui.paras.appendChild(frag);
  const cs = decodeLevels(prog.levels, r.words.length);
  r.words.forEach((w, i) => {
    w.c = cs[i];
    if (cs[i] > 0) paint(w);
    if (cs[i] >= 1) r.cleared++;
  });
  ui.title.value = meta.title || "";
  ui.root.hidden = false;
  ui.undo.hide();
  showNote(
    ui.note,
    state.store.persistent ? "" : (ui.libraryNote.textContent ?? ""),
  );
  delete ui.note.dataset.kind;
  closeReset();
  state.layoutVersion++;
  updateStatus(state, ui);
  placeMarker(state, ui);
  requestAnimationFrame(() => resumeScroll(state));
  if (document.fonts?.ready)
    document.fonts.ready.then(() => {
      const cur = state.reader;
      if (cur && cur.id === id) {
        state.layoutVersion++;
        placeMarker(state, ui);
        if (!cur.lastMove) resumeScroll(state);
      }
    });
}

/** Scrolls so the last cleared word sits 40% down the window, else to the top. */
export function resumeScroll(state: AppState): void {
  const r = state.reader;
  if (!r) return;
  const target =
    r.lastWord >= 0 && r.lastWord < r.words.length
      ? r.words[r.lastWord].el
      : null;
  if (!target) {
    window.scrollTo(0, 0);
    return;
  }
  const y =
    target.getBoundingClientRect().top +
    window.scrollY -
    window.innerHeight * 0.4;
  window.scrollTo(0, Math.max(0, y));
}

/** Stops the open text and saves what is unsaved. */
export function closeReader(state: AppState, ui: ReaderUi): void {
  const r = state.reader;
  if (!r) return;
  r.inside = false;
  if (r.raf) cancelAnimationFrame(r.raf);
  if (r.saveTimer) {
    clearTimeout(r.saveTimer);
    r.saveTimer = 0;
  }
  flush(state, r, ui);
  state.reader = null;
  ui.lens.classList.remove("on");
  ui.marker.hidden = true;
}

export function backToLibrary(
  state: AppState,
  ui: ReaderUi,
  library: Library,
): void {
  exitFocus();
  closeReader(state, ui);
  ui.root.hidden = true;
  library.show();
  showNote(ui.note, "");
  window.scrollTo(0, 0);
}

/** The back button and the title field. */
export function wireReader(
  state: AppState,
  ui: ReaderUi,
  library: Library,
): void {
  byId("back-btn").addEventListener("click", () =>
    backToLibrary(state, ui, library),
  );
  ui.title.addEventListener("change", () => {
    const r = state.reader;
    if (!r) return;
    const t = ui.title.value.trim() || "Untitled";
    const id = r.id;
    ui.title.value = t;
    r.meta.title = t;
    if (state.unsaved.has(id)) return; // the title goes out with the retried first save
    state.store.updateMeta(id, { title: t }).catch((e: unknown) => {
      if (state.reader && state.reader.id === id)
        showNote(ui.note, "The new title isn’t saved. " + errorText(e));
    });
  });
  ui.title.addEventListener("keydown", (e) => {
    if (e.key === "Enter") ui.title.blur();
  });
}
