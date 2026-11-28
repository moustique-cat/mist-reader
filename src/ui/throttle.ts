import {
  MAX_ACTIVE_STEP_S,
  MAX_FRAME_S,
  THROTTLE_KEY_RAMP_S,
  THROTTLE_SOFT_WORDS,
} from "../core/constants";
import { stepFront, throttleWpm } from "../core/throttle";
import type { AppState, ReaderSession } from "./app-state";
import { byId } from "./dom";
import { paint, updateLens, updateStatus, type ReaderUi } from "./reader-view";
import { flush, markDirty } from "./saving";

/** How many words past the first unclear one a frame looks at. */
const WINDOW_WORDS = 64;

/** What is holding the throttle: a pointer, the right arrow key, or nothing. */
let pointer: number | null = null;
let keyRaf = 0;

let driveRaf = 0;
let driveLast = 0;

/** Keeps the front's line in the upper middle of the window. */
function follow(r: ReaderSession): void {
  const w = r.words[Math.floor(r.front)];
  if (!w) return;
  const top = w.el.getBoundingClientRect().top;
  const h = window.innerHeight;
  if (top < h * 0.2 || top > h * 0.55)
    window.scrollTo({
      top: Math.max(0, top + window.scrollY - h * 0.4),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
}

/** Puts the clearing band over the words at the front. */
function band(state: AppState, ui: ReaderUi, r: ReaderSession): void {
  r.zone = [];
  const at = Math.floor(r.front);
  const end = at < r.words.length ? r.paras[r.words[at].p].end : 0;
  for (let i = at; i < end && r.zone.length < THROTTLE_SOFT_WORDS; i++)
    if (r.words[i].c < 1) r.zone.push(i);
  updateLens(state, ui);
}

/** One frame of clearing forward from the first word that is not clear. */
function drive(state: AppState, ui: ReaderUi, ts: number): void {
  driveRaf = 0;
  const r = state.reader;
  const wpm = r ? throttleWpm(r.throttle) : 0;
  if (!r || wpm <= 0) {
    stopDriving(state, ui);
    return;
  }
  driveRaf = requestAnimationFrame((t) => drive(state, ui, t));
  const raw = Math.max(0, (ts - driveLast) / 1000);
  driveLast = ts;
  r.activeMs += Math.min(raw, MAX_ACTIVE_STEP_S) * 1000;
  const n = r.words.length;
  let start = 0;
  while (start < n && r.words[start].c >= 1) start++;
  const win: number[] = [];
  for (let i = start; i < n && i < start + WINDOW_WORDS; i++)
    win.push(r.words[i].c);
  const moved = Math.floor(r.front) !== start;
  const step = stepFront(
    win,
    r.front - start,
    (wpm / 60) * Math.min(MAX_FRAME_S, raw),
  );
  r.front = start + step.front;
  for (const j of step.changed) {
    const w = r.words[start + j];
    w.c = win[j];
    paint(w);
  }
  for (const j of step.completed) {
    r.cleared++;
    r.lastWord = start + j;
  }
  if (step.changed.length) markDirty(state, r, ui);
  if (step.completed.length || moved) {
    band(state, ui, r);
    follow(r);
  }
  if (step.completed.length) updateStatus(state, ui);
}

/** Ends the clearing and saves what it cleared. */
function stopDriving(state: AppState, ui: ReaderUi): void {
  if (driveRaf) cancelAnimationFrame(driveRaf);
  driveRaf = 0;
  const r = state.reader;
  if (!r) return;
  r.zone = [];
  updateLens(state, ui);
  flush(state, r, ui);
}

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
  if (wpm > 0 && !driveRaf) {
    driveLast = performance.now();
    if (r) {
      r.front = -1;
      // The throttle takes over from a press on the text until it is let go:
      // a button still held there would clear whatever scrolls under it.
      r.pressing = false;
      r.zone = [];
    }
    driveRaf = requestAnimationFrame((t) => drive(state, ui, t));
  } else if (wpm <= 0 && driveRaf) stopDriving(state, ui);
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
