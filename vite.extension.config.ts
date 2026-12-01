import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

// The Firefox extension, built into dist-extension/. `vite build -c
// vite.extension.config.ts` builds its pages; `--mode extract` then adds
// extract.js, the script the button injects into a Page.

const PLACEHOLDER =
  "<!-- the web app's Reader, copied from index.html at build -->";

/** index.html's `<div id="reader">` with everything inside it. */
export function readerMarkup(html: string): string {
  const start = html.indexOf('<div id="reader"');
  if (start < 0) throw new Error("index.html has no #reader");
  const tag = /<(\/?)div\b/g;
  tag.lastIndex = start;
  let depth = 0;
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(start, html.indexOf(">", m.index) + 1);
  }
  throw new Error("index.html's #reader is not closed");
}

/** Puts the web app's Reader markup into the extension's Reader page. */
function sharedReader(): Plugin {
  return {
    name: "mist-shared-reader",
    transformIndexHtml(html) {
      if (!html.includes(PLACEHOLDER)) return html;
      const page = readFileSync(new URL("index.html", import.meta.url), "utf8");
      return html.replace(PLACEHOLDER, readerMarkup(page));
    },
  };
}

/** Ships the licence inside the extension, so its terms travel with it. */
function licenseFile(): Plugin {
  return {
    name: "mist-license",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "LICENSE",
        source: readFileSync(new URL("LICENSE", import.meta.url), "utf8"),
      });
    },
  };
}

export default defineConfig(({ mode }) =>
  mode === "extract"
    ? {
        build: {
          outDir: "dist-extension",
          emptyOutDir: false,
          target: "firefox140",
          lib: {
            entry: "src/extension/extract.ts",
            formats: ["iife"],
            name: "mistExtract",
            fileName: () => "extract.js",
          },
          rolldownOptions: {
            // The script's last value is what the button receives.
            output: { postFooter: "mistExtract;" },
          },
        },
      }
    : {
        root: "extension",
        plugins: [sharedReader(), licenseFile()],
        build: {
          outDir: "../dist-extension",
          emptyOutDir: true,
          target: "firefox140",
          assetsInlineLimit: 0,
          modulePreload: { polyfill: false },
          rolldownOptions: {
            input: {
              reader: "extension/reader.html",
              button: "extension/button.html",
            },
          },
        },
      },
);
