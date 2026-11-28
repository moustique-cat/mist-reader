import { MISTS, SETTINGS_PREFIX, ZONES } from "../core/constants";
import type { MistKey, ZoneKey } from "../core/types";

export interface Settings {
  lift: number;
  zone: ZoneKey;
  band: boolean;
  mist: MistKey;
}

function read(
  storage: Storage | undefined,
  k: string,
  fallback: string,
): string {
  try {
    return (storage ?? localStorage).getItem(SETTINGS_PREFIX + k) ?? fallback;
  } catch {
    return fallback;
  }
}

export function loadSettings(storage?: Storage): Settings {
  let lift = parseFloat(read(storage, "lift", "0.6"));
  if (!(lift >= 0.2 && lift <= 1.5)) lift = 0.6;
  const z = read(storage, "zone", "medium");
  const zone: ZoneKey = Object.hasOwn(ZONES, z) ? (z as ZoneKey) : "medium";
  const m = read(storage, "mist", "medium");
  const mist: MistKey = (MISTS as readonly string[]).includes(m)
    ? (m as MistKey)
    : "medium";
  return { lift, zone, band: read(storage, "band", "off") === "on", mist };
}

/** Settings are a convenience: a failed write is ignored. */
export function saveSetting(
  key: "lift" | "zone" | "band" | "mist",
  value: string,
  storage?: Storage,
): void {
  try {
    (storage ?? localStorage).setItem(SETTINGS_PREFIX + key, value);
  } catch {
    // ignored on purpose, as in the original
  }
}
