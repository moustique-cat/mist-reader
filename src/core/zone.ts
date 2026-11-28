import type { Rect } from "./types";

/**
 * Indices of the words under the cursor: those on the line nearest to it
 * whose centre is within `half` px horizontally. `rects` are one paragraph's
 * word boxes, in order, in the same coordinates as `pt`.
 */
export function wordsInZone(
  rects: readonly Rect[],
  pt: { x: number; y: number },
  half: number,
  lineHeight: number,
): number[] {
  let bestY: number | null = null;
  let bd = Infinity;
  for (const r of rects) {
    const d = Math.abs(r.y + r.h / 2 - pt.y);
    if (d < bd) {
      bd = d;
      bestY = r.y;
    }
  }
  if (bestY === null || bd > lineHeight / 2 + 1) return [];
  const out: number[] = [];
  rects.forEach((r, j) => {
    if (Math.abs(r.y - bestY) < 2 && Math.abs(r.x + r.w / 2 - pt.x) <= half)
      out.push(j);
  });
  return out;
}

/** Bounding box of the given word boxes (top and height from the last one). */
export function lensRect(rects: readonly Rect[]): Rect | null {
  if (!rects.length) return null;
  let left = Infinity;
  let right = -Infinity;
  let y = 0;
  let h = 0;
  for (const r of rects) {
    if (r.x < left) left = r.x;
    if (r.x + r.w > right) right = r.x + r.w;
    y = r.y;
    h = r.h;
  }
  return { x: left, y, w: right - left, h };
}

/** Class and inline style for a word at clarity `c` (0 mist .. 1 clear). */
export function mistStyle(c: number): {
  className: "w" | "w d";
  color: string;
  textShadow: string;
} {
  if (c >= 1) return { className: "w d", color: "", textShadow: "" };
  if (c <= 0) return { className: "w", color: "", textShadow: "" };
  return {
    className: "w",
    color: `color-mix(in srgb, var(--ink) ${Math.round(c * 100)}%, transparent)`,
    textShadow: `0 0 calc(var(--mist-blur) * ${(1 - c).toFixed(2)}) color-mix(in srgb, var(--mist) ${Math.round((1 - c) * 100)}%, transparent)`,
  };
}
