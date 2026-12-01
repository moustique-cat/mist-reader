import { Readability } from "@mozilla/readability";
import { countWords, makeTitle, normalize } from "../core/text";

/** What the button found on a Page: the text to read, or nothing. */
export type Taken =
  { kind: "text"; title: string; paras: string[] } | { kind: "none" };

/** An Article shorter than this is not one: Readability found a fragment. */
export const MIN_ARTICLE_WORDS = 30;

/** Left out of the Article with everything inside them. */
const SKIPPED = new Set([
  "IMG",
  "PICTURE",
  "FIGURE",
  "FIGCAPTION",
  "TABLE",
  "PRE",
  "SVG",
  "MATH",
  "VIDEO",
  "AUDIO",
  "IFRAME",
  "OBJECT",
  "BUTTON",
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
]);

/** Each of these starts a new paragraph; anything else runs on inline. */
const BLOCKS = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "DD",
  "DETAILS",
  "DIV",
  "DL",
  "DT",
  "FOOTER",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HR",
  "LI",
  "MAIN",
  "NAV",
  "OL",
  "P",
  "SECTION",
  "SUMMARY",
  "UL",
]);

/** The Article's words, one paragraph per paragraph, list item or heading. */
function paragraphsOf(root: Node): string[] {
  const out: string[] = [];
  let buf = "";
  const end = (): void => {
    if (buf.trim()) out.push(buf);
    buf = "";
  };
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      buf += node.textContent ?? "";
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = (node as Element).tagName.toUpperCase();
    if (SKIPPED.has(tag)) return;
    if (tag === "BR") {
      buf += " ";
      return;
    }
    const block = BLOCKS.has(tag);
    if (block) end();
    for (const child of node.childNodes) walk(child);
    if (block) end();
  };
  walk(root);
  end();
  return out;
}

/**
 * The text to read on a Page: the Selection if there is one, else the
 * Article. Both go through `normalize()`, so they split into words as a
 * paste does. The Page itself is never changed: Readability reads a copy.
 */
export function takeText(doc: Document, selection: Selection | null): Taken {
  const selected =
    selection && !selection.isCollapsed ? normalize(String(selection)) : [];
  let paras = selected;
  if (!paras.length) {
    const copy = doc.cloneNode(true) as Document;
    const article = new Readability(copy, {
      serializer: (node: Node) => node,
    }).parse();
    paras = article?.content
      ? normalize(paragraphsOf(article.content).join("\n\n"))
      : [];
    if (countWords(paras) < MIN_ARTICLE_WORDS) return { kind: "none" };
  }
  const title = doc.title.replace(/\s+/g, " ").trim() || makeTitle(paras);
  return { kind: "text", title, paras };
}
