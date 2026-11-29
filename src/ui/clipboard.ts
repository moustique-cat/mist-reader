import { countWords, normalize } from "../core/text";

// Turns what the clipboard holds into the plain text the paste box takes.
// A copy from a web page or a document carries its markup beside the plain
// text, and only the markup says where list items and headings begin.

/** Elements whose text is a paragraph of its own. */
const BLOCKS = new Set(
  (
    "ADDRESS ARTICLE ASIDE BLOCKQUOTE CAPTION DD DETAILS DIV DL DT FIELDSET " +
    "FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN MENU " +
    "NAV OL P PRE SECTION SUMMARY TABLE TBODY TFOOT THEAD TR UL"
  ).split(" "),
);
/** Elements that hold no text to read. */
const SKIPPED = new Set(
  (
    "AUDIO CANVAS HEAD IFRAME INPUT NOSCRIPT OBJECT SCRIPT SELECT STYLE SVG " +
    "TEMPLATE TEXTAREA TITLE VIDEO"
  ).split(" "),
);
const BULLET = "•";
/** The formatted copy is trusted only if it kept this share of the plain copy's words. */
const MIN_WORD_SHARE = 0.9;

interface ListCounter {
  ordered: boolean;
  next: number;
  step: number;
}

function intAttr(el: Element, name: string): number | null {
  const v = el.getAttribute(name);
  return v !== null && /^\s*-?\d+\s*$/.test(v) ? parseInt(v, 10) : null;
}

function inlineStyle(el: Element): string {
  return el.getAttribute("style") ?? "";
}

/**
 * The text of copied markup: paragraphs apart by a blank line, a list item
 * led by its number or a bullet, a `<br>` as a line break.
 */
export function htmlToText(html: string): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  const paras: string[] = [];
  const lists: ListCounter[] = [];
  let buf = "";
  /** The number or bullet of the list item being read, until its first text takes it. */
  let marker: string | null = null;

  function flush(): void {
    const text = buf
      .split("\n")
      .map((line) => line.trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    buf = "";
    if (!text) return;
    paras.push(marker ? marker + " " + text : text);
    marker = null;
  }

  function openList(el: Element): void {
    const ordered = el.tagName === "OL";
    const reversed = ordered && el.hasAttribute("reversed");
    const items = [...el.children].filter((c) => c.tagName === "LI").length;
    lists.push({
      ordered,
      next: intAttr(el, "start") ?? (reversed ? items : 1),
      step: reversed ? -1 : 1,
    });
  }

  function itemMarker(el: Element): string {
    const list = lists[lists.length - 1];
    if (!list || !list.ordered) return BULLET;
    const n = intAttr(el, "value") ?? list.next;
    list.next = n + list.step;
    return n + ".";
  }

  function walk(node: Node, pre: boolean): void {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.nodeValue ?? "";
      buf += pre ? t.replace(/[^\S\n]+/g, " ") : t.replace(/\s+/g, " ");
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toUpperCase();
    const style = inlineStyle(el);
    if (
      SKIPPED.has(tag) ||
      el.hasAttribute("hidden") ||
      /display\s*:\s*none/i.test(style)
    )
      return;
    if (tag === "BR") {
      buf += "\n";
      return;
    }
    const space = /white-space\s*:\s*([a-z-]+)/i.exec(style)?.[1].toLowerCase();
    if (tag === "PRE" || (space && space !== "normal" && space !== "nowrap"))
      pre = true;
    else if (space) pre = false;

    const block = BLOCKS.has(tag);
    const list = tag === "OL" || tag === "UL" || tag === "MENU";
    if (block) flush();
    if (list) openList(el);
    if (tag === "LI") marker = itemMarker(el);
    for (const child of el.childNodes) walk(child, pre);
    if (block) flush();
    // An item with no text of its own leaves no marker for what follows.
    if (tag === "LI") marker = null;
    if (list) lists.pop();
    // Cells of a row are words apart, not run together.
    if (tag === "TD" || tag === "TH") buf += " ";
  }

  walk(doc.body, false);
  flush();
  return paras.join("\n\n");
}

/**
 * What a paste should put in the box: the formatted copy turned into text, or
 * the plain copy when there is no formatted one or it came out short of words
 * (some programs put only a picture or a stub in the formatted copy).
 */
export function clipboardText(html: string, plain: string): string {
  const rich = htmlToText(html);
  if (!rich) return plain;
  const words = (t: string) => countWords(normalize(t));
  return words(rich) >= MIN_WORD_SHARE * words(plain) ? rich : plain;
}
