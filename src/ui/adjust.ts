import { CLEARS, MISTS, ZONES } from "../core/constants";
import type { ZoneKey } from "../core/types";
import { saveSetting } from "../storage";
import type { AppState } from "./app-state";
import { byId } from "./dom";
import { hitTest, updateLens, type ReaderUi } from "./reader-view";

/** The Adjust panel: how the mist clears, mist, lift time, clearing width and band. */
export function wireAdjust(state: AppState, ui: ReaderUi): void {
  const s = state.settings;
  const lift = byId<HTMLInputElement>("lift");
  const liftV = byId("lift-v");
  const zones = Object.keys(ZONES) as ZoneKey[];
  const bandOn = byId("band-on");
  const bandOff = byId("band-off");
  const save: typeof saveSetting = (key, value) =>
    saveSetting(key, value, state.settingsStorage);

  ui.box.dataset.mist = s.mist;
  ui.box.dataset.clear = s.clear;

  lift.value = String(s.lift);
  liftV.textContent = s.lift.toFixed(1) + " s";
  lift.addEventListener("input", () => {
    s.lift = parseFloat(lift.value);
    liftV.textContent = s.lift.toFixed(1) + " s";
    save("lift", String(s.lift));
  });

  const paintSeg = (): void => {
    for (const c of CLEARS)
      byId("clear-" + c).setAttribute(
        "aria-pressed",
        c === s.clear ? "true" : "false",
      );
    for (const m of MISTS)
      byId("mist-" + m).setAttribute(
        "aria-pressed",
        m === s.mist ? "true" : "false",
      );
    for (const z of zones)
      byId("zone-" + z).setAttribute(
        "aria-pressed",
        z === s.zone ? "true" : "false",
      );
    bandOn.setAttribute("aria-pressed", s.band ? "true" : "false");
    bandOff.setAttribute("aria-pressed", s.band ? "false" : "true");
  };
  for (const c of CLEARS)
    byId("clear-" + c).addEventListener("click", () => {
      s.clear = c;
      save("clear", c);
      ui.box.dataset.clear = c;
      paintSeg();
      // A cursor left resting on the text must not go on clearing it.
      if (state.reader) state.reader.pressing = false;
      hitTest(state, ui);
    });
  for (const m of MISTS)
    byId("mist-" + m).addEventListener("click", () => {
      s.mist = m;
      save("mist", m);
      ui.box.dataset.mist = m;
      paintSeg();
    });
  for (const z of zones)
    byId("zone-" + z).addEventListener("click", () => {
      s.zone = z;
      save("zone", z);
      paintSeg();
      hitTest(state, ui);
    });
  bandOn.addEventListener("click", () => {
    s.band = true;
    save("band", "on");
    paintSeg();
    updateLens(state, ui);
  });
  bandOff.addEventListener("click", () => {
    s.band = false;
    save("band", "off");
    paintSeg();
    updateLens(state, ui);
  });
  paintSeg();

  const settingsBtn = byId("settings-btn");
  settingsBtn.addEventListener("click", () => {
    const panel = byId("settings");
    const open = panel.hidden;
    panel.hidden = !open;
    settingsBtn.setAttribute("aria-expanded", open ? "true" : "false");
    state.layoutVersion++;
  });
}
