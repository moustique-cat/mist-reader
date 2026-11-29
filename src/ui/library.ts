import { SAMPLE_TEXT, TOKENIZER } from "../core/constants";
import { formatNumber } from "../core/format";
import { minutesText } from "../core/pace";
import { blankProgress } from "../core/progress";
import { sortTextIds, textSummary } from "../core/summary";
import { countWords, makeTitle, newId, normalize } from "../core/text";
import type { Progress, TextMeta } from "../core/types";
import { currentPace, type AppState } from "./app-state";
import { clipboardText } from "./clipboard";
import { byId } from "./dom";
import { errorText, SAVE_NOTE, showNote, UndoBar } from "./notes";

export type OpenText = (
  id: string,
  meta: TextMeta,
  body: string,
  prog: Progress,
) => void;

export interface Library {
  /** The store's texts or progress changed: re-render now if visible, else when next shown. */
  onStoreChange(): void;
  show(): void;
  /** Hides the library, dropping a pending delete confirmation and the undo bar. */
  hide(): void;
  isVisible(): boolean;
  updatePasteSize(): void;
  hideUndo(): void;
  /** The library's note (`#note`). */
  showNote(msg: string): void;
  /** Opens pasted text in the reader and saves it as a new text. */
  startFromRaw(raw: string): void;
}

const EMPTY_TEXT = "Texts you paste are kept here, with your place in each.";
const LOADING_TEXT = "Loading your texts…";

