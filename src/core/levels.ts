import { LV } from "./constants";

/** Encodes word clarity (0..1) as one character per word. */
export function encodeLevels(cs: readonly number[]): string {
  return cs
    .map((c) => (c >= 1 ? "z" : Math.max(0, Math.floor(c * LV)).toString(36)))
    .join("");
}

function decodeLevel(ch: string): number {
  return ch === "z" ? 1 : (parseInt(ch, 36) || 0) / LV;
}

/** Decodes to exactly `n` values, padding with 0. */
export function decodeLevels(s: string | undefined, n: number): number[] {
  const str = s || "";
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++)
    out[i] = i < str.length ? decodeLevel(str.charAt(i)) : 0;
  return out;
}

/**
 * Per-word max: progress only goes up within one generation. Characters sort
 * in the same order as their levels ('0'..'9' < 'a'..'y' < 'z'), so comparing
 * them directly is enough.
 */
export function mergeLevels(a: string, b: string): string {
  const n = Math.max(a.length, b.length);
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = a.charAt(i) || "0";
    const y = b.charAt(i) || "0";
    out += x > y ? x : y;
  }
  return out;
}

export function countDone(levels: string): number {
  let n = 0;
  for (let i = 0; i < levels.length; i++) if (levels.charCodeAt(i) === 122) n++;
  return n;
}
