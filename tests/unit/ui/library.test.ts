// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { textSummary } from "../../../src/core/summary";
import type { Progress, TextMeta } from "../../../src/core/types";
import { createMemoryStore } from "../../../src/storage";
import type { Store } from "../../../src/storage";
import {
  createAppState,
  currentPace,
  type AppState,
} from "../../../src/ui/app-state";
import { createLibrary, type Library } from "../../../src/ui/library";

const page = readFileSync(join(process.cwd(), "index.html"), "utf8");
const bodyMarkup = new DOMParser().parseFromString(page, "text/html").body
  .innerHTML;

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
async function microtasks(n: number): Promise<void> {
  for (let i = 0; i < n; i++) await Promise.resolve();
}

function meta(title: string, wordCount: number, createdAt: number): TextMeta {
  return { title, wordCount, paraCount: 1, tokenizer: 1, createdAt };
}
function prog(levels: string, updatedAt: number): Progress {
  const cleared = [...levels].filter((c) => c === "z").length;
  return {
    gen: 1,
    levels,
    cleared,
    lastWord: cleared - 1,
    activeMs: 0,
    wordCount: levels.length,
    updatedAt,
  };
}

let store: Store;
let state: AppState;
let library: Library;
let list: HTMLElement;

beforeEach(async () => {
  document.body.innerHTML = bodyMarkup;
  store = createMemoryStore();
  state = createAppState(store, {
    lift: 0.6,
    zone: "medium",
    band: true,
    mist: "medium",
    clear: "hold",
  });
  library = createLibrary(state, () => {
    throw new Error("the reader is not part of this test");
  });
  // The same wiring as main.ts.
  store.subscribeLibrary((texts, progress) => {
    state.texts = texts;
    state.progress = progress;
    state.libLoaded = true;
    library.onStoreChange();
  });
  const now = Date.now();
  await store.createText(
    "old",
    meta("Older text", 4, now - 5000),
    "one two three four",
    prog("zz00", now - 4000),
  );
  await store.createText(
    "new",
    meta("Newer text", 3, now - 3000),
    "five six seven",
    prog("000", now - 2000),
  );
  await tick();
  list = document.getElementById("text-list") as HTMLElement;
});

describe("library", () => {
  it("renders items newest first with summary lines", () => {
    const items = list.querySelectorAll(".item");
    expect(items).toHaveLength(2);
    expect(
      [...list.querySelectorAll(".t-title")].map((t) => t.textContent),
    ).toEqual(["Newer text", "Older text"]);
    const wpm = currentPace(state).wpm;
    const lines = [...list.querySelectorAll(".t-meta")].map(
      (m) => m.textContent,
    );
    expect(lines).toEqual([
      textSummary(state.texts.get("new")!, state.progress.get("new"), wpm).line,
      textSummary(state.texts.get("old")!, state.progress.get("old"), wpm).line,
    ]);
    expect(lines[1]).toContain("50% read");
    expect(document.getElementById("empty")!.hidden).toBe(true);
  });

  it("does not render while hidden", async () => {
    library.hide();
    expect(library.isVisible()).toBe(false);
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((r) => records.push(...r));
    observer.observe(list, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
    });
    await store.writeProgress("old", prog("zzzz", Date.now()));
    await microtasks(2);
    records.push(...observer.takeRecords());
    expect(records).toHaveLength(0);

    library.show();
    records.push(...observer.takeRecords());
    observer.disconnect();
    expect(library.isVisible()).toBe(true);
    expect(records.filter((r) => r.removedNodes.length > 0)).toHaveLength(1);
    expect(list.querySelector(".item .t-title")!.textContent).toBe(
      "Older text",
    );
    expect(list.querySelector(".item .t-meta")!.textContent).toContain(
      "finished",
    );
  });

  it("delete asks first", () => {
    const item = list.querySelector(".item") as HTMLElement;
    const del = item.querySelector<HTMLButtonElement>(
      'button[aria-label="Delete Newer text"]',
    )!;
    del.click();
    const shown = list.querySelector(".item") as HTMLElement;
    const confirm = shown.querySelector(".confirm") as HTMLElement;
    expect(confirm.querySelector("span")!.textContent).toBe(
      "Delete this text?",
    );
    expect(
      [...confirm.querySelectorAll("button")].map((b) => b.textContent),
    ).toEqual(["Delete", "Cancel"]);
    expect(shown.querySelector('button[aria-label^="Delete "]')).toBeNull();
    expect(state.texts.has("new")).toBe(true);
  });

  it("hiding drops a pending delete and the undo bar", async () => {
    const undoBar = document.getElementById("undo-bar") as HTMLElement;
    list
      .querySelector<HTMLButtonElement>('button[aria-label^="Delete "]')!
      .click();
    list.querySelector<HTMLButtonElement>(".confirm .btn.primary")!.click();
    await tick();
    expect(undoBar.hidden).toBe(false);
    expect(list.querySelectorAll(".item")).toHaveLength(1);

    list
      .querySelector<HTMLButtonElement>('button[aria-label^="Delete "]')!
      .click();
    expect(list.querySelector(".confirm")).not.toBeNull();
    library.hide();
    expect(undoBar.hidden).toBe(true);
    library.show();
    expect(list.querySelector(".confirm")).toBeNull();
  });
});
