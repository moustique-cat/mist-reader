import { describe, expect, it } from "vitest";
import {
  readerStatus,
  sortTextIds,
  textSummary,
} from "../../../src/core/summary";
import type { Progress, TextMeta } from "../../../src/core/types";

const meta = (wordCount: number, createdAt = 0): TextMeta => ({
  title: "t",
  wordCount,
  paraCount: 1,
  tokenizer: 1,
  createdAt,
});
const prog = (cleared: number, updatedAt: number): Progress => ({
  gen: 1,
  levels: "",
  cleared,
  lastWord: -1,
  activeMs: 0,
  updatedAt,
});
const now = new Date();

describe("textSummary", () => {
  it("not started", () => {
    expect(textSummary(meta(450), undefined, 180, now)).toEqual({
      line: "450 words · not started · about 3 min",
      percent: 0,
    });
  });
  it("part read", () => {
    expect(textSummary(meta(100), prog(40, now.getTime()), 180, now)).toEqual({
      line: "100 words · 40% read · under a minute left · last read today",
      percent: 40,
    });
  });
  it("under 1%", () => {
    const r = textSummary(meta(999), prog(1, now.getTime()), 180, now);
    expect(r.line).toContain("under 1% read");
    expect(r.percent).toBe(0);
  });
  it("finished", () => {
    expect(textSummary(meta(10), prog(10, now.getTime()), 180, now).line).toBe(
      "10 words · finished · last read today",
    );
  });
});

describe("sortTextIds", () => {
  it("puts the newest activity first", () => {
    const texts = new Map([
      ["a", meta(1, 100)],
      ["b", meta(1, 300)],
      ["c", meta(1, 50)],
    ]);
    const progress = new Map([["c", prog(1, 500)]]);
    expect(sortTextIds(texts, progress)).toEqual(["c", "b", "a"]);
  });
});

describe("readerStatus", () => {
  it("formats progress", () => {
    expect(readerStatus(3, 10, 180)).toBe(
      "3 of 10 words · under a minute left",
    );
    expect(readerStatus(10, 10, 180)).toBe("Finished · all 10 words");
  });
});
