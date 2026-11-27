import {
  ACTIVE_WINDOW_MS,
  ARM_DISTANCE_PX,
  MAX_ACTIVE_STEP_S,
  MAX_FRAME_S,
  ZONES,
} from "../core/constants";
import type { Rect } from "../core/types";
import { lensRect, wordsInZone } from "../core/zone";
import type { AppState, Para, ReaderSession } from "./app-state";
import {
  checkMarker,
  paint,
  placeMarker,
  updateStatus,
  type ReaderUi,
} from "./reader";
import { flush, markDirty } from "./saving";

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

/**
 * The mist reacts only after the pointer really moves: the reader opens under
 * a resting cursor, and words must not clear before the reader has done anything.
 */
function arm(r: ReaderSession, e: PointerEvent): boolean {
  if (r.armed) return true;
  if (!r.anchor) {
    r.anchor = { x: e.clientX, y: e.clientY };
    return false;
  }
  if (
    Math.abs(e.clientX - r.anchor.x) + Math.abs(e.clientY - r.anchor.y) <
    ARM_DISTANCE_PX
  )
    return false;
  r.armed = true;
  return true;
}

/** Pointer tracking, the frame loop that lifts the mist, and the flushes on leaving. */
export function wireMist(state: AppState, ui: ReaderUi): void {
  const frame = (ts: number): void => {
    const r = state.reader;
    if (!r || !r.inside) {
      if (r) r.raf = 0;
      return;
    }
    const raw = Math.max(0, (ts - r.last) / 1000);
    r.last = ts;
    const dt = Math.min(MAX_FRAME_S, raw);
    let changed = false;
    let completed = false;
    let working = false;
    for (const i of r.zone) {
      const w = r.words[i];
      if (w.c >= 1) continue;
      working = true;
      w.c = Math.min(1, w.c + dt / state.settings.lift);
      paint(w);
      changed = true;
      if (w.c >= 1) {
        r.cleared++;
        r.lastWord = i;
        completed = true;
      }
    }
    if (working || ts - r.lastMove < ACTIVE_WINDOW_MS)
      r.activeMs += Math.min(raw, MAX_ACTIVE_STEP_S) * 1000;
    if (changed) markDirty(state, r, ui);
    if (completed) {
      updateLens(state, ui);
      updateStatus(state, ui);
      checkMarker(state, ui);
    }
    r.raf = requestAnimationFrame(frame);
  };

  ui.box.addEventListener("pointerenter", (e) => {
    const r = state.reader;
    if (!r || e.pointerType === "touch" || !arm(r, e)) return;
    r.cx = e.clientX;
    r.cy = e.clientY;
    r.inside = true;
    r.last = performance.now();
    r.lastMove = r.last;
    hitTest(state, ui);
    if (!r.raf) r.raf = requestAnimationFrame(frame);
  });
  ui.box.addEventListener("pointermove", (e) => {
    const r = state.reader;
    if (!r || e.pointerType === "touch") return;
    if (!arm(r, e)) return;
    r.cx = e.clientX;
    r.cy = e.clientY;
    r.lastMove = performance.now();
    if (!r.inside) {
      r.inside = true;
      r.last = r.lastMove;
      if (!r.raf) r.raf = requestAnimationFrame(frame);
    }
    hitTest(state, ui);
  });
  const leave = (): void => {
    const r = state.reader;
    if (!r) return;
    r.inside = false;
    r.zone = [];
    updateLens(state, ui);
    flush(state, r, ui);
  };
  ui.box.addEventListener("pointerleave", leave);
  window.addEventListener("blur", leave);
  window.addEventListener(
    "scroll",
    () => {
      if (state.reader && state.reader.inside) hitTest(state, ui);
    },
    { passive: true },
  );
  window.addEventListener("resize", () => {
    state.layoutVersion++;
    if (state.reader) {
      hitTest(state, ui);
      placeMarker(state, ui);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.reader) flush(state, state.reader, ui);
  });
  window.addEventListener("pagehide", () => {
    if (state.reader) flush(state, state.reader, ui);
  });
}
