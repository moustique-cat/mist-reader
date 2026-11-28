import { describe, expect, it } from "vitest";
import { lensRect, mistStyle, wordsInZone } from "../../../src/core/zone";

const rects = [0, 50, 100]
  .flatMap((x) => [{ x, y: 0, w: 40, h: 30 }])
  .concat([0, 50, 100].map((x) => ({ x, y: 36, w: 40, h: 30 })));

describe("wordsInZone", () => {
  it("picks words on the nearest line within the half width", () => {
    expect(wordsInZone(rects, { x: 60, y: 15 }, 50, 36)).toEqual([0, 1]);
    expect(wordsInZone(rects, { x: 60, y: 51 }, 50, 36)).toEqual([3, 4]);
  });
  it("is empty far from any line or with no rects", () => {
    expect(wordsInZone(rects, { x: 60, y: 200 }, 50, 36)).toEqual([]);
    expect(wordsInZone([], { x: 0, y: 0 }, 50, 36)).toEqual([]);
  });
});

describe("lensRect", () => {
  it("is null for no rects", () => {
    expect(lensRect([])).toBeNull();
  });
  it("spans the rects on the line", () => {
    expect(
      lensRect([
        { x: 10, y: 4, w: 30, h: 20 },
        { x: 60, y: 4, w: 40, h: 20 },
      ]),
    ).toEqual({ x: 10, y: 4, w: 90, h: 20 });
  });
});

describe("mistStyle", () => {
  it("cleared", () => {
    expect(mistStyle(1)).toEqual({
      className: "w d",
      color: "",
      textShadow: "",
    });
  });
  it("untouched", () => {
    expect(mistStyle(0)).toEqual({ className: "w", color: "", textShadow: "" });
  });
  it("partial resets any stale cleared class", () => {
    expect(mistStyle(0.5)).toEqual({
      className: "w",
      color: "color-mix(in srgb, var(--ink) 50%, transparent)",
      textShadow:
        "0 0 calc(var(--mist-blur) * 0.50) color-mix(in srgb, var(--mist) 50%, transparent)",
    });
  });
});
