// The extension's Reader page: the web app's Reader on the text the button
// took from the Page. Nothing from reading is kept: progress lives in memory
// while the page is open, and only the five settings are stored.
import "../fonts";
import "../styles/base.css";
import "../styles/reader.css";
import "./reader-page.css";
import { blankProgress } from "../core/progress";
import { countWords } from "../core/text";
import { TOKENIZER } from "../core/constants";
import { createMemoryStore, loadSettings } from "../storage";
import type { SettingsStorage } from "../storage";
import { wireAdjust } from "../ui/adjust";
import { createAppState } from "../ui/app-state";
import { byId } from "../ui/dom";
import { exitFocus, wireFocus } from "../ui/focus";
import { wireMist } from "../ui/mist";
import { createReaderUi, openReader } from "../ui/reader";
import { wireStartOver } from "../ui/start-over";
import { wireThrottle } from "../ui/throttle";
import { takeOver } from "./hand-over";

/**
 * The extension's own storage, read once here so the Reader can load its
 * settings at once; a change is written back as it is made.
 */
async function settingsStorage(): Promise<SettingsStorage> {
  const saved = await browser.storage.local.get(null);
  return {
    getItem: (key) => (typeof saved[key] === "string" ? saved[key] : null),
    setItem: (key, value) => {
      saved[key] = value;
      browser.storage.local.set({ [key]: value });
    },
  };
}

function backToPage(): void {
  exitFocus();
  history.back();
}

async function init(): Promise<void> {
  const tab = await browser.tabs.getCurrent();
  const text = tab?.id === undefined ? null : await takeOver(tab.id);
  // Firefox was closed since the button was pressed, and the text with it.
  if (!text) return backToPage();

  const storage = await settingsStorage();
  const state = createAppState(
    createMemoryStore(),
    loadSettings(storage),
    storage,
  );
  const ui = createReaderUi();
  wireMist(state, ui);
  wireAdjust(state, ui);
  wireStartOver(state, ui);
  wireFocus(state);
  wireThrottle(state, ui);

  const back = byId("back-btn");
  back.textContent = "← Back to the page";
  back.addEventListener("click", backToPage);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !byId("settings").hidden) return;
    if (document.body.classList.contains("focus")) return;
    backToPage();
  });
  // The extension keeps nothing, so the Start over row doesn't say it saves.
  byId("reset-ask").textContent = "";
  ui.title.readOnly = true;
  ui.title.tabIndex = -1;
  document.title = text.title;

  const n = countWords(text.paras);
  const id = "page";
  openReader(
    state,
    ui,
    id,
    {
      title: text.title,
      wordCount: n,
      paraCount: text.paras.length,
      tokenizer: TOKENIZER,
      createdAt: Date.now(),
    },
    text.paras.join("\n"),
    blankProgress(n, Date.now()),
  );
}

init();
