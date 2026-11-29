/**
 * A line that opens a list item: a bullet, or a number of up to three digits
 * with "." or ")", then a space. A year at the start of a wrapped line has four.
 */
const LIST_LINE =
  /^[ \t]*(?:[-*+\u2022\u25e6\u2023\u25aa]|\d{1,3}[.)])[ \t]+\S/;

/**
 * Splits raw pasted text into paragraphs of single-spaced words. Blank lines
 * separate paragraphs, and the single line breaks between them are wrapping,
 * except before a list item, which starts a paragraph of its own. With no
 * blank line anywhere, every line is a paragraph.
 */
export function normalize(raw: unknown): string[] {
  const t = String(raw || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ");
  const paras = /\n[ \t]*\n/.test(t)
    ? t.split(/\n[ \t]*\n+/).flatMap(splitListItems)
    : t.split(/\n+/);
  const out: string[] = [];
  for (const para of paras) {
    const ws = para.split(/\s+/).filter(Boolean);
    if (ws.length) out.push(ws.join(" "));
  }
  return out;
}

function splitListItems(block: string): string[] {
  const out: string[] = [];
  for (const line of block.split("\n")) {
    if (out.length && !LIST_LINE.test(line)) out[out.length - 1] += "\n" + line;
    else out.push(line);
  }
  return out;
}

export function countWords(paras: readonly string[]): number {
  let n = 0;
  for (const p of paras) n += p.split(" ").length;
  return n;
}

export function makeTitle(paras: readonly string[]): string {
  const first = paras[0] || "Untitled";
  if (first.length <= 60) return first;
  const cut = first.lastIndexOf(" ", 60);
  return first.slice(0, cut > 20 ? cut : 60) + "…";
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
