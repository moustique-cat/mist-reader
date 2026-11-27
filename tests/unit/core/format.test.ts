import { describe, expect, it } from "vitest";
import {
  backupFileName,
  formatNumber,
  whenText,
} from "../../../src/core/format";

describe("formatNumber", () => {
  it("uses the locale", () => {
    expect(formatNumber(1234567)).toBe((1234567).toLocaleString());
  });
});

describe("whenText", () => {
  const now = new Date(2026, 10, 27, 9);
  const daysAgo = (n: number) => new Date(2026, 10, 27 - n, 20).getTime();
  it("describes recent days", () => {
    expect(whenText(daysAgo(0), now)).toBe("today");
    expect(whenText(daysAgo(1), now)).toBe("yesterday");
    expect(whenText(daysAgo(3), now)).toBe("3 days ago");
  });
  it("falls back to a short date after a week", () => {
    expect(whenText(daysAgo(10), now)).toBe(
      new Date(daysAgo(10)).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      }),
    );
  });
  it("is empty without a timestamp", () => {
    expect(whenText(undefined, now)).toBe("");
  });
});

describe("backupFileName", () => {
  it("pads month and day", () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe(
      "mist-reader-backup-2026-01-05.json",
    );
  });
});
