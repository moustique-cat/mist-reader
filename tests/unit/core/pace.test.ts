import { describe, expect, it } from "vitest";
import { minutesText, readingPace } from "../../../src/core/pace";

describe("readingPace", () => {
  it("uses the default below the thresholds", () => {
    expect(readingPace([{ cleared: 149, activeMs: 600000 }])).toEqual({
      wpm: 180,
      own: false,
    });
  });
  it("uses the reader's own pace above them", () => {
    expect(readingPace([{ cleared: 300, activeMs: 120000 }])).toEqual({
      wpm: 150,
      own: true,
    });
  });
  it("clamps to 60..600", () => {
    expect(readingPace([{ cleared: 10000, activeMs: 120000 }]).wpm).toBe(600);
    expect(readingPace([{ cleared: 150, activeMs: 3600000 }]).wpm).toBe(60);
  });
  it("sums samples and tolerates missing fields", () => {
    expect(
      readingPace([
        { cleared: 100, activeMs: 60000 },
        { cleared: 200 },
        { activeMs: 60000 },
      ]),
    ).toEqual({ wpm: 150, own: true });
  });
});

describe("minutesText", () => {
  it("formats", () => {
    expect(minutesText(0, 180)).toBe("");
    expect(minutesText(100, 180)).toBe("under a minute");
    expect(minutesText(450, 180)).toBe("about 3 min");
  });
});
