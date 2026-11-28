import { THROTTLE_KEY_RAMP_S } from "../core/constants";
import { throttleWpm } from "../core/throttle";
import type { AppState } from "./app-state";
import { byId } from "./dom";
import type { ReaderUi } from "./reader-view";

/** What is holding the throttle: a pointer, the right arrow key, or nothing. */
let pointer: number | null = null;
let keyRaf = 0;

/** Moves the grip and says so to assistive technology. */
function setPos(state: AppState, ui: ReaderUi, pos: number): void {
  const r = state.reader;
  const p = r ? Math.max(0, Math.min(1, pos)) : 0;
  if (r) r.throttle = p;
  const wpm = throttleWpm(p);
  ui.throttle.style.setProperty("--t", String(p));
  ui.throttle.classList.toggle("held", pointer !== null || keyRaf !== 0);
  ui.grip.setAttribute("aria-valuenow", String(Math.round(wpm)));
  ui.grip.setAttribute(
    "aria-valuetext",
    wpm > 0
      ? "About " + Math.round(wpm / 10) * 10 + " words a minute"
      : "Stopped",
  );
}

/** Lets go of the throttle: the grip springs back to rest. */
export function releaseThrottle(state: AppState, ui: ReaderUi): void {
  pointer = null;
  if (keyRaf) cancelAnimationFrame(keyRaf);
  keyRaf = 0;
  setPos(state, ui, 0);
}

function typing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA")
  );
}

/** The throttle bar: dragging its grip, or holding the right arrow key. */
export function wireThrottle(state: AppState, ui: ReaderUi): void {
  const track = byId("throttle-track");
  /** Where on the grip it was picked up, so it does not jump under the pointer. */
  let grab = 0;

  const fromPointer = (e: PointerEvent): number => {
    const t = track.getBoundingClientRect();
    const w = ui.grip.offsetWidth;
    return (e.clientX - grab - t.left - w / 2) / Math.max(1, t.width - w);
  };

  track.addEventListener("pointerdown", (e) => {
    if (!state.reader || e.button !== 0 || pointer !== null) return;
    e.preventDefault();
    releaseThrottle(state, ui);
    grab = 0;
    if (e.target === ui.grip) {
      const g = ui.grip.getBoundingClientRect();
      grab = e.clientX - (g.left + g.width / 2);
    }
    pointer = e.pointerId;
    track.setPointerCapture(e.pointerId);
    setPos(state, ui, fromPointer(e));
  });
  track.addEventListener("pointermove", (e) => {
    if (e.pointerId === pointer) setPos(state, ui, fromPointer(e));
  });
  const drop = (e: PointerEvent): void => {
    if (e.pointerId === pointer) releaseThrottle(state, ui);
  };
  track.addEventListener("pointerup", drop);
  track.addEventListener("pointercancel", drop);
  track.addEventListener("lostpointercapture", drop);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" || !state.reader || typing(e.target)) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (keyRaf || pointer !== null) return;
    const start = performance.now();
    const ramp = (ts: number): void => {
      keyRaf = requestAnimationFrame(ramp);
      setPos(state, ui, (ts - start) / (THROTTLE_KEY_RAMP_S * 1000));
    };
    keyRaf = requestAnimationFrame(ramp);
  });
  document.addEventListener("keyup", (e) => {
    if (e.key === "ArrowRight" && keyRaf) releaseThrottle(state, ui);
  });

  window.addEventListener("blur", () => releaseThrottle(state, ui));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) releaseThrottle(state, ui);
  });
}
