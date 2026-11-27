// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLocalStore, createMemoryStore } from "../../../src/storage";
import type { LibraryListener, Store } from "../../../src/storage";
import type { Progress, TextMeta } from "../../../src/core/types";

const meta: TextMeta = {
  title: "Old",
  wordCount: 3,
  paraCount: 1,
  tokenizer: 1,
  createdAt: 100,
};
const prog: Progress = {
  gen: 1,
  levels: "zzz",
  cleared: 3,
  lastWord: 2,
  activeMs: 500,
};
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe.each<[string, () => Store]>([
  ["local", () => createLocalStore(localStorage, window)],
  ["memory", createMemoryStore],
])("Store contract: %s", (_name, make) => {
  let store: Store;
  let cb: ReturnType<typeof vi.fn<LibraryListener>>;
  beforeEach(() => {
    localStorage.clear();
    store = make();
    cb = vi.fn<LibraryListener>();
  });
  afterEach(() => localStorage.clear());

  it("first subscribe emits empty maps and null", async () => {
    store.subscribeLibrary(cb);
    await tick();
    expect(cb).toHaveBeenCalledTimes(1);
    const [texts, progress, changed] = cb.mock.calls[0]!;
    expect(texts.size).toBe(0);
    expect(progress.size).toBe(0);
    expect(changed).toBeNull();
  });

  it("createText notifies with the new entry and its id", async () => {
    store.subscribeLibrary(cb);
    await tick();
    await store.createText("a", meta, "one two three", prog);
    await tick();
    const [texts, progress, changed] = cb.mock.lastCall!;
    expect(texts.get("a")).toEqual(meta);
    expect(progress.get("a")).toEqual(prog);
    expect(changed).toBe("a");
  });

  it("readBody resolves the body and rejects missing ids", async () => {
    await store.createText("a", meta, "one two three", prog);
    await expect(store.readBody("a")).resolves.toBe("one two three");
    await expect(store.readBody("zz")).rejects.toMatchObject({
      code: "missing",
    });
  });

  it("readBody rejects a stored body that is not a string", async () => {
    await store.createText(
      "a",
      meta,
      { not: "text" } as unknown as string,
      prog,
    );
    await store.createText("b", meta, 5 as unknown as string, prog);
    await expect(store.readBody("a")).rejects.toMatchObject({
      code: "missing",
    });
    await expect(store.readBody("b")).rejects.toMatchObject({
      code: "missing",
    });
  });

  it("updateMeta keeps the other fields", async () => {
    store.subscribeLibrary(cb);
    await store.createText("a", meta, "b", prog);
    await store.updateMeta("a", { title: "T" });
    await tick();
    expect(cb.mock.lastCall![0].get("a")).toEqual({ ...meta, title: "T" });
  });

  it("writeProgress round-trips through readProgress", async () => {
    await store.createText("a", meta, "b", prog);
    const next = { ...prog, cleared: 1, levels: "z00" };
    await store.writeProgress("a", next);
    expect(store.readProgress("a")).toEqual(next);
    expect(store.readProgress("nope")).toBeNull();
  });

  it("deleteText removes the entry everywhere", async () => {
    store.subscribeLibrary(cb);
    await store.createText("a", meta, "b", prog);
    await store.deleteText("a");
    await tick();
    const [texts, progress, changed] = cb.mock.lastCall!;
    expect(texts.has("a")).toBe(false);
    expect(progress.has("a")).toBe(false);
    expect(changed).toBe("a");
    await expect(store.readBody("a")).rejects.toMatchObject({
      code: "missing",
    });
  });

  it("batches writes for different ids in one tick", async () => {
    store.subscribeLibrary(cb);
    await tick();
    cb.mockClear();
    await Promise.all([
      store.createText("a", meta, "b", prog),
      store.createText("b", meta, "b", prog),
    ]);
    await tick();
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0]![2]).toBeNull();
    expect(cb.mock.calls[0]![0].size).toBe(2);
  });
});
