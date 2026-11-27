import { countDone, decodeLevels, mergeLevels } from "./levels";
import type { Progress } from "./types";

export type RemoteUpdate =
  | { kind: "reset"; gen: number; cs: number[]; lastWord: number }
  | { kind: "raise"; cs: number[] };

export function blankProgress(wordCount: number, now: number): Progress {
  return {
    gen: 1,
    levels: "0".repeat(wordCount),
    cleared: 0,
    lastWord: -1,
    activeMs: 0,
    wordCount,
    updatedAt: now,
  };
}

/**
 * A backup item's progress, or null when it can't be used: it must be an
 * object with string `levels`, and a numeric `gen` if it has one. Restore
 * reads null as "no progress", so a malformed file never lowers progress.
 */
export function progressFromBackup(v: unknown): Progress | null {
  if (typeof v !== "object" || v === null) return null;
  const p = v as Record<string, unknown>;
  if (typeof p.levels !== "string") return null;
  if (p.gen !== undefined && typeof p.gen !== "number") return null;
  return v as Progress;
}

/** The newer start-over wins; within the same one, progress only goes up. */
export function mergeProgress(
  local: Progress | null,
  incoming: Progress | null,
): Progress | null {
  if (!local) return incoming;
  if (!incoming) return local;
  const gl = local.gen || 1;
  const gi = incoming.gen || 1;
  if (gi > gl) return incoming;
  if (gi < gl) return local;
  const levels = mergeLevels(local.levels || "", incoming.levels || "");
  return {
    gen: gl,
    levels,
    cleared: countDone(levels),
    lastWord:
      (incoming.updatedAt || 0) > (local.updatedAt || 0)
        ? incoming.lastWord
        : local.lastWord,
    activeMs: Math.max(local.activeMs || 0, incoming.activeMs || 0),
    wordCount: local.wordCount || incoming.wordCount,
    updatedAt: Math.max(local.updatedAt || 0, incoming.updatedAt || 0),
  };
}

/** What to write for the open text, or null when a newer start-over exists elsewhere. */
export function progressToSave(
  current: {
    gen: number;
    levels: string;
    lastWord: number;
    activeMs: number;
    wordCount: number;
  },
  stored: Progress | null,
  now: number,
): Progress | null {
  if (stored && (stored.gen || 1) > current.gen) return null;
  let levels = current.levels;
  if (stored && (stored.gen || 1) === current.gen && stored.levels) {
    levels = mergeLevels(levels, stored.levels);
  }
  return {
    gen: current.gen,
    levels,
    cleared: countDone(levels),
    lastWord: current.lastWord,
    activeMs: Math.round(
      Math.max(
        current.activeMs,
        (stored && stored.gen === current.gen && stored.activeMs) || 0,
      ),
    ),
    wordCount: current.wordCount,
    updatedAt: now,
  };
}

/** How the open reader should adopt progress saved by another tab. */
export function remoteUpdate(
  local: { gen: number; cs: readonly number[] },
  incoming: Progress,
): RemoteUpdate | null {
  const g = incoming.gen || 1;
  const cs = decodeLevels(incoming.levels, local.cs.length);
  if (g > local.gen) {
    return {
      kind: "reset",
      gen: g,
      cs,
      lastWord: typeof incoming.lastWord === "number" ? incoming.lastWord : -1,
    };
  }
  if (g === local.gen) {
    return { kind: "raise", cs: cs.map((c, i) => Math.max(c, local.cs[i])) };
  }
  return null;
}
