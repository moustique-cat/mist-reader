# Mist Reader: project structure and optimisation — design

Date: 2026-11-27
Status: draft for approval (builder check done)

## Intent

Mist Reader is a public repository. Today the whole app is one 951-line
`index.html` (about 100 lines of CSS and 700 lines of ES5-style JavaScript in
one closure, sharing top-level mutable state), with no tests, linting, CI or
build. The owner wants it to read as a professional project — clear structure,
standard tooling, tests — and to be well optimised.

This is a restructure, not a redesign. People using the app should notice
nothing except that the page loads faster and no longer contacts Google.

## Goals

1. A conventional project layout: source split into focused modules under
   `src/`, with a build, tests, lint, formatting and CI.
2. Tests that lock in current behaviour **before** code is moved, so the move
   cannot silently change what the app does.
3. Optimisation where measurement shows a real gain (see "Optimisation").
4. A README written for someone landing on a public repo.
5. Automatic deployment to GitHub Pages from `main`.

## Non-goals

- New features (splitting text into sections, comprehension checks, reading
  history — the README's "left out for now" list stays left out).
- Visual or wording changes to the app. Every user-facing string stays as it
  is. (Exception: none planned. If the builder finds a string that must
  change, it is called out in the PR.)
- Touch support. The app still says the mist won't lift on touch screens.
- Changing how long texts are rendered (no virtualised/windowed list).
  Measured in Chromium on the current page: a 30,000-word text opens in about
  0.2 s, 100,000 words in about 0.7 s, and six seconds of reading used 0.04 s
  of script time. That doesn't justify the complexity.
- Offline/PWA support, service workers, analytics.
- Keeping the "download `index.html` and open it from disk" route. Decided by
  the owner: dropped. The app is served from GitHub Pages only.

## Anti-goals (failure even if the code is cleaner)

- **Anyone loses or corrupts saved texts or progress.** Existing browser data
  and existing backup files must keep working with no migration step.
- The page gets heavier or slower to first paint than today.
- A behaviour change slips in unnoticed (e.g. words clearing on a quick sweep,
  progress going backwards after a restore, undo no longer working).
- Tooling so heavy that a one-line fix needs ceremony beyond `npm run check`.

## Constraints

### Saved data compatibility (must not change)

These formats are a public contract with every existing user's browser and
backup files. Tests must pin them.

- **localStorage keys** (prefix `mist.v1.`):
  - `mist.v1.text.<id>` → JSON meta
    `{title, wordCount, paraCount, tokenizer, createdAt}`
  - `mist.v1.body.<id>` → JSON string: paragraphs joined with `\n`, words in a
    paragraph joined by single spaces
  - `mist.v1.prog.<id>` → JSON progress
    `{gen, levels, cleared, lastWord, activeMs, wordCount, updatedAt}`
  - `mist.v1.probe` → written and removed to test whether storage works
- **Settings keys**: `mist.set.lift` (0.2–1.5, default 0.6),
  `mist.set.zone` (`narrow|medium|wide`, default `medium`),
  `mist.set.band` (`on|off`, default `on`).
- **Progress encoding**: `levels` has one character per word. `'0'`–`'y'`
  (base 36) is partial clearing in 35 steps; `'z'` is cleared. `gen` is the
  start-over generation: a higher `gen` wins outright; within the same `gen`
  progress is merged per word by maximum and never goes down.
- **Tokenisation** (`TOKENIZER = 1`): progress is keyed by word index, so
  `normalize()` must produce byte-identical output for every input. Any change
  to it requires a tokenizer bump and a migration, which is out of scope.
- **Backup file**: `{app: 'mist-reader', version: 1, exportedAt, texts: [{id,
  meta, body, progress}]}`, file name `mist-reader-backup-YYYY-MM-DD.json`.
  Restore skips items with a different tokenizer, adds unknown ids, and merges
  progress for known ids using the rules above.
- **Cross-tab behaviour**: another tab's saves (the `storage` event) update
  the library and the open reader; a start-over in another tab wins.
- **Saving on close**: progress is written synchronously on `pagehide`,
  `visibilitychange` (hidden) and window `blur`, so nothing is lost when the
  tab closes.
- **Only one data format exists.** The repository history has one version of
  `index.html`, so the fixtures only need to cover the current format.

### Platform

- Served at `https://moustique-cat.github.io/mist-reader/`, so the build's
  base path is `/mist-reader/`.
- The current page already needs modern browsers (it uses `color-mix()`:
  Chrome/Edge 111+, Safari 16.2+, Firefox 113+). Build target: ES2022.
- Fonts: Inter (UI, weights 400/500/600) and Literata (reading, optical size
  axis 7–72, weights 400/600), both SIL Open Font License, so they can be
  bundled. `font-display: swap` stays, with the existing system-font
  fallbacks.

## Approaches considered

**A. Vite + TypeScript, no UI framework — chosen.** Source split into ES
modules under `src/`; Vite builds a minified, hashed production bundle and
handles bundled fonts; TypeScript (strict) types the saved-data shapes, which
is where the real risk is; Vitest for unit tests, Playwright for browser
tests; ESLint + Prettier; GitHub Actions for checks and Pages deploy.
Trade-off: contributors need Node, but it is the setup most of them will
recognise.

**B. Vite + plain JavaScript with JSDoc types.** Same structure and tests,
less ceremony, but weaker checking and a less familiar convention for a
public project.

**C. No build: native ES modules served as-is.** Simplest, but no
minification or font pipeline, so it falls short on "well optimised".

**Rejected: a UI framework (React, Svelte, etc.).** The hot path updates
thousands of word `<span>`s directly, frame by frame. A framework adds weight
and a rewrite of that path for no gain.

The owner left the how to Claude; Claude picked A.

## Design

### Tooling (decided)

- npm, with a committed `package-lock.json`; Node version pinned in
  `.nvmrc` and `package.json` `engines` (current LTS).
- **Vite** for dev server and build; `base: '/mist-reader/'`.
- **TypeScript**, `strict: true`, `noEmit` (Vite transpiles; `tsc` type-checks).
- **Vitest** for unit tests, with a DOM environment for the storage and UI
  module tests.
- **Playwright** (Chromium in CI) for browser tests against the built app via
  `vite preview`.
- **ESLint** (flat config, typescript-eslint recommended) and **Prettier**.
- `npm run check` runs everything CI runs: format check, lint, type-check,
  unit tests, build, browser tests.
- **GitHub Actions**: one workflow runs `check` on pushes and pull requests;
  one deploys `dist/` to GitHub Pages on pushes to `main` (official
  `actions/deploy-pages`).
- `.editorconfig`, `.gitignore` (`node_modules/`, `dist/`, test output).

### Source layout (decided in outline; names left to the builder)

```
index.html                 markup only; loads /src/main.ts
src/
  main.ts                  wires everything together, starts the app
  core/                    pure logic, no DOM, fully unit-tested
    text.ts                normalize, countWords, makeTitle, newId
    levels.ts              encode/decode/merge levels, countDone
    progress.ts            mergeProgress, blank progress factory
    pace.ts                reading pace and "about N min" text
    format.ts              number and relative-date formatting
    constants.ts           LV, TOKENIZER, ZONES, timings (named)
    types.ts               TextMeta, Progress, Backup, Settings, Store
  storage/
    local-store.ts         localStorage-backed store
    memory-store.ts        fallback when storage is blocked
    settings.ts            read/write mist.set.* with validation
  ui/
    library.ts             paste box, text list, delete + undo
    reader.ts              opening/closing a text, rendering words
    mist.ts                pointer tracking, hit test, lens, frame loop
    saving.ts              dirty tracking, flush, cross-tab merge
    adjust.ts              settings panel
    focus.ts               focus mode / fullscreen
    backup.ts              back up and restore
    notes.ts               status notes and undo bars
  styles/                  CSS split by area (base, library, reader)
  fonts.ts                 imports the bundled font CSS
tests/
  unit/                    Vitest
  e2e/                     Playwright
  fixtures/                old-format storage dumps and backup files
```

Principles for the split:

- `core/` is pure and has no DOM or storage access, so it is trivially
  testable.
- The reader's state (today the top-level `R`) becomes one explicit object
  owned by the reader module and passed to the modules that need it, rather
  than module-level globals scattered across files.
- Repeated code becomes one helper: the default progress object (four copies
  today) and "body from cache, else from store" (three copies today).
- Magic numbers get names in `constants.ts`: the 4 s activity window, 2 min /
  150 words for "your pace", the 10 s retry, the 4 px arming threshold, the
  60 / 600 wpm clamp, and so on.
- The invisible literal non-breaking space in `normalize()`'s regex becomes
  ` ` (same behaviour, now visible).
- `window.__mist` (a manual test hook) is removed; tests import modules.
- The store interface keeps its current shape (`subscribeLibrary`,
  `readBody`, `readProgress`, `createText`, `updateMeta`, `writeProgress`,
  `deleteText`, `persistent`), typed as an interface both stores implement.
  `readProgress` stays synchronous, because the close-time flush depends on
  it, and keeps reading straight from localStorage, so a write from another
  tab is never missed.
- Behaviour is preserved as it is, quirks included. A clear bug found along
  the way is fixed only in its own commit, with a test, and listed in the PR;
  nothing that touches the saved-data formats changes.

### Testing strategy (decided)

Order matters: lock behaviour first, then move code.

1. **Browser tests against the current page first.** Before any source
   moves, write Playwright tests that run against today's `index.html` and
   pass. They then run unchanged against the new build. They cover at least:
   - pasting shows word count and reading time; start reading
   - resting the cursor clears words; a quick sweep clears nothing
   - progress survives a reload, and the "You stopped here" marker shows
   - lift time, clearing width and band settings persist
   - start over + undo; delete + undo
   - backup produces the documented file; restore adds texts and never lowers
     progress
   - two tabs: progress in one shows in the other; start-over in one wins
   - storage blocked: the warning note shows and reading still works
2. **Compatibility fixtures.** Capture localStorage contents and a backup
   file produced by the current page and commit them under
   `tests/fixtures/`. Tests load them into the new build and check texts,
   progress and settings come back exactly.
3. **Unit tests** for every `core/` function, including `normalize()` cases
   for CRLF, non-breaking spaces, single vs double newlines and blank
   paragraphs, and `mergeProgress()` generation rules.
4. **Unit tests for storage**: both stores behave the same against a shared
   test suite; quota errors map to `quota_exceeded`; a failed first write
   leaves no partial keys.

### Optimisation (decided)

Each item comes from measuring or reading the current page:

1. **Bundle the fonts.** Replace the Google Fonts stylesheet (blocks first
   paint, needs the network, and lets Google see every visit) with the
   `@fontsource-variable/inter` and `@fontsource-variable/literata` packages.
   Their CSS uses `unicode-range`, so browsers download only the scripts a
   page needs. This also makes the README's "nothing is sent anywhere" true.
   Use the Literata files that include the optical-size axis. The packages
   name the families `"Inter Variable"` and `"Literata Variable"`; the
   existing system-font fallbacks stay after them.
2. **Stop wasted work on every save.** Today each progress save (about once a
   second while reading) re-reads and re-parses every `mist.v1.*` key and
   rebuilds the hidden library list. Instead:
   - the store updates its in-memory copy after its own writes, and notifies
     with only what changed;
   - a `storage` event from another tab re-reads only the key it names (or
     everything when the key is `null`, i.e. storage was cleared);
   - the library re-renders only when it is visible, or is marked stale and
     re-rendered when it is next shown.
3. **Production build inlines the minified CSS and JS into `index.html`.**
   GitHub Pages gives every file a fixed 10-minute cache lifetime and allows
   no custom headers, so separate CSS and JS files would add a round trip
   before first paint on every return visit. Inlined, a return visit costs
   one request before paint, as today. Font files stay separate, hashed
   files; the two Latin font files used on first paint (Inter and Literata,
   upright) get `<link rel="preload">` so they are fetched as soon as the
   HTML arrives.
   Known trade-off: on a return visit more than 10 minutes later, the fonts
   are rechecked with the server instead of coming fresh from Google's
   long-lived cache. On a slow connection the reading font may visibly swap
   in. That is the price of not contacting Google, and was judged worth it.
4. **Budgets checked in CI**: the built `index.html` gzipped is no larger
   than today's page gzipped (15.1 kB); on load, the page requests only
   `index.html` and same-origin font files (no third parties).

Not changed: the per-word span rendering, the `requestAnimationFrame` loop,
and the geometry cache. They measured fine.

### README (decided outline)

Written for a visitor to a public repo, in this order:

1. What Mist Reader is (one short paragraph) and a link to use it.
2. How to use it (the current "How to use it" list, kept).
3. Where your texts are kept, and backups (current text, kept, minus the
   Google Fonts line).
4. Browser support and "use a mouse or trackpad".
5. Working on the code: requirements, `npm install`, `npm run dev`,
   `npm run check`, a one-paragraph map of `src/`, and how deploys happen.
6. License.

Removed: the GitHub Pages setup steps (deployment is automatic now), the
"open the file" route, and the "What to try" tester questions.

### Delivery

- Work on branch `restructure-project`, opened as one pull request to
  `main`, in reviewable commits (tests first, then the move, then
  optimisations, then docs).
- **Before merging**, the owner switches **Settings → Pages → Source** to
  **GitHub Actions** (one-time). It isn't known whether Pages currently
  publishes `main` or `poc-standalone` (the API is unreachable from the
  build environment). Switching first is safe either way: the current
  deployment stays live until the first workflow deploy, and merging can
  then never publish raw source. The PR description gives this order.
- The deploy workflow also has a manual trigger (`workflow_dispatch`), so
  the first deploy can be re-run if needed.
- Once the new deploy is live, the stale `poc-standalone` branch can be
  deleted. That is the owner's call.

## Left to the builder

- Exact dependency versions (current stable, consistent with each other).
- File and function names within the outlined layout; whether a module
  splits further.
- ESLint rules beyond the recommended sets, and Prettier options (keep
  defaults unless there's a reason).
- Vitest DOM environment (jsdom or happy-dom).
- How the CSS is divided into files.
- Commit granularity within the order above.
- Whether to add Dependabot (not required).
