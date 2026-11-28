import { PACE_MAX_WPM, THROTTLE_DEAD, THROTTLE_SOFT_WORDS } from "./constants";

/** Words per minute for a throttle position, 0 (rest) to 1 (far right). */
export function throttleWpm(pos: number): number {
  const p = Math.min(1, pos);
  if (!(p >= THROTTLE_DEAD)) return 0;
  const t = (p - THROTTLE_DEAD) / (1 - THROTTLE_DEAD);
  // Above linear, so the middle of the travel covers ordinary reading speeds.
  return PACE_MAX_WPM * t ** 1.3;
}

/** Index of the first word not fully clear at or after `from`, else the length. */
export function firstUnclear(cs: ArrayLike<number>, from = 0): number {
  let i = Math.max(0, from);
  while (i < cs.length && cs[i] >= 1) i++;
  return Math.min(i, cs.length);
}

/**
 * Moves the throttle's front forward by `words` and raises `cs` in place.
 * The front is a word index plus how far through that word it is. Clear
 * words cost nothing, and the few words ahead of the front rise part of the
 * way, so the mist rolls back instead of words popping clear.
 */
export function stepFront(
  cs: number[],
  front: number,
  words: number,
): { front: number; changed: number[]; completed: number[] } {
  const changed: number[] = [];
  const completed: number[] = [];
  const n = cs.length;
  // An unclear word behind the front wins: the text may have been started over.
  const first = firstUnclear(cs);
  if (Math.floor(front) !== first) front = first;
  let budget = Math.max(0, words);
  while (budget > 0 && front < n) {
    const i = Math.floor(front);
    const need = i + 1 - front;
    if (budget < need - 1e-9) {
      front += budget;
      break;
    }
    budget -= need;
    cs[i] = 1;
    changed.push(i);
    completed.push(i);
    front = firstUnclear(cs, i + 1);
  }
  const at = Math.floor(front);
  const frac = front - at;
  for (let j = at, k = 0; j < n && k < THROTTLE_SOFT_WORDS; j++) {
    if (cs[j] >= 1) continue;
    const target = Math.min(0.95, 1 - (k + 1 - frac) / THROTTLE_SOFT_WORDS);
    if (target > cs[j]) {
      cs[j] = target;
      changed.push(j);
    }
    k++;
  }
  return { front, changed, completed };
}
