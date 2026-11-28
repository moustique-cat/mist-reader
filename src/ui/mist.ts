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
 * Hover clearing reacts only after the pointer really moves: the reader opens
 * under a resting cursor, and words must not clear before the reader has done
 * anything.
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

/**
 * The pointer on the text, the frame loop that lifts the mist under it, and
 * the flushes on stopping and on leaving the page. The "clear by" setting
 * picks one way or the other: a button held down on the text, or the cursor
 * resting on it. Never both.
 */
export function wireMist(state: AppState, ui: ReaderUi): void {
  /** The pointer whose button is down on the text, if any. */
  let held: number | null = null;
  const hovering = (): boolean => state.settings.clear === "hover";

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

  // Holding: moving over the text does nothing, and the mist lifts only while
  // the button is down on it. Hovering: it lifts wherever the cursor rests.
  // A finger scrolls the page instead, so touch is left out of both.
  ui.box.addEventListener("pointerdown", (e) => {
    const r = state.reader;
    if (!r || hovering() || e.pointerType === "touch" || e.button !== 0) return;
    held = e.pointerId;
    // Captured, so letting go outside the text still reaches us.
    ui.box.setPointerCapture(e.pointerId);
    track(r, e);
  });
  const over = (e: PointerEvent): void => {
    const r = state.reader;
    if (!r) return;
    if (
      hovering() ? e.pointerType !== "touch" && arm(r, e) : e.pointerId === held
    )
      track(r, e);
  };
  ui.box.addEventListener("pointerenter", over);
  ui.box.addEventListener("pointermove", over);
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
  ui.box.addEventListener("pointerleave", () => {
    if (hovering()) release();
  });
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
