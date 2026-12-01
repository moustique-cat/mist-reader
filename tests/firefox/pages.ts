import { createServer, type Server } from "node:http";

// The Pages the Firefox tests open, served from a local server.

const words = (n: number, w: string): string => Array(n).fill(w).join(" ");

/** The Article's paragraphs, as the Reader should show them. */
export const ARTICLE_PARAS = Array.from(
  { length: 30 },
  (_, i) => `Paragraph ${i + 1} about fog. ${words(60, "mist")}`,
);

export const ARTICLE_TITLE = "How fog forms – Weather Notes";

const article = (
  title: string,
  paras: readonly string[],
): string => `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>${title}</title></head>
  <body>
    <header>
      <a href="/">Weather Notes</a>
      <nav><a href="/about">About</a> <a href="/archive">Archive</a></nav>
    </header>
    <main>
      <article>
        <h1>How fog forms</h1>
        ${paras.map((p, i) => `<p id="p${i}">${p}</p>`).join("\n        ")}
        <figure><img src="/fog.png" alt="Fog" /><figcaption>A caption.</figcaption></figure>
      </article>
    </main>
    <footer>Subscribe to our newsletter.</footer>
  </body>
</html>`;

/** A second article, to open the Reader on another Page. */
export const OTHER_PARAS = [
  `Dew forms on cold nights. ${words(40, "drops")}`,
  `It dries in the morning sun. ${words(40, "warm")}`,
];

/** The smallest PDF Firefox's viewer opens. */
const PDF = `%PDF-1.4
1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj
2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj
3 0 obj <</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200]>> endobj
trailer <</Root 1 0 R>>
%%EOF
`;

const PAGES: Record<string, { type: string; body: string }> = {
  "/article": {
    type: "text/html",
    body: article(ARTICLE_TITLE, ARTICLE_PARAS),
  },
  "/other": {
    type: "text/html",
    body: article("Dew – Weather Notes", OTHER_PARAS),
  },
  "/no-article": {
    type: "text/html",
    body: `<!doctype html><html><head><title>Search</title></head><body><nav><a href="/">Home</a></nav><form><input name="q" /><button>Search</button></form></body></html>`,
  },
  "/document.pdf": { type: "application/pdf", body: PDF },
};

export interface PageServer {
  url(path: keyof typeof PAGES | string): string;
  close(): Promise<void>;
}

export async function servePages(): Promise<PageServer> {
  const server: Server = createServer((req, res) => {
    const page = PAGES[req.url ?? ""];
    if (!page) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader("content-type", `${page.type}; charset=utf-8`);
    res.end(page.body);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no port");
  return {
    url: (path) => `http://127.0.0.1:${address.port}${path}`,
    close: () => new Promise((r) => server.close(() => r())),
  };
}
