import { describe, expect, it } from "vitest";
import {
  firstUnclear,
  stepFront,
  throttleWpm,
} from "../../../src/core/throttle";

describe("throttleWpm", () => {
  it("is 0 at rest and inside the dead zone", () => {
    expect(throttleWpm(0)).toBe(0);
    expect(throttleWpm(0.05)).toBe(0);
    expect(throttleWpm(-1)).toBe(0);
  });
  it("reaches 600 at the far right and no more", () => {
    expect(throttleWpm(1)).toBe(600);
    expect(throttleWpm(2)).toBe(600);
  });
  it("rises all the way and gives the middle to ordinary speeds", () => {
    let last = 0;
    for (let p = 0.06; p <= 1; p += 0.02) {
      const w = throttleWpm(p);
      expect(w).toBeGreaterThanOrEqual(last);
      last = w;
    }
    expect(throttleWpm(0.3)).toBeGreaterThan(100);
    expect(throttleWpm(0.3)).toBeLessThan(200);
    expect(throttleWpm(0.7)).toBeGreaterThan(300);
    expect(throttleWpm(0.7)).toBeLessThan(400);
  });
});

describe("firstUnclear", () => {
  it("finds the first word below 1, from an index", () => {
    expect(firstUnclear([1, 1, 0.4, 0])).toBe(2);
    expect(firstUnclear([1, 0, 1, 0], 2)).toBe(3);
    expect(firstUnclear([1, 1])).toBe(2);
  });
});

describe("stepFront", () => {
  it("clears words in order from the first unclear one", () => {
    const cs = [1, 1, 0, 0, 0, 0, 0, 0];
    const r = stepFront(cs, 0, 2);
    expect(cs.slice(0, 4)).toEqual([1, 1, 1, 1]);
    expect(r.completed).toEqual([2, 3]);
    expect(r.front).toBe(4);
  });
  it("raises the words just ahead part of the way", () => {
    const cs = [0, 0, 0, 0, 0, 0];
    stepFront(cs, 0, 1);
    expect(cs[0]).toBe(1);
    expect(cs[1]).toBeGreaterThan(cs[2]);
    expect(cs[2]).toBeGreaterThan(cs[3]);
    expect(cs[1]).toBeLessThan(1);
    expect(cs[4]).toBe(0);
  });
  it("skips clear words at no cost", () => {
    const cs = [0, 1, 1, 1, 0, 0];
    const r = stepFront(cs, 0, 2);
    expect(cs[0]).toBe(1);
    expect(cs[4]).toBe(1);
    expect(r.completed).toEqual([0, 4]);
  });
  it("never lowers a word", () => {
    const cs = [0, 0.9, 0.9, 0.9];
    stepFront(cs, 0, 0.1);
    expect(cs[1]).toBeGreaterThanOrEqual(0.9);
    expect(cs[2]).toBeGreaterThanOrEqual(0.9);
  });
  it("adds up over small steps", () => {
    const cs = Array<number>(10).fill(0);
    let f = 0;
    for (let i = 0; i < 40; i++) f = stepFront(cs, f, 0.1).front;
    expect(cs.slice(0, 4)).toEqual([1, 1, 1, 1]);
    expect(f).toBeCloseTo(4, 5);
  });
  it("goes back to an unclear word behind the front", () => {
    const cs = [1, 0, 1, 1];
    const r = stepFront(cs, 3.5, 1);
    expect(cs[1]).toBe(1);
    expect(r.completed).toEqual([1]);
  });
  it("stops at the end and does nothing when all is clear", () => {
    const cs = [0, 0];
    expect(stepFront(cs, 0, 50).front).toBe(2);
    expect(cs).toEqual([1, 1]);
    expect(stepFront(cs, 2, 5)).toEqual({
      front: 2,
      changed: [],
      completed: [],
    });
    expect(stepFront([], 0, 5)).toEqual({
      front: 0,
      changed: [],
      completed: [],
    });
  });
});
