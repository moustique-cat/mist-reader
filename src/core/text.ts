/** Splits raw pasted text into paragraphs of single-spaced words. */
export function normalize(raw: unknown): string[] {
  const t = String(raw || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ");
  const paras = /\n[ \t]*\n/.test(t) ? t.split(/\n[ \t]*\n+/) : t.split(/\n+/);
  const out: string[] = [];
  for (const para of paras) {
    const ws = para.split(/\s+/).filter(Boolean);
    if (ws.length) out.push(ws.join(" "));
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
