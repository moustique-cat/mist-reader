// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadSettings, saveSetting } from "../../../src/storage";

beforeEach(() => localStorage.clear());

const DEFAULTS = {
  lift: 0.6,
  zone: "medium",
  band: false,
  mist: "medium",
  clear: "hold",
};

const throwing = {
  getItem() {
    throw new Error("denied");
  },
  setItem() {
    throw new Error("denied");
  },
} as unknown as Storage;

describe("settings", () => {
  it("replaces each stored value that isn't valid with its default", () => {
    localStorage.setItem("mist.set.zone", "huge");
    localStorage.setItem("mist.set.band", "yes");
    localStorage.setItem("mist.set.mist", "fog");
    localStorage.setItem("mist.set.clear", "stare");
    for (const lift of ["0.1", "7", "soon"]) {
      localStorage.setItem("mist.set.lift", lift);
      expect(loadSettings(localStorage)).toEqual(DEFAULTS);
    }
  });

  it("saves under mist.set.<key>", () => {
    saveSetting("lift", "0.9", localStorage);
    expect(localStorage.getItem("mist.set.lift")).toBe("0.9");
  });

  it("falls back to defaults and never throws when storage throws", () => {
    expect(loadSettings(throwing)).toEqual(DEFAULTS);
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
      expect(loadSettings()).toEqual(DEFAULTS);
      expect(() => saveSetting("zone", "wide")).not.toThrow();
    } finally {
      spy.mockRestore();
    }
  });
});
