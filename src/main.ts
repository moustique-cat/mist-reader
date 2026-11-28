import "./fonts";
import "./styles/base.css";
import "./styles/library.css";
import "./styles/reader.css";
import {
  createLocalStore,
  createMemoryStore,
  loadSettings,
  storageWorks,
} from "./storage";
import { wireAdjust } from "./ui/adjust";
import { createAppState } from "./ui/app-state";
import { wireBackup } from "./ui/backup";
import { byId } from "./ui/dom";
import { wireFocus } from "./ui/focus";
import { createLibrary } from "./ui/library";
import { wireMist } from "./ui/mist";
import { createReaderUi, openReader, wireReader } from "./ui/reader";
import { onRemote } from "./ui/saving";
import { wireStartOver } from "./ui/start-over";
import { wireThrottle } from "./ui/throttle";

const BLOCKED_NOTE =
  "This browser isn’t letting the page save anything, so texts and progress will be lost when you close it. A private window or blocked site data can cause this.";
const TOUCH_NOTE =
  "On a touch screen, pressing on a word won’t lift the mist. Use the bar at the bottom of a text instead.";

function touchOnly(): boolean {
  return (
    !!window.matchMedia &&
    window.matchMedia("(pointer: coarse)").matches &&
    !window.matchMedia("(any-pointer: fine)").matches
  );
}

function init(): void {
  const settings = loadSettings();
  const persistent = storageWorks();
  const store = persistent ? createLocalStore() : createMemoryStore();
  const state = createAppState(store, settings);
  const ui = createReaderUi();
  const library = createLibrary(state, (id, meta, body, prog) => {
    library.hide();
    openReader(state, ui, id, meta, body, prog);
  });
  wireBackup(state, byId("keep-msg"));
  wireReader(state, ui, library);
  wireMist(state, ui);
  wireAdjust(state, ui);
  wireStartOver(state, ui);
  wireFocus(state);
  wireThrottle(state, ui);

  let note = persistent ? "" : BLOCKED_NOTE;
  if (touchOnly()) note = (note ? note + " " : "") + TOUCH_NOTE;
  if (note) library.showNote(note);

  store.subscribeLibrary((texts, progress, changedId) => {
    state.texts = texts;
    state.progress = progress;
    state.libLoaded = true;
    library.onStoreChange();
    // Another tab may have saved progress for the open text.
    const r = state.reader;
    if (r && (changedId === null || changedId === r.id)) {
      const p = progress.get(r.id);
      if (p) onRemote(state, ui, p);
    }
  });
  library.onStoreChange();
  library.updatePasteSize();
}

init();
