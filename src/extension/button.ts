// The toolbar button's panel. On a Page it takes the text and opens the
// Reader in the same tab, then closes; when there's nothing to read it stays
// open with one line saying why. On the Reader page it goes back to the Page.
import { handOver } from "./hand-over";
import type { Taken } from "./take-text";

const NO_ARTICLE =
  "No article found on this page. Select the text you want to read, then press the button again.";
const PROTECTED =
  "Firefox doesn’t let extensions read this page. That includes its own pages, addons.mozilla.org and PDFs.";

const READER_PAGE = "reader.html";

/** Only web pages and files can be read; Firefox keeps its own pages to itself. */
const READABLE = /^(https?|file):/;

function say(message: string): void {
  const el = document.getElementById("message") as HTMLElement;
  el.textContent = message;
  el.hidden = false;
}

async function press(): Promise<void> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const tabId = tab?.id;
  if (tabId === undefined) return say(PROTECTED);
  if (tab.url?.startsWith(browser.runtime.getURL(READER_PAGE))) {
    await browser.tabs.goBack(tabId);
    return window.close();
  }
  // Injecting into about: pages, Reader View or view-source never settles.
  if (!READABLE.test(tab.url ?? "")) return say(PROTECTED);
  let ran: Array<{ result?: unknown }>;
  try {
    ran = await browser.scripting.executeScript({
      target: { tabId },
      files: ["extract.js"],
    });
  } catch {
    return say(PROTECTED);
  }
  // Firefox runs nothing in its PDF viewer or on Mozilla's own sites.
  if (!ran.length) return say(PROTECTED);
  const taken = ran[0].result as Taken | undefined;
  if (!taken || taken.kind === "none") return say(NO_ARTICLE);
  await handOver(tabId, { title: taken.title, paras: taken.paras });
  await browser.tabs.update(tabId, {
    url: browser.runtime.getURL(READER_PAGE),
  });
  window.close();
}

press();