export function createLibrary(state: AppState, open: OpenText): Library {
  const root = byId("library");
  const note = byId("note");
  const readerNote = byId("r-note");
  const pasteBox = byId<HTMLTextAreaElement>("paste-box");
  const startBtn = byId<HTMLButtonElement>("start-btn");
  const pasteSize = byId("paste-size");
  const list = byId<HTMLUListElement>("text-list");
  const empty = byId("empty");
  const backupBtn = byId<HTMLButtonElement>("backup-btn");
  const undo = new UndoBar(
    byId("undo-bar"),
    byId("undo-msg"),
    byId<HTMLButtonElement>("undo-btn"),
    byId<HTMLButtonElement>("undo-close"),
  );
  let pendingDelete: string | null = null;
  let stale = false;

  function updatePasteSize(): void {
    const paras = normalize(pasteBox.value);
    const n = paras.length ? countWords(paras) : 0;
    startBtn.disabled = n === 0;
    if (!n) {
      pasteSize.textContent = "Nothing pasted yet";
      return;
    }
    const pc = currentPace(state);
    pasteSize.textContent =
      formatNumber(n) +
      (n === 1 ? " word" : " words") +
      " · " +
      minutesText(n, pc.wpm) +
      (pc.own ? " at your pace" : "");
  }

  function startFromRaw(raw: string): void {
    const paras = normalize(raw);
    if (!paras.length) return;
    const id = newId();
    const body = paras.join("\n");
    const n = countWords(paras);
    const meta: TextMeta = {
      title: makeTitle(paras),
      wordCount: n,
      paraCount: paras.length,
      tokenizer: TOKENIZER,
      createdAt: Date.now(),
    };
    const prog = blankProgress(n, Date.now());
    state.bodies.set(id, body);
    pasteBox.value = "";
    updatePasteSize();
    open(id, meta, body, prog);
    state.store.createText(id, meta, body, prog).catch((e: unknown) => {
      state.unsaved.set(id, { meta, body });
      if (state.reader?.id === id) {
        showNote(
          readerNote,
          "This text isn’t saved. " +
            errorText(e) +
            " You can keep reading, but it won’t be here next time.",
        );
        readerNote.dataset.kind = SAVE_NOTE;
      }
    });
  }

  /** Renders now when visible; otherwise marks the list stale for the next show(). */
  function refresh(): void {
    if (root.hidden) stale = true;
    else render();
  }

  function render(): void {
    stale = false;
    const ids = sortTextIds(state.texts, state.progress);
    list.textContent = "";
    const wpm = currentPace(state).wpm;
    for (const id of ids) {
      const m = state.texts.get(id);
      if (m) list.appendChild(renderItem(id, m, wpm));
    }
    empty.hidden = ids.length > 0;
    empty.textContent = state.libLoaded ? EMPTY_TEXT : LOADING_TEXT;
    backupBtn.disabled = ids.length === 0;
  }

  function renderItem(id: string, m: TextMeta, wpm: number): HTMLLIElement {
    const summary = textSummary(m, state.progress.get(id), wpm);
    const li = document.createElement("li");
    li.className = "item";
    const openBtn = document.createElement("button");
    openBtn.className = "open";
    openBtn.type = "button";
    const title = document.createElement("span");
    title.className = "t-title";
    title.textContent = m.title || "Untitled";
    const line = document.createElement("span");
    line.className = "t-meta tabular";
    line.textContent = summary.line;
    const mini = document.createElement("div");
    mini.className = "mini";
    const fill = document.createElement("div");
    fill.style.width = summary.percent + "%";
    mini.appendChild(fill);
    openBtn.append(title, line, mini);
    openBtn.addEventListener("click", () => openFromLibrary(id));
    li.appendChild(openBtn);
    if (pendingDelete === id) {
      const confirm = document.createElement("div");
      confirm.className = "confirm";
      const q = document.createElement("span");
      q.textContent = "Delete this text?";
      const yes = smallButton("btn primary small", "Delete");
      const no = smallButton("btn ghost small", "Cancel");
      yes.addEventListener("click", () => {
        pendingDelete = null;
        deleteText(id);
      });
      no.addEventListener("click", () => {
        pendingDelete = null;
        refresh();
      });
      confirm.append(q, yes, no);
      li.appendChild(confirm);
    } else {
      const del = smallButton("btn ghost small", "Delete");
      del.setAttribute("aria-label", "Delete " + (m.title || "this text"));
      del.addEventListener("click", () => {
        pendingDelete = id;
        refresh();
      });
      li.appendChild(del);
    }
    return li;
  }

  function deleteText(id: string): void {
    const meta = state.texts.get(id);
    const prog = state.store.readProgress(id) || state.progress.get(id);
    if (!meta) return;
    state.bodies
      .get(id)
      .then((body) =>
        state.store.deleteText(id).then(() => {
          undo.show("Deleted “" + (meta.title || "this text") + "”.", () => {
            state.store
              .createText(id, meta, body, prog || noProgress())
              .catch((e: unknown) =>
                showNote(
                  note,
                  "The text couldn’t be put back. " + errorText(e),
                ),
              );
          });
        }),
      )
      .catch((e: unknown) => {
        showNote(note, "The text wasn’t deleted. " + errorText(e));
        refresh();
      });
  }

  function openFromLibrary(id: string): void {
    const meta = state.texts.get(id);
    if (!meta) return;
    state.bodies
      .get(id)
      .then((body) => {
        open(
          id,
          meta,
          body,
          state.store.readProgress(id) ||
            state.progress.get(id) ||
            noProgress(),
        );
      })
      .catch(() =>
        showNote(
          note,
          "This text couldn’t be opened. Its saved copy may have been cleared by the browser.",
        ),
      );
  }

  pasteBox.addEventListener("input", updatePasteSize);
  pasteBox.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !startBtn.disabled) {
      e.preventDefault();
      startFromRaw(pasteBox.value);
    }
  });
  startBtn.addEventListener("click", () => startFromRaw(pasteBox.value));
  byId("sample-btn").addEventListener("click", () => startFromRaw(SAMPLE_TEXT));
  /** Puts text in the box where the cursor is, as typing would, so undo takes it out again. */
  function insertInBox(text: string): void {
    pasteBox.focus();
    if (!document.execCommand?.("insertText", false, text)) {
      pasteBox.setRangeText(
        text,
        pasteBox.selectionStart,
        pasteBox.selectionEnd,
        "end",
      );
    }
    updatePasteSize();
  }
  // In the box: only a copy with formatting is taken over. Plain text is the
  // browser's to paste.
  pasteBox.addEventListener("paste", (e) => {
    const html = e.clipboardData?.getData("text/html");
    if (!html) return;
    const plain = e.clipboardData?.getData("text/plain") ?? "";
    const t = clipboardText(html, plain);
    if (!t || t === plain) return;
    e.preventDefault();
    insertInBox(t);
  });
  document.addEventListener("paste", (e) => {
    if (root.hidden) return;
    const a = document.activeElement;
    if (a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT")) return;
    const data = e.clipboardData;
    const t =
      data &&
      clipboardText(data.getData("text/html"), data.getData("text/plain"));
    if (t) {
      e.preventDefault();
      pasteBox.value = t;
      pasteBox.focus();
      updatePasteSize();
    }
  });

  return {
    onStoreChange: refresh,
    show() {
      root.hidden = false;
      if (stale) render();
      updatePasteSize();
    },
    hide() {
      undo.hide();
      pendingDelete = null;
      // Coming back always re-renders, as the original did: relative dates
      // ("last read today") may have moved on and the confirmation is gone.
      stale = true;
      root.hidden = true;
    },
    isVisible: () => !root.hidden,
    updatePasteSize,
    hideUndo: () => undo.hide(),
    showNote: (msg) => showNote(note, msg),
    startFromRaw,
  };
}

/** For a text with no saved progress; levels stay empty, as before (decoding pads). */
function noProgress(): Progress {
  return blankProgress(0, Date.now());
}

function smallButton(className: string, label: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  b.textContent = label;
  return b;
}
