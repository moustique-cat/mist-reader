import { describe, expect, it } from "vitest";
import {
  blankProgress,
  mergeProgress,
  progressFromBackup,
  progressToSave,
  remoteUpdate,
} from "../../../src/core/progress";
import type { Progress } from "../../../src/core/types";

const prog = (o: Partial<Progress>): Progress => ({
  gen: 1,
  levels: "",
  cleared: 0,
  lastWord: -1,
  activeMs: 0,
  ...o,
});

describe("blankProgress", () => {
  it("starts a fresh generation", () => {
    expect(blankProgress(3, 5)).toEqual({
      gen: 1,
      levels: "000",
      cleared: 0,
      lastWord: -1,
      activeMs: 0,
      wordCount: 3,
      updatedAt: 5,
    });
  });
});

describe("mergeProgress", () => {
  const a = prog({
    gen: 1,
    levels: "z0",
    lastWord: 0,
    activeMs: 10,
    updatedAt: 1,
  });
  const b = prog({
    gen: 1,
    levels: "0z",
    lastWord: 1,
    activeMs: 5,
    updatedAt: 2,
  });
  it("returns the other side when one is null", () => {
    expect(mergeProgress(null, b)).toBe(b);
    expect(mergeProgress(a, null)).toBe(a);
    expect(mergeProgress(null, null)).toBeNull();
  });
  it("lets a higher gen win whole", () => {
    const hi = prog({ gen: 2, levels: "00" });
    expect(mergeProgress(a, hi)).toBe(hi);
    expect(mergeProgress(hi, a)).toBe(hi);
  });
  it("merges within the same gen", () => {
    expect(mergeProgress(a, b)).toEqual({
      gen: 1,
      levels: "zz",
      cleared: 2,
      lastWord: 1,
      activeMs: 10,
      wordCount: undefined,
      updatedAt: 2,
    });
  });
  it("takes lastWord from the newer updatedAt", () => {
    expect(mergeProgress(b, a)?.lastWord).toBe(1);
  });
  it("counts a missing gen as 1", () => {
    const old = { ...a, gen: undefined } as unknown as Progress;
    expect(mergeProgress(old, b)?.gen).toBe(1);
  });
});

describe("progressFromBackup", () => {
  it("keeps progress with string levels", () => {
    const p = prog({ gen: 2, levels: "z0" });
    expect(progressFromBackup(p)).toBe(p);
    const noGen = { levels: "zz" };
    expect(progressFromBackup(noGen)).toBe(noGen);
  });
  it("drops anything that isn't an object", () => {
    for (const v of [null, undefined, "zz", 5, true])
      expect(progressFromBackup(v)).toBeNull();
  });
  it("drops progress whose levels aren't a string", () => {
    for (const levels of [5, null, ["z"], { 0: "z" }, undefined])
      expect(progressFromBackup({ ...prog({}), levels })).toBeNull();
    expect(progressFromBackup({ gen: 1 })).toBeNull();
  });
  it("drops progress whose gen isn't a number", () => {
    for (const gen of ["2", null, {}])
      expect(progressFromBackup({ ...prog({}), gen })).toBeNull();
  });
});

describe("progressToSave", () => {
  const cur = {
    gen: 2,
    levels: "z00",
    lastWord: 0,
    activeMs: 1000.4,
    wordCount: 3,
  };
  it("yields to a newer stored gen", () => {
    expect(progressToSave(cur, prog({ gen: 3 }), 9)).toBeNull();
  });
  it("merges with stored progress of the same gen", () => {
    const stored = prog({ gen: 2, levels: "0zy", activeMs: 2000.6 });
    expect(progressToSave(cur, stored, 9)).toEqual({
      gen: 2,
      levels: "zzy",
      cleared: 2,
      lastWord: 0,
      activeMs: 2001,
      wordCount: 3,
      updatedAt: 9,
    });
  });
  it("ignores an older stored gen", () => {
    const stored = prog({ gen: 1, levels: "zzz", activeMs: 99999 });
    expect(progressToSave(cur, stored, 9)).toEqual({
      gen: 2,
      levels: "z00",
      cleared: 1,
      lastWord: 0,
      activeMs: 1000,
      wordCount: 3,
      updatedAt: 9,
    });
  });
  it("saves as-is when nothing is stored", () => {
    expect(progressToSave(cur, null, 9)?.levels).toBe("z00");
  });
});

describe("remoteUpdate", () => {
  const inc = prog({ gen: 2, levels: "z0", lastWord: 4 });
  it("resets on a higher gen", () => {
    expect(remoteUpdate({ gen: 1, cs: [0.5, 0.5] }, inc)).toEqual({
      kind: "reset",
      gen: 2,
      cs: [1, 0],
      lastWord: 4,
    });
  });
  it("uses -1 when lastWord is not a number", () => {
    const bad = { ...inc, lastWord: undefined } as unknown as Progress;
    expect(remoteUpdate({ gen: 1, cs: [0, 0] }, bad)).toMatchObject({
      lastWord: -1,
    });
  });
  it("raises per word within the same gen", () => {
    expect(remoteUpdate({ gen: 2, cs: [0.5, 0.5] }, inc)).toEqual({
      kind: "raise",
      cs: [1, 0.5],
    });
  });
  it("ignores a lower gen", () => {
    expect(remoteUpdate({ gen: 3, cs: [0, 0] }, inc)).toBeNull();
  });
});
