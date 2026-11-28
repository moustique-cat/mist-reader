import {
  ACTIVE_WINDOW_MS,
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
 * Pressing on the text, the frame loop that lifts the mist while the button is
 * held, and the flushes on letting go and on leaving the page.
 */
export function wireMist(state: AppState, ui: ReaderUi): void {
  /** The pointer whose button is down on the text, if any. */
  let held: number | null = null;

  const frame = (ts: number): void => {
    const r = state.reader;
    if (!r || !r.pressing) {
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

  /** Clears under the pointer, unless the throttle is doing the clearing. */
  const track = (r: ReaderSession, e: PointerEvent): void => {
    if (throttleWpm(r.throttle) > 0) return;
    r.cx = e.clientX;
    r.cy = e.clientY;
    r.lastMove = performance.now();
    if (!r.pressing) {
      r.pressing = true;
      r.last = r.lastMove;
      if (!r.raf) r.raf = requestAnimationFrame(frame);
    }
    hitTest(state, ui);
  };

  // Moving over the text does nothing: the mist lifts only while the button
  // is held down on it. A finger scrolls the page instead, so touch is left out.
  ui.box.addEventListener("pointerdown", (e) => {
    const r = state.reader;
    if (!r || e.pointerType === "touch" || e.button !== 0) return;
    held = e.pointerId;
    // Captured, so letting go outside the text still reaches us.
    ui.box.setPointerCapture(e.pointerId);
    track(r, e);
  });
  ui.box.addEventListener("pointermove", (e) => {
    const r = state.reader;
    if (r && e.pointerId === held) track(r, e);
  });
  const release = (): void => {
    held = null;
    const r = state.reader;
    if (!r) return;
    r.pressing = false;
    r.zone = [];
    updateLens(state, ui);
    flush(state, r, ui);
  };
  const drop = (e: PointerEvent): void => {
    if (e.pointerId === held) release();
  };
  ui.box.addEventListener("pointerup", drop);
  ui.box.addEventListener("pointercancel", drop);
  ui.box.addEventListener("lostpointercapture", drop);
  // A menu opened over the text swallows the pointerup.
  ui.box.addEventListener("contextmenu", release);
  window.addEventListener("blur", release);
  window.addEventListener(
    "scroll",
    () => {
      if (state.reader && state.reader.pressing) hitTest(state, ui);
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
