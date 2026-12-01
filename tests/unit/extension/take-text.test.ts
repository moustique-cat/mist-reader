// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  MIN_ARTICLE_WORDS,
  takeText,
  type Taken,
} from "../../../src/extension/take-text";

const words = (n: number, w = "fog"): string => Array(n).fill(w).join(" ");

/**
 * The test's document becomes a page with site clutter around an article of
 * the given markup; it is the document a selection can be made in.
 */
function page(
  article: string,
  title = "How fog forms – Weather Notes",
): Document {
  document.getSelection()?.removeAllRanges();
  document.title = title;
  document.body.innerHTML = `
    <header><a href="/">Weather Notes</a><nav><a href="/a">About</a> <a href="/b">Archive</a></nav></header>
    <main><article>${article}</article></main>
    <aside><h2>Related</h2><ul><li><a href="/x">Rain</a></li><li><a href="/y">Snow</a></li></ul></aside>
    <footer>© Weather Notes. Subscribe to our newsletter.</footer>`;
  return document;
}

const ARTICLE = `
  <h1>How fog forms</h1>
  <p>${words(40, "Fog")} forms when <a href="/air">moist air</a> cools.</p>
  <figure><img src="fog.jpg" alt="Fog over a lake"><figcaption>Fog over a lake at dawn.</figcaption></figure>
  <h2>Kinds of fog</h2>
  <ul><li>Radiation fog ${words(20, "settles")}</li><li>Advection fog ${words(20, "drifts")}</li></ul>
  <table><tr><td>Visibility</td><td>1 km</td></tr></table>
  <pre><code>let dew = point(air);</code></pre>
  <p>It lifts as the sun warms the <em>ground</em>, ${words(40, "slowly")}.</p>`;

function text(taken: Taken): { title: string; paras: string[] } {
  if (taken.kind !== "text") throw new Error("no text was taken");
  return taken;
}

describe("takeText", () => {
  it("takes the Article's headings, paragraphs and list items as paragraphs", () => {
    // The heading that repeats the title is left to the title, as Firefox's Reader View does.
    const { title, paras } = text(takeText(page(ARTICLE), null));
    expect(title).toBe("How fog forms – Weather Notes");
    expect(paras).toEqual([
      `${words(40, "Fog")} forms when moist air cools.`,
      "Kinds of fog",
      `Radiation fog ${words(20, "settles")}`,
      `Advection fog ${words(20, "drifts")}`,
      `It lifts as the sun warms the ground, ${words(40, "slowly")}.`,
    ]);
  });

  it("leaves out images, captions, tables, code and the page around the Article", () => {
    const all = text(takeText(page(ARTICLE), null)).paras.join(" ");
    for (const gone of [
      "Fog over a lake",
      "Visibility",
      "dew",
      "Archive",
      "Related",
      "Subscribe",
    ])
      expect(all).not.toContain(gone);
  });

  it("reads the Selection instead of the Article", () => {
    const doc = page(ARTICLE);
    const range = doc.createRange();
    range.selectNodeContents(doc.querySelector("h2") as Element);
    const selection = doc.getSelection() as Selection;
    selection.addRange(range);
    expect(text(takeText(doc, selection)).paras).toEqual(["Kinds of fog"]);
  });

  it("splits a Selection into paragraphs as a paste does", () => {
    const doc = page(ARTICLE);
    const range = doc.createRange();
    range.setStartBefore(doc.querySelector("h2") as Element);
    range.setEndAfter(doc.querySelector("ul") as Element);
    const selection = doc.getSelection() as Selection;
    selection.addRange(range);
    expect(text(takeText(doc, selection)).paras).toEqual([
      "Kinds of fog",
      `Radiation fog ${words(20, "settles")}`,
      `Advection fog ${words(20, "drifts")}`,
    ]);
  });

  it("takes the Article when the Selection is only a caret", () => {
    const doc = page(ARTICLE);
    const range = doc.createRange();
    range.setStart(doc.querySelector("h2") as Element, 0);
    const selection = doc.getSelection() as Selection;
    selection.addRange(range);
    expect(text(takeText(doc, selection)).paras).toEqual(
      text(takeText(page(ARTICLE), null)).paras,
    );
  });

  it("finds no article on a page without one", () => {
    document.title = "Search";
    document.body.innerHTML = `<nav><a href="/">Home</a></nav><form><input name="q"><button>Search</button></form>`;
    expect(takeText(document, null)).toEqual({ kind: "none" });
  });

  it(`counts an Article under ${MIN_ARTICLE_WORDS} words as no article`, () => {
    const short = `<p>${words(MIN_ARTICLE_WORDS - 1)}</p>`;
    const enough = `<p>${words(MIN_ARTICLE_WORDS)}</p>`;
    expect(takeText(page(short), null)).toEqual({ kind: "none" });
    expect(text(takeText(page(enough), null)).paras).toEqual([
      words(MIN_ARTICLE_WORDS),
    ]);
  });

  it("titles a page without a title after its first words", () => {
    const { title } = text(takeText(page(ARTICLE, ""), null));
    expect(title).toBe("How fog forms");
  });

  it("leaves the Page as it was", () => {
    const doc = page(ARTICLE);
    const before = doc.documentElement.outerHTML;
    takeText(doc, null);
    expect(doc.documentElement.outerHTML).toBe(before);
  });
});
