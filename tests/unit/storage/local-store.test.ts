// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLocalStore } from "../../../src/storage";
import type { LibraryListener } from "../../../src/storage";
import type { Progress, TextMeta } from "../../../src/core/types";

const meta: TextMeta = {
  title: "T",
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

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("local store", () => {
  it("writes the frozen keys as JSON", async () => {
    const store = createLocalStore(localStorage, window);
    await store.createText("a", meta, "one two three", prog);
    expect(JSON.parse(localStorage.getItem("mist.v1.text.a")!)).toEqual(meta);
    expect(JSON.parse(localStorage.getItem("mist.v1.body.a")!)).toBe(
      "one two three",
    );
    expect(JSON.parse(localStorage.getItem("mist.v1.prog.a")!)).toEqual(prog);
  });

  it("rolls back a createText that hits the quota", async () => {
    const store = createLocalStore(localStorage, window);
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      k: string,
      v: string,
    ) {
      if (k === "mist.v1.text.a")
        throw new DOMException("full", "QuotaExceededError");
      real.call(this, k, v);
    });
    await expect(store.createText("a", meta, "b", prog)).rejects.toMatchObject({
      code: "quota_exceeded",
    });
    const left = Object.keys(localStorage).filter((k) =>
      k.startsWith("mist.v1."),
    );
    expect(left).toEqual([]);
  });

  it("skips corrupt entries when listing", async () => {
    localStorage.setItem("mist.v1.text.bad", "{oops");
    localStorage.setItem("mist.v1.text.a", JSON.stringify(meta));
    const store = createLocalStore(localStorage, window);
    const cb = vi.fn<LibraryListener>();
    store.subscribeLibrary(cb);
    await tick();
    expect([...cb.mock.calls[0]![0].keys()]).toEqual(["a"]);
  });

  it("rejects a corrupt body as missing", async () => {
    const store = createLocalStore(localStorage, window);
    await store.createText("a", meta, "one two three", prog);
    for (const raw of ['{"words":3}', "[]", "7"]) {
      localStorage.setItem("mist.v1.body.a", raw);
      await expect(store.readBody("a")).rejects.toMatchObject({
        code: "missing",
      });
    }
  });

  it("does not re-read storage after its own writes", async () => {
    const store = createLocalStore(localStorage, window);
    await store.createText("a", meta, "b", prog);
    const cb = vi.fn<LibraryListener>();
    store.subscribeLibrary(cb);
    await tick();
    const spy = vi.spyOn(Storage.prototype, "getItem");
    await store.writeProgress("a", { ...prog, cleared: 1 });
    await tick();
    const keys = spy.mock.calls.map((c) => c[0]);
    for (const k of keys)
      expect(["mist.v1.prog.a", "mist.v1.text.a"]).toContain(k);
    expect(cb.mock.lastCall![1].get("a")!.cleared).toBe(1);
  });

  it("applies another tab's change to one key", async () => {
    const store = createLocalStore(localStorage, window);
    await store.createText("a", meta, "b", prog);
    const cb = vi.fn<LibraryListener>();
    store.subscribeLibrary(cb);
    await tick();
    const other = { ...prog, cleared: 2 };
    localStorage.setItem("mist.v1.prog.a", JSON.stringify(other));
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "mist.v1.prog.a",
        newValue: JSON.stringify(other),
      }),
    );
    await tick();
    const [, progress, changed] = cb.mock.lastCall!;
    expect(changed).toBe("a");
    expect(progress.get("a")).toEqual(other);
  });

  it("re-reads everything when another tab clears storage", async () => {
    const store = createLocalStore(localStorage, window);
    await store.createText("a", meta, "b", prog);
    const cb = vi.fn<LibraryListener>();
    store.subscribeLibrary(cb);
    await tick();
    localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    await tick();
    const [texts, progress, changed] = cb.mock.lastCall!;
    expect(texts.size).toBe(0);
    expect(progress.size).toBe(0);
    expect(changed).toBeNull();
  });

  it("ignores keys outside the prefix and body keys", async () => {
    const store = createLocalStore(localStorage, window);
    const cb = vi.fn<LibraryListener>();
    store.subscribeLibrary(cb);
    await tick();
    cb.mockClear();
    for (const key of ["other.key", "mist.set.lift", "mist.v1.body.a"])
      window.dispatchEvent(new StorageEvent("storage", { key }));
    await tick();
    expect(cb).not.toHaveBeenCalled();
  });
});
