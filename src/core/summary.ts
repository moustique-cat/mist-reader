import { formatNumber, whenText } from "./format";
import { minutesText } from "./pace";
import type { Progress, TextMeta } from "./types";

/** Newest activity first: last progress save, else when the text was added. */
export function sortTextIds(
  texts: ReadonlyMap<string, TextMeta>,
  progress: ReadonlyMap<string, Progress>,
): string[] {
  const stamp = (id: string) =>
    progress.get(id)?.updatedAt || texts.get(id)?.createdAt || 0;
  return Array.from(texts.keys()).sort((a, b) => stamp(b) - stamp(a));
}

/** The grey summary line under a library title, and the mini bar's percentage. */
export function textSummary(
  meta: TextMeta,
  p: Progress | undefined,
  wpm: number,
  now: Date = new Date(),
): { line: string; percent: number } {
  const total = meta.wordCount || 0;
  const done = p?.cleared || 0;
  const percent = total ? Math.floor((100 * done) / total) : 0;
  const pctText = done && !percent ? "under 1%" : percent + "%";
  const bits = [formatNumber(total) + " words"];
  if (done >= total && total) bits.push("finished");
  else if (!done) {
    bits.push("not started");
    bits.push(minutesText(total, wpm));
  } else {
    bits.push(pctText + " read");
    bits.push(minutesText(total - done, wpm) + " left");
  }
  if (p?.updatedAt && done)
    bits.push("last read " + whenText(p.updatedAt, now));
  return { line: bits.join(" · "), percent };
}

export function readerStatus(done: number, total: number, wpm: number): string {
  if (done >= total) return "Finished · all " + formatNumber(total) + " words";
  return (
    formatNumber(done) +
    " of " +
    formatNumber(total) +
    " words · " +
    minutesText(total - done, wpm) +
    " left"
  );
}
