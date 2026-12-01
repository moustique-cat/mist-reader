// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blankProgress } from "../../../src/core/progress";
import type { TextMeta } from "../../../src/core/types";
import { createLocalStore } from "../../../src/storage";
import type { Store } from "../../../src/storage";
import { createAppState, type AppState } from "../../../src/ui/app-state";
import type { Library } from "../../../src/ui/library";
import {
  createReaderUi,
  openReader,
  wireReader,
  type ReaderUi,
} from "../../../src/ui/reader";
import { pageMarkup, SETTINGS, tick } from "../helpers";

const bodyMarkup = pageMarkup();

const BODY = "one two three four";
const META: TextMeta = {
  title: "Old title",
  wordCount: 4,
  paraCount: 1,
  tokenizer: 1,
  createdAt: 1,
};

let store: Store;
let state: AppState;
let ui: ReaderUi;

beforeEach(async () => {
  localStorage.clear();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 0);
  document.body.innerHTML = bodyMarkup;
  store = createLocalStore(localStorage, window);
  state = createAppState(store, SETTINGS);
  // The same wiring as main.ts: state.texts is the store's own cache.
  store.subscribeLibrary((texts, progress) => {
    state.texts = texts;
    state.progress = progress;
    state.libLoaded = true;
  });
  await store.createText("t", META, BODY, blankProgress(4, 1));
  await tick();
  ui = createReaderUi();
  wireReader(state, ui, {} as Library);
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("reader", () => {
  it("a rename that isn't saved leaves the store's cached title", async () => {
    // Opened as the library opens it, with the store's cached meta.
    openReader(
      state,
      ui,
      "t",
      state.texts.get("t")!,
      BODY,
      blankProgress(4, 1),
    );
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      k: string,
      v: string,
    ) {
      if (k === "mist.v1.text.t")
        throw new DOMException("full", "QuotaExceededError");
      real.call(this, k, v);
    });

    ui.title.value = "New title";
    ui.title.dispatchEvent(new Event("change"));
    await tick();

    expect(ui.note.textContent).toBe(
      "The new title isn’t saved. The browser’s storage for this page is full. Back up, then delete a text you’ve finished to make room.",
    );
    expect(state.reader?.meta.title).toBe("New title");
    expect(state.texts.get("t")?.title).toBe("Old title");
    expect(JSON.parse(localStorage.getItem("mist.v1.text.t")!).title).toBe(
      "Old title",
    );
  });
});
