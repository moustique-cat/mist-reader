import {
  ACTIVE_WINDOW_MS,
  ARM_DISTANCE_PX,
  MAX_ACTIVE_STEP_S,
  MAX_FRAME_S,
} from "../core/constants";
import { throttleWpm } from "../core/throttle";
import type { AppState, ReaderSession } from "./app-state";
import {
  hitTest,
  paint,
  updateLens,
  updateStatus,
  type ReaderUi,
} from "./reader-view";
import { flush, markDirty } from "./saving";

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
    }
    r.raf = requestAnimationFrame(frame);
  };

  ui.box.addEventListener("pointerenter", (e) => {
    const r = state.reader;
    if (!r || e.pointerType === "touch" || !arm(r, e)) return;
    if (throttleWpm(r.throttle) > 0) return;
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
    if (!arm(r, e) || throttleWpm(r.throttle) > 0) return;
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
    if (state.reader) hitTest(state, ui);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.reader) flush(state, state.reader, ui);
  });
  window.addEventListener("pagehide", () => {
    if (state.reader) flush(state, state.reader, ui);
  });
}
