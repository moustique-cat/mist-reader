// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings, saveSetting } from "../../../src/storage";

beforeEach(() => localStorage.clear());

const throwing = {
  getItem() {
    throw new Error("denied");
  },
  setItem() {
    throw new Error("denied");
  },
} as unknown as Storage;

describe("settings", () => {
  it("defaults with empty storage", () => {
    expect(loadSettings(localStorage)).toEqual({
      lift: 0.6,
      zone: "medium",
      band: true,
    });
  });

  it("validates stored values", () => {
    localStorage.setItem("mist.set.lift", "0.1");
    localStorage.setItem("mist.set.zone", "huge");
    localStorage.setItem("mist.set.band", "off");
    expect(loadSettings(localStorage)).toEqual({
      lift: 0.6,
      zone: "medium",
      band: false,
    });
  });

  it("accepts valid stored values", () => {
    localStorage.setItem("mist.set.lift", "1.2");
    localStorage.setItem("mist.set.zone", "wide");
    expect(loadSettings(localStorage)).toMatchObject({
      lift: 1.2,
      zone: "wide",
    });
  });

  it("saves under mist.set.<key>", () => {
    saveSetting("lift", "0.9", localStorage);
    expect(localStorage.getItem("mist.set.lift")).toBe("0.9");
  });

  it("falls back to defaults and never throws when storage throws", () => {
    expect(loadSettings(throwing)).toEqual({
      lift: 0.6,
      zone: "medium",
      band: true,
    });
    expect(() => saveSetting("band", "off", throwing)).not.toThrow();
  });
});

describe("settings when localStorage itself is inaccessible", () => {
  it("returns defaults and does not throw on no-arg calls", () => {
    const spy = vi
      .spyOn(window, "localStorage", "get")
      .mockImplementation(() => {
        throw new DOMException("blocked", "SecurityError");
      });
    try {
      expect(loadSettings()).toEqual({ lift: 0.6, zone: "medium", band: true });
      expect(() => saveSetting("zone", "wide")).not.toThrow();
    } finally {
      spy.mockRestore();
    }
  });
});
