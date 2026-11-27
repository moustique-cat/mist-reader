import { toStoreError } from "../storage";

/** `#r-note`'s `data-kind` while it reports a failed save; a later good save clears it. */
export const SAVE_NOTE = "save";

/** Shows `msg` in a note; an empty message hides it. */
export function showNote(el: HTMLElement, msg: string): void {
  el.textContent = msg;
  el.hidden = !msg;
}

/** Why a store call failed, as a sentence for a note. */
export function errorText(e: unknown): string {
  if (toStoreError(e).code === "quota_exceeded")
    return "The browser’s storage for this page is full. Back up, then delete a text you’ve finished to make room.";
  return "The browser didn’t allow it.";
}

/** A bar with a message and an Undo button that runs the last action's undo once. */
export class UndoBar {
  private readonly root: HTMLElement;
  private readonly msg: HTMLElement;
  private onUndo: (() => void) | null = null;

  constructor(
    root: HTMLElement,
    msg: HTMLElement,
    undo: HTMLButtonElement,
    close: HTMLButtonElement,
  ) {
    this.root = root;
    this.msg = msg;
    undo.addEventListener("click", () => {
      const f = this.onUndo;
      this.hide();
      if (f) f();
    });
    close.addEventListener("click", () => this.hide());
  }

  show(message: string, onUndo: () => void): void {
    this.onUndo = onUndo;
    this.msg.textContent = message;
    this.root.hidden = false;
  }

  hide(): void {
    this.onUndo = null;
    this.root.hidden = true;
  }
}
