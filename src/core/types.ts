import type { CLEARS, MISTS, ZONES } from "./constants";

export interface TextMeta {
  title: string;
  wordCount: number;
  paraCount: number;
  tokenizer: number;
  createdAt: number;
}

export interface Progress {
  gen: number;
  levels: string;
  cleared: number;
  lastWord: number;
  activeMs: number;
  wordCount?: number;
  updatedAt?: number;
}

export interface BackupItem {
  id: string;
  meta: TextMeta;
  body: string;
  progress: Progress | null;
}

export interface BackupFile {
  app: "mist-reader";
  version: 1;
  exportedAt: string;
  texts: BackupItem[];
}

export type ZoneKey = keyof typeof ZONES;

export type MistKey = (typeof MISTS)[number];

export type ClearKey = (typeof CLEARS)[number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Pace {
  wpm: number;
  own: boolean;
}
