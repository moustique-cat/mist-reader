// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blankProgress } from "../../../src/core/progress";
import type { Progress, TextMeta } from "../../../src/core/types";
import { createMemoryStore, StoreError } from "../../../src/storage";
import type { Store } from "../../../src/storage";
import {
  createAppState,
  type AppState,
  type ReaderSession,
} from "../../../src/ui/app-state";
import { SAVE_NOTE, showNote } from "../../../src/ui/notes";
import {
  createReaderUi,
  openReader,
  type ReaderUi,
} from "../../../src/ui/reader";
import { flush } from "../../../src/ui/saving";

const page = readFileSync(join(process.cwd(), "index.html"), "utf8");
const bodyMarkup = new DOMParser().parseFromString(page, "text/html").body
  .innerHTML;

const BODY = "one two three four";
const FULL =
  "The browser’s storage for this page is full. Back up, then delete a text you’ve finished to make room.";

function meta(title: string): TextMeta {
  return { title, wordCount: 4, paraCount: 1, tokenizer: 1, createdAt: 1 };
}
function prog(gen: number): Progress {
  return { ...blankProgress(4, 1), gen };
}

let store: Store;
let state: AppState;
let ui: ReaderUi;

/** Opens the text and clears its first word, as holding on it would. */
function openAndClearFirst(id: string, m: TextMeta, p: Progress) {
  openReader(state, ui, id, m, BODY, p);
  const r = state.reader as ReaderSession;
  r.words[0].c = 1;
  r.cleared = 1;
  r.lastWord = 0;
  r.dirty = true;
  return r;
}

beforeEach(() => {
  // Fake timers also hold back openReader's requestAnimationFrame scroll.
  vi.useFakeTimers();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  document.body.innerHTML = bodyMarkup;
  store = createMemoryStore();
  state = createAppState(store, {
    lift: 0.6,
    zone: "medium",
    band: true,
    mist: "medium",
    clear: "hold",
  });
  ui = createReaderUi();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("saving", () => {
  it("flush skips when another tab started over", async () => {
    await store.createText("t", meta("A text"), BODY, prog(3));
    const r = openAndClearFirst("t", meta("A text"), prog(2));
    const write = vi.spyOn(store, "writeProgress");
    const create = vi.spyOn(store, "createText");

    flush(state, r, ui);
    await vi.advanceTimersByTimeAsync(0);

    expect(write).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(store.readProgress("t")).toMatchObject({ gen: 3, levels: "0000" });
  });

  it("flush retries after a failure", async () => {
    await store.createText("t", meta("A text"), BODY, prog(1));
    const r = openAndClearFirst("t", meta("A text"), prog(1));
    const write = vi
      .spyOn(store, "writeProgress")
      .mockRejectedValueOnce(new StoreError("quota_exceeded"));

    flush(state, r, ui);
    expect(write).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(0);
    expect(ui.note.hidden).toBe(false);
    expect(ui.note.textContent).toBe(
      "Your latest progress isn’t saved. " + FULL,
    );
    expect(store.readProgress("t")?.levels).toBe("0000");

    await vi.advanceTimersByTimeAsync(9999);
    expect(write).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(write).toHaveBeenCalledTimes(2);
    expect(ui.note.hidden).toBe(true);
    expect(ui.note.textContent).toBe("");
    expect(store.readProgress("t")?.levels).toBe("z000");
  });

  it("first save failure is retried with createText", async () => {
    const first = meta("Pasted title");
    state.unsaved.set("t", { meta: first, body: BODY });
    const r = openAndClearFirst("t", { ...first }, prog(1));
    // The title field renames the open text; the retried save must carry it.
    r.meta.title = "Renamed";
    showNote(ui.note, "This text isn’t saved. " + FULL);
    ui.note.dataset.kind = SAVE_NOTE;
    const create = vi.spyOn(store, "createText");
    const write = vi.spyOn(store, "writeProgress");

    flush(state, r, ui);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      "t",
      { ...first, title: "Renamed" },
      BODY,
      expect.objectContaining({ gen: 1, levels: "z000", cleared: 1 }),
    );
    expect(write).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(0);
    expect(state.unsaved.size).toBe(0);
    expect(ui.note.hidden).toBe(true);
    await expect(store.readBody("t")).resolves.toBe(BODY);
    expect(store.readProgress("t")?.levels).toBe("z000");
  });
});
