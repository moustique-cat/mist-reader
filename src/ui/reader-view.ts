import { ZONES } from "../core/constants";
import { readerStatus } from "../core/summary";
import type { Rect } from "../core/types";
import { lensRect, mistStyle, wordsInZone } from "../core/zone";
import {
  currentPace,
  type AppState,
  type Para,
  type ReaderSession,
  type Word,
} from "./app-state";
import { byId } from "./dom";
import { UndoBar } from "./notes";

// The reader's elements and how its words, status, marker and band are drawn.
// No other reader module is imported here, so all of them can import this.

/** The reader's elements, looked up once. */
export interface ReaderUi {
  /** `#reader`, the whole screen. */
  root: HTMLElement;
  box: HTMLElement;
  paras: HTMLElement;
  lens: HTMLElement;
  marker: HTMLElement;
  status: HTMLElement;
  bar: HTMLElement;
  title: HTMLInputElement;
  /** `#r-note`. */
  note: HTMLElement;
  /** The library's `#note`, repeated in the reader when nothing can be saved. */
  libraryNote: HTMLElement;
  undo: UndoBar;
}

export function createReaderUi(): ReaderUi {
  return {
    root: byId("reader"),
    box: byId("mist-box"),
    paras: byId("paras"),
    lens: byId("lens"),
    marker: byId("marker"),
    status: byId("r-status"),
    bar: byId("r-bar"),
    title: byId<HTMLInputElement>("title-input"),
    note: byId("r-note"),
    libraryNote: byId("note"),
    undo: new UndoBar(
      byId("r-undo"),
      byId("r-undo-msg"),
      byId<HTMLButtonElement>("r-undo-btn"),
      byId<HTMLButtonElement>("r-undo-close"),
    ),
  };
}

export function paint(w: Word): void {
  const m = mistStyle(w.c);
  w.el.className = m.className;
  w.el.style.color = m.color;
  w.el.style.textShadow = m.textShadow;
}

export function updateStatus(state: AppState, ui: ReaderUi): void {
  const r = state.reader;
  if (!r) return;
  const total = r.words.length;
  const done = r.cleared;
  ui.status.textContent = readerStatus(done, total, currentPace(state).wpm);
  ui.bar.style.width = (total ? (100 * done) / total : 0) + "%";
}

/** Puts "You stopped here" over the first word not yet cleared after the last one cleared. */
export function placeMarker(state: AppState, ui: ReaderUi): void {
  ui.marker.hidden = true;
  const r = state.reader;
  if (!r || r.lastWord < 0) {
    if (r) r.markerIdx = -1;
    return;
  }
  let idx = -1;
  for (let i = r.lastWord + 1; i < r.words.length; i++) {
    if (r.words[i].c < 1) {
      idx = i;
      break;
    }
  }
  r.markerIdx = idx;
  if (idx < 0) return;
  const e = r.words[idx].el;
  ui.marker.style.transform =
    "translate(" + e.offsetLeft + "px," + (e.offsetTop - 15) + "px)";
  ui.marker.hidden = false;
}

/** Hides the marker once its word has cleared. */
export function checkMarker(state: AppState, ui: ReaderUi): void {
  const r = state.reader;
  if (r && r.markerIdx >= 0 && r.words[r.markerIdx].c >= 1) {
    r.markerIdx = -1;
    ui.marker.hidden = true;
  }
}

/** The paragraph's word boxes, measured again only when the layout may have moved. */
function geo(state: AppState, r: ReaderSession, para: Para): Rect[] {
  if (para.geo && para.geoV === state.layoutVersion) return para.geo;
  const g = new Array<Rect>(para.end - para.start);
  for (let i = para.start; i < para.end; i++) {
    const e = r.words[i].el;
    g[i - para.start] = {
      x: e.offsetLeft,
      y: e.offsetTop,
      w: e.offsetWidth,
      h: e.offsetHeight,
    };
  }
  para.geo = g;
  para.geoV = state.layoutVersion;
  if (!r.lineHeight || r.lineHeightV !== state.layoutVersion) {
    r.lineHeight = parseFloat(getComputedStyle(para.el).lineHeight) || 36;
    r.lineHeightV = state.layoutVersion;
  }
  return g;
}

/** The pointer in the coordinates of the words' offsets. */
function boxPoint(r: ReaderSession, ui: ReaderUi): { x: number; y: number } {
  const b = ui.box.getBoundingClientRect();
  return {
    x: r.cx - b.left - ui.box.clientLeft,
    y: r.cy - b.top - ui.box.clientTop,
  };
}

/** Finds the words under the pointer and moves the band over them. */
export function hitTest(state: AppState, ui: ReaderUi): void {
  const r = state.reader;
  if (!r) return;
  r.zone = [];
  if (!r.inside) {
    updateLens(state, ui);
    return;
  }
  const el = document.elementFromPoint(r.cx, r.cy);
  const pEl = el ? el.closest("#paras > p") : null;
  if (!pEl) {
    updateLens(state, ui);
    return;
  }
  const para = r.paras[Number(pEl.getAttribute("data-p"))];
  if (!para) {
    updateLens(state, ui);
    return;
  }
  const g = geo(state, r, para);
  const half = ZONES[state.settings.zone];
  r.zone = wordsInZone(g, boxPoint(r, ui), half, r.lineHeight).map(
    (j) => para.start + j,
  );
  updateLens(state, ui);
}

/** The clearing band: a tint over the zone's words that are not yet clear. */
export function updateLens(state: AppState, ui: ReaderUi): void {
  const r = state.reader;
  const rects: Rect[] = [];
  if (r && state.settings.band) {
    for (const i of r.zone) {
      const w = r.words[i];
      if (w.c >= 1) continue;
      const para = r.paras[w.p];
      const g = para.geo?.[i - para.start];
      if (g) rects.push(g);
    }
  }
  const box = lensRect(rects);
  if (!box) {
    ui.lens.classList.remove("on");
    return;
  }
  ui.lens.style.transform =
    "translate(" + (box.x - 6) + "px," + (box.y - 3) + "px)";
  ui.lens.style.width = box.w + 12 + "px";
  ui.lens.style.height = box.h + 6 + "px";
  ui.lens.classList.add("on");
}
