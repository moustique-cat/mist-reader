// Verifies the production build against the size and request budgets.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_GZIP = 16700;
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const errors = [];
const fail = (m) => errors.push(m);

// Files: index.html plus assets/*.woff2 only
if (!existsSync(join(dist, "index.html"))) {
  console.error("check-dist: dist/index.html is missing (run the build first)");
  process.exit(1);
}
const walk = (dir, prefix = "") =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? walk(join(dir, e.name), `${prefix}${e.name}/`)
      : [`${prefix}${e.name}`],
  );
const files = walk(dist);
for (const f of files) {
  if (f === "index.html") continue;
  if (/^assets\/[^/]+\.woff2$/.test(f)) continue;
  fail(`unexpected file in dist: ${f} (only index.html and assets/*.woff2)`);
}
if (!files.some((f) => f.endsWith(".woff2"))) fail("dist has no .woff2 fonts");

// Size
const html = readFileSync(join(dist, "index.html"), "utf8");
const gz = gzipSync(html, { level: 9 }).length;
console.log(`dist/index.html gzipped: ${gz} bytes (budget ${MAX_GZIP})`);
if (gz > MAX_GZIP) fail(`index.html is ${gz} bytes gzipped, over ${MAX_GZIP}`);

// No third-party hosts
for (const host of ["googleapis", "gstatic"]) {
  if (html.includes(host)) fail(`index.html mentions ${host}`);
}

// Font preloads
const preloads =
  html.match(
    /<link rel="preload" as="font" type="font\/woff2" crossorigin[^>]*>/g,
  ) ?? [];
if (preloads.length !== 2) {
  fail(`expected 2 font preload links, found ${preloads.length}`);
}
for (const re of [
  /inter-latin-wght-normal-.*\.woff2/,
  /literata-latin-opsz-normal-.*\.woff2/,
]) {
  if (!preloads.some((p) => re.test(p))) fail(`no font preload matching ${re}`);
}
// Ahead of the inline CSS and JS, so the font fetch starts first.
const firstInline = Math.min(
  ...["<style", "<script"].map((t) => html.indexOf(t)).filter((i) => i >= 0),
);
if (preloads.some((p) => html.indexOf(p) > firstInline)) {
  fail("font preloads must come before the inline <style> and <script>");
}

if (errors.length) {
  for (const e of errors) console.error(`check-dist: ${e}`);
  process.exit(1);
}
console.log("check-dist: ok");
