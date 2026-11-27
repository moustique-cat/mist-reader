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
import { createAppState } from "./ui/app-state";
import { wireBackup } from "./ui/backup";
import { byId } from "./ui/dom";
import { createLibrary } from "./ui/library";

const BLOCKED_NOTE =
  "This browser isn’t letting the page save anything, so texts and progress will be lost when you close it. A private window or blocked site data can cause this.";
const TOUCH_NOTE =
  "Mist Reader works with a mouse or trackpad. On a touch screen the mist won’t lift.";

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
  const library = createLibrary(state, () => {
    throw new Error("The reader is not wired up yet");
  });
  wireBackup(state, byId("keep-msg"));

  let note = persistent ? "" : BLOCKED_NOTE;
  if (touchOnly()) note = (note ? note + " " : "") + TOUCH_NOTE;
  if (note) library.showNote(note);

  store.subscribeLibrary((texts, progress) => {
    state.texts = texts;
    state.progress = progress;
    state.libLoaded = true;
    library.onStoreChange();
  });
  library.onStoreChange();
  library.updatePasteSize();
}

init();
