import { describe, expect, it } from "vitest";
import {
  countDone,
  decodeLevels,
  encodeLevels,
  mergeLevels,
} from "../../../src/core/levels";

describe("levels", () => {
  it("encodes levels", () => {
    expect(encodeLevels([0, 0.5, 0.999, 1, 2])).toBe("0hyzz");
  });
  it("decodes levels and pads with zeros", () => {
    expect(decodeLevels("0hz", 5)).toEqual([0, 17 / 35, 1, 0, 0]);
    expect(decodeLevels(undefined, 2)).toEqual([0, 0]);
  });
  it("merges per character, taking the higher", () => {
    expect(mergeLevels("0z5", "a1")).toBe("az5");
  });
  it("counts cleared words", () => {
    expect(countDone("zz0z")).toBe(3);
  });
  it("round-trips cleared and untouched words", () => {
    expect(encodeLevels(decodeLevels("z0", 2))).toBe("z0");
  });
});
