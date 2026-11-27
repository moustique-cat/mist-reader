import { describe, expect, it } from "vitest";
import {
  countWords,
  makeTitle,
  newId,
  normalize,
} from "../../../src/core/text";

describe("normalize", () => {
  it("splits on single newlines when no blank line exists", () => {
    expect(normalize("a\r\nb")).toEqual(["a", "b"]);
  });
  it("lets blank lines win and joins single newlines", () => {
    expect(normalize("a\nb\n\nc")).toEqual(["a b", "c"]);
  });
  it("keeps a single line", () => {
    expect(normalize("x y")).toEqual(["x y"]);
  });
  it("returns nothing for whitespace or non-strings", () => {
    expect(normalize("  \n\t\n ")).toEqual([]);
    expect(normalize(null)).toEqual([]);
  });
  it("treats whitespace-only lines as blank", () => {
    expect(normalize("p1\n \t\n\n\np2")).toEqual(["p1", "p2"]);
  });
  it("turns non-breaking spaces into word breaks", () => {
    expect(normalize("a\u00a0b")).toEqual(["a b"]);
  });
});

describe("countWords", () => {
  it("counts words across paragraphs", () => {
    expect(countWords(["a b", "c"])).toBe(3);
  });
});

describe("makeTitle", () => {
  it("falls back to Untitled", () => {
    expect(makeTitle([])).toBe("Untitled");
  });
  it("cuts at 60 when the last space is too early", () => {
    const t = "x".repeat(10) + " " + "y".repeat(60);
    expect(makeTitle([t])).toBe(t.slice(0, 60) + "…");
  });
  it("cuts at the last space at or before 60", () => {
    expect(makeTitle(["word ".repeat(20).trim()])).toBe(
      "word ".repeat(12).trim() + "…",
    );
  });
});

describe("newId", () => {
  it("is lowercase base 36", () => {
    expect(newId()).toMatch(/^[0-9a-z]{9,}$/);
  });
});
