import type { Plugin } from "vite";

const FONT_PRELOADS = [
  /^inter-latin-wght-normal-.*\.woff2$/,
  /^literata-latin-opsz-normal-.*\.woff2$/,
];

/** `</script` inside inline code would end the element early. */
const escapeScript = (code: string) =>
  code.replace(/<\/script/gi, "<\\/script");
/** Likewise `</style` inside inline CSS. */
const escapeStyle = (css: string) => css.replace(/<\/style/gi, "<\\/style");

/**
 * Production only: puts the minified JS and CSS into index.html (GitHub Pages
 * caches every file for a fixed 10 minutes, so separate files would add a
 * round trip before first paint), and preloads the two Latin fonts.
 */
export function inlineAssets(): Plugin {
  let base = "/";
  const inlined = new Set<string>();

  return {
    name: "mist-inline-assets",
    apply: "build",
    // Run after Vite's own HTML plugin, so its output is in the bundle.
    enforce: "post",
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        // `src`/`href` are base-prefixed; the bundle is keyed by file name.
        const fileOf = (url: string) => url.slice(url.indexOf("assets/"));

        let out = html.replace(
          /<script type="module" crossorigin src="([^"]+)"><\/script>/g,
          (tag, src: string) => {
            const chunk = bundle[fileOf(src)];
            if (!chunk || chunk.type !== "chunk") return tag;
            inlined.add(chunk.fileName);
            return `<script type="module">${escapeScript(chunk.code)}</script>`;
          },
        );
        out = out.replace(
          /<link rel="stylesheet" crossorigin href="([^"]+)">/g,
          (tag, href: string) => {
            const asset = bundle[fileOf(href)];
            if (!asset || asset.type !== "asset") return tag;
            inlined.add(asset.fileName);
            return `<style>${escapeStyle(String(asset.source))}</style>`;
          },
        );

        const preloads = FONT_PRELOADS.flatMap((re) =>
          Object.keys(bundle)
            .filter((f) => re.test(f.replace(/^assets\//, "")))
            .map((f) => ({
              tag: "link" as const,
              attrs: {
                rel: "preload",
                as: "font",
                type: "font/woff2",
                crossorigin: "",
                href: base + f,
              },
            })),
        );
        return {
          html: out,
          // First in <head>: the font fetch starts before the inline CSS and JS are parsed.
          tags: preloads.map((t) => ({
            ...t,
            injectTo: "head-prepend" as const,
          })),
        };
      },
    },
    generateBundle(_options, bundle) {
      for (const name of inlined) delete bundle[name];
    },
  };
}
