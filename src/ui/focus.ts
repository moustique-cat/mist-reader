import type { AppState } from "./app-state";
import { byId } from "./dom";
import { placeMarker, type ReaderUi } from "./reader-view";

export function exitFocus(): void {
  document.body.classList.remove("focus");
  byId("exit-focus-btn").hidden = true;
  if (document.fullscreenElement && document.exitFullscreen)
    document.exitFullscreen().catch(() => {});
}

/** Focus mode: the reading column alone, full screen where the browser allows it. */
export function wireFocus(state: AppState, ui: ReaderUi): void {
  byId("focus-btn").addEventListener("click", () => {
    document.body.classList.add("focus");
    byId("exit-focus-btn").hidden = false;
    byId("settings").hidden = true;
    byId("settings-btn").setAttribute("aria-expanded", "false");
    const el = document.documentElement;
    if (el.requestFullscreen) {
      try {
        // Older browsers return nothing, and some refuse outright.
        const p: Promise<void> | undefined = el.requestFullscreen();
        p?.catch(() => {});
      } catch {
        // not allowed here: focus mode still works without full screen
      }
    }
    state.layoutVersion++;
  });
  byId("exit-focus-btn").addEventListener("click", exitFocus);
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) {
      document.body.classList.remove("focus");
      byId("exit-focus-btn").hidden = true;
    }
    state.layoutVersion++;
    if (state.reader) placeMarker(state, ui);
  });
}
