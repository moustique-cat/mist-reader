import type { Progress, TextMeta } from "../core/types";

/** `changedId` is the id when exactly one id changed in the batch, else null. */
export type LibraryListener = (
  texts: ReadonlyMap<string, TextMeta>,
  progress: ReadonlyMap<string, Progress>,
  changedId: string | null,
) => void;

/** Every store has this shape, so another one (a file, a server) can replace it later. */
export interface Store {
  readonly persistent: boolean;
  subscribeLibrary(cb: LibraryListener): () => void;
  /** Rejects StoreError{code:'missing'} for an unknown id or a stored body that isn't a string. */
  readBody(id: string): Promise<string>;
  /** Synchronous; reads storage directly, never a cache. */
  readProgress(id: string): Progress | null;
  createText(
    id: string,
    meta: TextMeta,
    body: string,
    prog: Progress,
  ): Promise<void>;
  updateMeta(id: string, patch: Partial<TextMeta>): Promise<void>;
  writeProgress(id: string, data: Progress): Promise<void>;
  deleteText(id: string): Promise<void>;
}
