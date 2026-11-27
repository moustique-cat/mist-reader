import {
  DEFAULT_WPM,
  PACE_MAX_WPM,
  PACE_MIN_MS,
  PACE_MIN_WORDS,
  PACE_MIN_WPM,
} from "./constants";
import type { Pace } from "./types";

/** The reader's own words per minute once there is enough reading to go on. */
export function readingPace(
  samples: Iterable<{ cleared?: number; activeMs?: number }>,
): Pace {
  let words = 0;
  let ms = 0;
  for (const s of samples) {
    words += s.cleared || 0;
    ms += s.activeMs || 0;
  }
  if (ms >= PACE_MIN_MS && words >= PACE_MIN_WORDS) {
    return {
      wpm: Math.max(PACE_MIN_WPM, Math.min(PACE_MAX_WPM, words / (ms / 60000))),
      own: true,
    };
  }
  return { wpm: DEFAULT_WPM, own: false };
}

export function minutesText(words: number, wpm: number): string {
  if (words <= 0) return "";
  const m = words / wpm;
  return m < 1 ? "under a minute" : "about " + Math.round(m) + " min";
}
