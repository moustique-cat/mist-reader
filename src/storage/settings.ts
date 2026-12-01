import { CLEARS, MISTS, SETTINGS_PREFIX, ZONES } from "../core/constants";
import type { ClearKey, MistKey, ZoneKey } from "../core/types";

/** Where settings are kept: localStorage in the web app, or anything that reads and writes the same keys. */
export type SettingsStorage = Pick<Storage, "getItem" | "setItem">;

export interface Settings {
  lift: number;
  zone: ZoneKey;
  band: boolean;
  mist: MistKey;
  clear: ClearKey;
}

function read(
  storage: SettingsStorage | undefined,
  k: string,
  fallback: string,
): string {
  try {
    return (storage ?? localStorage).getItem(SETTINGS_PREFIX + k) ?? fallback;
  } catch {
    return fallback;
  }
}

export function loadSettings(storage?: SettingsStorage): Settings {
  let lift = parseFloat(read(storage, "lift", "0.6"));
  if (!(lift >= 0.2 && lift <= 1.5)) lift = 0.6;
  const z = read(storage, "zone", "medium");
  const zone: ZoneKey = Object.hasOwn(ZONES, z) ? (z as ZoneKey) : "medium";
  const m = read(storage, "mist", "medium");
  const mist: MistKey = (MISTS as readonly string[]).includes(m)
    ? (m as MistKey)
    : "medium";
  const c = read(storage, "clear", "hold");
  const clear: ClearKey = (CLEARS as readonly string[]).includes(c)
    ? (c as ClearKey)
    : "hold";
  return {
    lift,
    zone,
    band: read(storage, "band", "off") === "on",
    mist,
    clear,
  };
}

/** Settings are a convenience: a failed write is ignored. */
export function saveSetting(
  key: "lift" | "zone" | "band" | "mist" | "clear",
  value: string,
  storage?: SettingsStorage,
): void {
  try {
    (storage ?? localStorage).setItem(SETTINGS_PREFIX + key, value);
  } catch {
    // ignored on purpose, as in the original
  }
}
