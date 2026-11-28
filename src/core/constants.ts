/** Saved levels per word: '0'..'y' partial, 'z' cleared. */
export const LV = 35;
/** Bump only with a migration: progress is keyed by word index. */
export const TOKENIZER = 1;
export const DEFAULT_WPM = 180;
/** Half-width in px either side of the cursor. */
export const ZONES = { narrow: 50, medium: 80, wide: 120 } as const;
/** How thickly the mist covers words not yet cleared. The looks are in reader.css. */
export const MISTS = ["light", "medium", "heavy"] as const;
/** What lifts the mist: a button held down on the text, or the cursor resting on it. */
export const CLEARS = ["hold", "hover"] as const;

export const SAVE_EVERY_MS = 1000;
export const SAVE_RETRY_MS = 10000;
export const ACTIVE_WINDOW_MS = 4000;
export const MAX_FRAME_S = 0.05;
export const MAX_ACTIVE_STEP_S = 0.25;
export const ARM_DISTANCE_PX = 4;

export const PACE_MIN_MS = 120000;
export const PACE_MIN_WORDS = 150;
export const PACE_MIN_WPM = 60;
export const PACE_MAX_WPM = 600;

export const STORAGE_PREFIX = "mist.v1.";
export const SETTINGS_PREFIX = "mist.set.";

export const SAMPLE_TEXT = [
  "How fog forms",
  "Fog is a cloud that touches the ground. It forms when air near the surface cools to its dew point, the temperature at which it can no longer hold all of its water as vapour. The extra water condenses onto tiny particles of dust, salt and smoke, and each particle becomes a droplet too small to fall.",
  "The most common kind is radiation fog. On a clear, calm night the ground loses heat to the sky, and the thin layer of air resting on it cools with it. By dawn that layer may be saturated, and fog fills the valleys where the cold air has drained and pooled. It usually burns off by mid-morning, once the sun warms the ground again.",
  "Advection fog works differently. It forms when moist air moves across a colder surface, such as warm ocean air drifting over a cold current. The air cools from below as it travels. This is the fog that rolls through coastal cities in summer, and it can last for days, because the cold water that feeds it does not warm up in the afternoon.",
  "There are other kinds. Steam fog rises from lakes on cold autumn mornings, when frigid air passes over water that still holds the summer's heat. Upslope fog forms as air is pushed up the side of a mountain and cools as it rises.",
  "Whatever the cause, fog limits how far we can see more than almost any other weather. A light rain barely affects visibility. A thick fog can cut it to a few metres, because each droplet scatters light in every direction, and there are millions of them in every cubic metre of air.",
  "That scattering is also why fog looks white. The droplets are large compared with the wavelengths of visible light, so they scatter all colours about equally, and the mix of all colours reads as white.",
].join("\n\n");

/** Throttle positions below this count as released. */
export const THROTTLE_DEAD = 0.06;
/** How many words ahead of the throttle's front are part-way clear. */
export const THROTTLE_SOFT_WORDS = 3;
/** Seconds for a held right arrow to push the throttle all the way. */
export const THROTTLE_KEY_RAMP_S = 1.2;
