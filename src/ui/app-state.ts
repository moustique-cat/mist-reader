import { readingPace } from "../core/pace";
import type { Pace, Progress, Rect, TextMeta } from "../core/types";
import type { Settings, SettingsStorage, Store } from "../storage";
import { BodyCache } from "./body-cache";

export interface Word {
  el: HTMLSpanElement;
  /** Clarity, 0 (mist) to 1 (cleared). */
  c: number;
  /** Index of the word's paragraph. */
  p: number;
}

export interface Para {
  el: HTMLParagraphElement;
  /** Index of its first word, and one past its last. */
  start: number;
  end: number;
  /** Word boxes, cached for layout version `geoV`. */
  geo: Rect[] | null;
  geoV: number;
}

/** The open reader: the original page's `R`, with the same field names. */
export interface ReaderSession {
  id: string;
  meta: TextMeta;
  words: Word[];
  paras: Para[];
  gen: number;
  lastWord: number;
  activeMs: number;
  cleared: number;
  dirty: boolean;
  saveTimer: ReturnType<typeof setTimeout> | 0;
  /** True while the pointer is clearing the text: held down on it, or over it. */
  pressing: boolean;
  /** Hover clearing waits for the pointer to move from `anchor` before it starts. */
  armed: boolean;
  anchor: { x: number; y: number } | null;
  cx: number;
  cy: number;
  last: number;
  lastMove: number;
  raf: number;
  zone: number[];
  lastWritten: string;
  lineHeight: number;
  lineHeightV: number;
  /** The throttle's position, 0 (rest) to 1, and the front it clears from. */
  throttle: number;
  front: number;
}

/** Everything the screens share, passed explicitly instead of kept in globals. */
export interface AppState {
  store: Store;
  texts: ReadonlyMap<string, TextMeta>;
  progress: ReadonlyMap<string, Progress>;
  /** False until the store has listed the saved texts once. */
  libLoaded: boolean;
  bodies: BodyCache;
  /** Texts whose first save failed, kept so a later save can retry it. */
  unsaved: Map<string, { meta: TextMeta; body: string }>;
  reader: ReaderSession | null;
  /** Bumped whenever word positions may have moved. */
  layoutVersion: number;
  settings: Settings;
  /** Where a changed setting is saved; localStorage when not given. */
  settingsStorage?: SettingsStorage;
}

export function createAppState(
  store: Store,
  settings: Settings,
  settingsStorage?: SettingsStorage,
): AppState {
  return {
    store,
    texts: new Map(),
    progress: new Map(),
    libLoaded: false,
    bodies: new BodyCache(store),
    unsaved: new Map(),
    reader: null,
    layoutVersion: 0,
    settings,
    settingsStorage,
  };
}

/** Pace from saved progress, with the open text's live counts in place of its saved ones. */
export function currentPace(state: AppState): Pace {
  const r = state.reader;
  const samples: Array<{ cleared?: number; activeMs?: number }> = [];
  state.progress.forEach((p, id) => {
    if (!r || r.id !== id) samples.push(p);
  });
  if (r) samples.push({ cleared: r.cleared, activeMs: r.activeMs });
  return readingPace(samples);
}
