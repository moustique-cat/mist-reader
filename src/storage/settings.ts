import { SETTINGS_PREFIX, ZONES } from "../core/constants";
import type { ZoneKey } from "../core/types";

export interface Settings {
  lift: number;
  zone: ZoneKey;
  band: boolean;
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
  return { lift, zone, band: read(storage, "band", "on") !== "off" };
}

/** Settings are a convenience: a failed write is ignored. */
export function saveSetting(
  key: "lift" | "zone" | "band",
  value: string,
  storage?: Storage,
): void {
  try {
    (storage ?? localStorage).setItem(SETTINGS_PREFIX + key, value);
  } catch {
    // ignored on purpose, as in the original
  }
}
