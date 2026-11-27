# Project Structure and Optimisation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single-file Mist Reader into a Vite + TypeScript project with tests, lint, CI and Pages deploy, without changing what users see, and with a faster, Google-free first load.

**Architecture:** Behaviour is locked first by Playwright tests that run against a frozen copy of today's page. Pure logic moves to `src/core/` (unit-tested), storage to `src/storage/` (one contract suite for both stores), and DOM code to small `src/ui/` modules that share one explicit `AppState` object. The production build inlines CSS and JS into `index.html` and self-hosts the fonts.

**Tech Stack:** Vite 8 (Rolldown), TypeScript 6.0, Vitest 5 + jsdom, Playwright, ESLint 10 flat config + typescript-eslint, Prettier, GitHub Actions + Pages, `@fontsource-variable/inter` and `@fontsource-variable/literata`.

**Spec:** `docs/superpowers/specs/2026-11-27-project-structure-design.md`. Read it before any task; its "Constraints" section is the data contract.

## Global Constraints

- No user-visible change. Every user-facing string, element id, class name and the visual design stay exactly as in the original `index.html` (commit `72132ed`). Curly quotes and apostrophes (’ “ ”) are part of the strings.
- Saved data formats are frozen. Keys are `mist.v1.text.<id>`, `mist.v1.body.<id>`, `mist.v1.prog.<id>` and `mist.v1.probe`, plus settings keys `mist.set.lift` (0.2–1.5, default 0.6), `mist.set.zone` (`narrow|medium|wide`, default `medium`) and `mist.set.band` (`on|off`, default `on`). Level encoding: `LV = 35`, chars `'0'`–`'y'` partial, `'z'` cleared. `TOKENIZER = 1`.
- `normalize()` must give byte-identical output to the original for every input.
- Backup file: `{app: 'mist-reader', version: 1, exportedAt, texts: [{id, meta, body, progress}]}`, named `mist-reader-backup-YYYY-MM-DD.json`.
- `Store.readProgress` stays synchronous and reads straight from localStorage.
- Vite `base: '/mist-reader/'`. `build.target: 'es2022'`.
- Fonts: CSS families `"Inter Variable"` (UI) and `"Literata Variable"` (reading, the `opsz.css` file, which has the optical-size axis), followed by the original fallbacks.
- Budgets: built `dist/index.html` gzipped ≤ 15132 bytes; on load, the page requests nothing but same-origin `index.html` and `.woff2` files.
- TypeScript `~6.0.3` (typescript-eslint 8.x supports `>=4.8.4 <6.1.0`; TS 7 is out of range). Node: `.nvmrc` `24`, `engines.node` `>=22.12`.
- GitHub Actions majors (current Vite and Playwright docs): `actions/checkout@v7`, `actions/setup-node@v7`, `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5`, `actions/upload-artifact@v5`.
- Behaviour is preserved, quirks included. A clear bug found along the way gets its own commit with a test and goes on a list for the PR description. Nothing that touches the data formats changes.
- In this sandbox, Playwright uses the preinstalled browser: run e2e with `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`. CI leaves it unset.

## Review Focus

These are the five inputs or conditions the spec implies but the listed behaviour tests don't obviously cover, most likely to bite first. Each one has a test in the task named.

1. **Closing the tab within a second of clearing words**, before the save timer fires. Expect the progress to be kept, because of the synchronous flush on `pagehide`. Test in Task 2.
2. **Corrupt or partial browser data.** Examples: invalid JSON under a `mist.v1.text.*` key, or a text whose body key is missing. Expect the other texts to still list, and opening the broken one to show "This text couldn’t be opened. Its saved copy may have been cleared by the browser." Tests in Task 5 (store) and Task 6 (e2e).
3. **Malformed backup files.** Examples: not JSON, the wrong `app`, an item with `tokenizer: 2`, an item with no body. Expect the exact messages "That file isn’t a Mist Reader backup." and "Restored: added 1 text, skipped 2 it couldn’t read." Test in Task 3.
4. **Storage full on the first save of a pasted text.** Expect reading to continue, with the reader note "This text isn’t saved. The browser’s storage for this page is full. Back up, then delete a text you’ve finished to make room. You can keep reading, but it won’t be here next time." Test in Task 3.
5. **Storage cleared from another tab** (a `storage` event with `key === null`). Expect the library to re-read everything and the open reader to keep working. Test in Task 5.

---

## File Map

```
index.html                      markup only (Task 6)
package.json, package-lock.json, .nvmrc, .editorconfig, .gitignore, .prettierignore
eslint.config.js, tsconfig.json, vite.config.ts, playwright.config.ts
build/inline-assets.ts          Vite plugin: inline CSS/JS, preload fonts (Task 8)
scripts/check-dist.mjs          size and output budget check (Task 8)
src/main.ts                     composition root (Tasks 6–7)
src/fonts.ts                    font CSS imports (Task 6)
src/styles/base.css, library.css, reader.css   (Task 6)
src/core/constants.ts, types.ts, text.ts, levels.ts, progress.ts,
         pace.ts, format.ts, summary.ts, zone.ts                 (Task 4)
src/storage/errors.ts, local-store.ts, memory-store.ts, settings.ts   (Task 5)
src/ui/dom.ts, notes.ts, app-state.ts, body-cache.ts,
       library.ts, backup.ts                                      (Task 6)
src/ui/reader.ts, mist.ts, saving.ts, adjust.ts, start-over.ts, focus.ts   (Task 7)
tests/unit/**/*.test.ts         Vitest
tests/e2e/*.spec.ts, tests/e2e/helpers.ts                         Playwright
tests/e2e/legacy/index.html     frozen original page (Tasks 1–9, deleted in Task 10)
tests/fixtures/legacy-storage.json, legacy-backup.json, README.md
.github/workflows/ci.yml        (Task 9)
```

---

### Task 1: Toolchain and a test harness for the original page

**Files:**

- Create: `package.json`, `.nvmrc`, `.editorconfig`, `.gitignore`, `.prettierignore`, `eslint.config.js`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `tests/e2e/helpers.ts`, `tests/e2e/smoke.spec.ts`
- Create: `tests/e2e/legacy/index.html` (byte-for-byte copy of the current `index.html`)
- Leave: the root `index.html` unchanged in this task

**Interfaces:**

- Produces:
  - npm scripts: `dev`, `build`, `preview`, `typecheck` (`tsc --noEmit`), `lint` (`eslint .`), `format` (`prettier --write .`), `format:check`, `test` (`vitest run --passWithNoTests`; the flag goes in Task 4), `test:e2e` (`playwright test`), `test:e2e:legacy` (`E2E_TARGET=legacy playwright test`), and `check`: format:check → lint → typecheck → test → build → test:e2e.
  - Playwright `E2E_TARGET` env: `legacy` serves `tests/e2e/legacy` with `vite preview --outDir tests/e2e/legacy --port 4174 --strictPort`. `app` (the default) serves `dist` with `vite preview --port 4173 --strictPort`. `baseURL` is `http://localhost:<port>/mist-reader/`.
  - `tests/e2e/helpers.ts` exports:
    - `test`: Playwright `test` extended with an auto fixture that records every request URL in `thirdPartyRequests: string[]` and aborts any request not on `localhost`.
    - `expect`.
    - `pasteText(page, text: string): Promise<void>`: fills `#paste-box` and fires `input`.
    - `startReading(page, text: string): Promise<void>`.
    - `restOn(page, word: Locator, ms: number): Promise<void>`: moves to 5 px left of the word's centre, then to the centre (this arms the mist), then waits `ms`.
    - `leaveText(page): Promise<void>`: moves the mouse to `(1, 1)`.
    - `fastLift(page): Promise<void>`: sets `localStorage['mist.set.lift'] = '0.2'` and reloads.
    - `readStorage(page): Promise<Record<string, string>>`: all `mist.*` keys.
    - `seedTexts(page, items: Array<{id: string; body: string; title?: string; levels?: string; gen?: number}>): Promise<void>`. It writes `mist.v1.text|body|prog.<id>` in exactly the original format, then reloads. `body` is already normalised: paragraphs are joined by `\n`, and `wordCount`/`paraCount` are computed from it.

- [ ] **Step 1: Copy the original page and add config files**

`cp index.html tests/e2e/legacy/index.html`.

- `package.json`: `"type": "module"`, `"private": true`, `"license": "MIT"`, `engines` as in Global Constraints.
- devDependencies: `vite@^8.4`, `typescript@~6.0.3`, `vitest@^5.1`, `jsdom`, `@playwright/test`, `eslint@^10`, `@eslint/js`, `typescript-eslint`, `globals`, `prettier`.
- dependencies: `@fontsource-variable/inter`, `@fontsource-variable/literata`.

Config details:

- `vite.config.ts` uses `defineConfig` from `vitest/config`, with `base`, `build.target` and `test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts'] }`.
- `eslint.config.js`:
  - uses `defineConfig` from `eslint/config` with `js.configs.recommended` and `tseslint.configs.recommended`
  - browser globals for `src/`, node globals for configs, scripts and tests
  - ignores `dist`, `tests/e2e/legacy`, `playwright-report`, `test-results`
- `tsconfig.json`:
  - `strict`, `noEmit`, `target`/`lib` ES2022 + DOM + DOM.Iterable
  - `module: ESNext`, `moduleResolution: bundler`, `types: ["vite/client"]`
  - includes `src`, `tests`, `build` and the root `*.ts` configs
- `.prettierignore`: `dist`, `tests/e2e/legacy`, `package-lock.json`, `playwright-report`, `test-results`.
- `.gitignore`: `node_modules/`, `dist/`, `playwright-report/`, `test-results/`.
- `.editorconfig`: UTF-8, LF, 2-space indent, final newline.
- `playwright.config.ts`:
  - Chromium only
  - `use.launchOptions.executablePath = process.env.PW_CHROMIUM_PATH || undefined`
  - `reuseExistingServer: !process.env.CI`, `forbidOnly: !!process.env.CI`, `retries: process.env.CI ? 1 : 0`
  - reporter `html` with `open: 'never'`

- [ ] **Step 2: Write the smoke test**

`tests/e2e/smoke.spec.ts`:

```ts
test("library opens with an empty paste box", async ({ page }) => {
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Mist Reader" }),
  ).toBeVisible();
  await expect(page.locator("#paste-size")).toHaveText("Nothing pasted yet");
  await expect(
    page.getByRole("button", { name: "Start reading" }),
  ).toBeDisabled();
});
```

- [ ] **Step 3: Install and run everything**

Run: `npm install && npx prettier --write . && npm run lint && npm run typecheck && npm test && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e:legacy`
Expected: all exit 0. Playwright reports `1 passed`.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Add toolchain and a Playwright harness for the original page"
```

---

### Task 2: Lock reading behaviour with browser tests

Every test in this task runs against the legacy page and must pass there. Rules for Tasks 2 and 3:

- Tests call `fastLift` (lift 0.2 s), except in `settings.spec.ts` and the quick-sweep test.
- Test texts use words of 15 or more letters (e.g. `internationalisation`), so one `restOn` clears exactly one word.
- Tag a test `@library` only if it never opens the reader; its texts come from `seedTexts`. Every other test is `@reader`.

**Files:**

- Create: `tests/e2e/paste.spec.ts`, `tests/e2e/mist.spec.ts`, `tests/e2e/progress.spec.ts`, `tests/e2e/settings.spec.ts`
- Modify: `tests/e2e/helpers.ts` only if a helper is missing

**Interfaces:**

- Consumes: the `tests/e2e/helpers.ts` exports from Task 1.
- Produces: the test titles below. Tasks 6 and 7 select subsets with `--grep @library` and `--grep @reader`, so every title carries one of those tags.

- [ ] **Step 1: Write `paste.spec.ts`**
  - `pasting shows word count and reading time` (`@library`): paste `"one two three"`. `#paste-size` has text `3 words · under a minute`, and Start reading is enabled.
  - `single word uses singular` (`@library`): paste `"hello"`, then expect `1 word · under a minute`.
  - `paste anywhere fills the box` (`@library`): dispatch a paste with `text/plain` `"a b"` on `body` while nothing is focused. `#paste-box` has value `a b`.
  - `Ctrl+Enter starts reading` (`@reader`): paste, then press `Control+Enter` in the box. `#reader` is visible and `#paras .w` has count 3.
  - `sample passage opens the fog text` (`@reader`): click "Try a sample passage". `#title-input` has value `How fog forms`.

- [ ] **Step 2: Write `mist.spec.ts` (`@reader`)**
  - `resting on a word clears it`: start a 4-word text and `restOn` the first `.w` for 800 ms. That word has class `/\bd\b/`, and `#r-status` starts with `1 of 4 words`.
  - `a quick sweep clears nothing`: use the default lift and a 40-word text. Sweep with `page.mouse.move` across the first line in 5 steps, then `leaveText` and wait 500 ms. `.w.d` has count 0.
  - `nothing clears before the pointer moves`: put the mouse over the text area before opening, open the text, and wait 800 ms without moving. `.w.d` has count 0.
  - `finished status`: clear all of a 2-word text. `#r-status` reads `Finished · all 2 words`.

- [ ] **Step 3: Write `progress.spec.ts` (`@reader`)**
  - `progress survives a reload`: in a 10-word text, clear words 1 and 2, go back, then reload. The library `.t-meta` contains `20% read`. Re-open it: `.w.d` count is 2 and `#marker` is visible with text `You stopped here`.
  - `closing right after clearing keeps progress` (Review Focus 1): clear one word, then within 200 ms call `page.reload()`. `mist.v1.prog.*` `levels` starts with `z`.
  - `saved progress has the documented shape`: the parsed `mist.v1.prog.<id>` has exactly the keys `gen, levels, cleared, lastWord, activeMs, wordCount, updatedAt`. `levels` matches `/^[0-9a-z]*$/` and its length equals `wordCount`.

- [ ] **Step 4: Write `settings.spec.ts` (`@reader`)**
  - `defaults`: `#lift-v` is `0.6 s`, `#zone-medium` has `aria-pressed="true"` and `#band-on` has `aria-pressed="true"`.
  - `settings persist`: set the lift slider to `0.9`, then click Wide and Hide. After a reload, `#lift-v` is `0.9 s`, `#zone-wide` and `#band-off` are pressed, and storage has `mist.set.lift = '0.9'`, `mist.set.zone = 'wide'` and `mist.set.band = 'off'`.
  - `invalid stored settings fall back`: seed `mist.set.lift = '7'` and `mist.set.zone = 'huge'`, then reload. Expect `0.6 s` and Medium.

- [ ] **Step 5: Run against the original page**

Run: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e:legacy`
Expected: all pass. A test that fails here is wrong about today's behaviour, so fix the test, not the page.

- [ ] **Step 6: Run each new spec 3 times to catch flakiness**

Run: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium E2E_TARGET=legacy npx playwright test --repeat-each=3`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add tests/e2e && git commit -m "Lock reading behaviour with browser tests"
```

---

### Task 3: Lock library and data behaviour, and capture compatibility fixtures

**Files:**

- Create: `tests/e2e/undo.spec.ts`, `tests/e2e/backup.spec.ts`, `tests/e2e/tabs.spec.ts`, `tests/e2e/storage-failures.spec.ts`, `tests/e2e/capture-fixtures.spec.ts`, `tests/e2e/compat.spec.ts`
- Create (generated, committed): `tests/fixtures/legacy-storage.json`, `tests/fixtures/legacy-backup.json`, `tests/fixtures/README.md`

**Interfaces:**

- Consumes: the Task 1 helpers.
- Produces:
  - `tests/fixtures/legacy-storage.json`: `Record<string, string>` of every `mist.*` key.
  - `tests/fixtures/legacy-backup.json`: the backup file exactly as the original page downloaded it.

- [ ] **Step 1: Write `undo.spec.ts`**
  - `start over and undo` (`@reader`):
    - Clear 2 words, open Adjust, click Start over, then confirm.
    - `.w.d` count is 0 and `#r-undo-msg` reads `The mist is back over the whole text.`
    - Click Undo. `.w.d` count is 2.
    - The stored `gen` is 3 (1, then 2 at start over, then 3 at undo).
  - `delete and undo` (`@library`):
    - Seed 2 texts, click Delete on one, then confirm.
    - The list has 1 item and `#undo-msg` reads `Deleted “<title>”.`
    - Click Undo. The list has 2 items again.
  - `delete can be cancelled` (`@library`): click Delete, then Cancel. The list still has 2 items.

- [ ] **Step 2: Write `backup.spec.ts`**

All tests are `@library` and use seeded texts, except `restore never lowers progress`, which is `@reader`. Go back to the library before backing up, so the reader's progress is saved first.

- `backup downloads the documented file`:
  - `download.suggestedFilename()` matches `/^mist-reader-backup-\d{4}-\d{2}-\d{2}\.json$/`.
  - The JSON has `app === 'mist-reader'`, `version === 1`, a string `exportedAt` and `texts.length === 2`.
  - Each item has `id`, `meta`, `body` and `progress`.
  - `#keep-msg` reads `Backed up 2 texts. Keep the file somewhere you’ll find it.`
- `restore never lowers progress`:
  - Back up after clearing 1 word, then clear 2 more.
  - Restore the file. `#keep-msg` reads `Restored: brought 1 up to date.` and `.w.d` in that text is still 3.
- `restore adds missing texts`:
  - Back up, delete the text, then restore.
  - `#keep-msg` reads `Restored: added 1 text.`
- `malformed backups` (Review Focus 3):
  - A file containing `not json` gives `That file isn’t a Mist Reader backup.`
  - `{"app":"other","texts":[]}` gives the same message.
  - A file with 3 items: one valid, one with `meta.tokenizer: 2`, and one with no `body`. It gives `Restored: added 1 text, skipped 2 it couldn’t read.`

- [ ] **Step 3: Write `tabs.spec.ts` (`@reader`)**

Use two pages in one browser context.

- `progress in one tab shows in the other`: open the same text in A and B. Clear a word in A, then `leaveText` (that flushes). B's matching `.w` gets class `d` within 3 s.
- `start over in one tab wins`: clear 2 words in A, then `leaveText`. Start over in B. Within 3 s, A shows `.w.d` count 0. After A goes back and re-opens the text, the count is still 0.

- [ ] **Step 4: Write `storage-failures.spec.ts`**
  - `blocked storage warns but reading works` (`@reader`):
    - An init script replaces `Storage.prototype.setItem` with one that throws `new DOMException('blocked', 'SecurityError')`.
    - `#note` reads `This browser isn’t letting the page save anything, so texts and progress will be lost when you close it. A private window or blocked site data can cause this.`
    - Start a text and clear a word. It works.
  - `full storage on first save` (Review Focus 4, `@reader`):
    - `setItem` throws `new DOMException('full', 'QuotaExceededError')` only for keys starting `mist.v1.body.`.
    - Start a text. `#r-note` shows the exact Review Focus 4 message, and clearing a word still works.

- [ ] **Step 5: Write and run the one-off fixture capture**

`capture-fixtures.spec.ts` runs only when `process.env.CAPTURE_FIXTURES === '1'`, using `test.skip` otherwise. Against the legacy page, it:

1. starts the sample passage, clears its first 3 words and renames it `Fog notes`
2. starts `"Line one\r\nline two\n\nSecond   paragraph\there"`, clears 1 word, then starts over (so `gen` is 2) and clears 1 word again
3. sets lift to 0.9, zone to Wide and band to Hide
4. writes `readStorage(page)` to `tests/fixtures/legacy-storage.json`
5. downloads a backup to `tests/fixtures/legacy-backup.json`

Run: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium CAPTURE_FIXTURES=1 E2E_TARGET=legacy npx playwright test capture-fixtures`
Expected: `1 passed`, and both files exist. Write `tests/fixtures/README.md`: "Captured from the original single-file app (commit 72132ed) by `capture-fixtures.spec.ts`. Do not edit by hand."

- [ ] **Step 6: Write `compat.spec.ts` (`@library` and `@reader`)**

Seed storage with `page.goto` → `page.evaluate` (set every fixture key) → `page.reload`. Derive the expected values from the fixture, not from literals.

- `legacy texts list with titles and counts` (`@library`): each fixture `text.*` meta title is listed, and its `.t-meta` contains `<wordCount formatted> words`.
- `legacy progress and settings load` (`@reader`):
  - Opening each text shows a `.w.d` count equal to the number of `z` in its fixture `levels`.
  - `#lift-v` reads `0.9 s`, and Wide and Hide are pressed.
- `legacy backup restores into an empty app` (`@library`): restoring `legacy-backup.json` gives `Restored: added 2 texts.`

- [ ] **Step 7: Run the whole suite against the original page**

Run: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e:legacy`
Expected: all pass, and capture is skipped.

- [ ] **Step 8: Commit**

```bash
git add tests && git commit -m "Lock library and data behaviour; capture legacy fixtures"
```

---

### Task 4: Pure logic in `src/core/`

TDD per module: write the test file, run it and watch it fail, implement by porting the matching original function, then run it and watch it pass. Each test's expected values come from the original code's behaviour.

**Files:**

- Create: `src/core/{constants,types,text,levels,progress,pace,format,summary,zone}.ts`
- Test: `tests/unit/core/{text,levels,progress,pace,format,summary,zone}.test.ts`
- Modify: `package.json` (remove `--passWithNoTests`)

**Interfaces:**

- Produces:
  - `constants.ts`:
    - `LV = 35`, `TOKENIZER = 1`, `DEFAULT_WPM = 180`
    - `ZONES = {narrow: 50, medium: 80, wide: 120} as const`
    - `SAVE_EVERY_MS = 1000`, `SAVE_RETRY_MS = 10000`
    - `ACTIVE_WINDOW_MS = 4000`, `MAX_FRAME_S = 0.05`, `MAX_ACTIVE_STEP_S = 0.25`
    - `ARM_DISTANCE_PX = 4`
    - `PACE_MIN_MS = 120000`, `PACE_MIN_WORDS = 150`, `PACE_MIN_WPM = 60`, `PACE_MAX_WPM = 600`
    - `STORAGE_PREFIX = 'mist.v1.'`, `SETTINGS_PREFIX = 'mist.set.'`
    - `SAMPLE_TEXT`, copied verbatim
  - `types.ts`:
    - `TextMeta {title: string; wordCount: number; paraCount: number; tokenizer: number; createdAt: number}`
    - `Progress {gen: number; levels: string; cleared: number; lastWord: number; activeMs: number; wordCount?: number; updatedAt?: number}`
    - `BackupItem {id: string; meta: TextMeta; body: string; progress: Progress | null}`
    - `BackupFile {app: 'mist-reader'; version: 1; exportedAt: string; texts: BackupItem[]}`
    - `ZoneKey = keyof typeof ZONES`
    - `Rect {x: number; y: number; w: number; h: number}`
    - `Pace {wpm: number; own: boolean}`
  - `text.ts`: `normalize(raw: unknown): string[]`, `countWords(paras: readonly string[]): number`, `makeTitle(paras: readonly string[]): string`, `newId(): string`
  - `levels.ts`: `encodeLevels(cs: readonly number[]): string`, `decodeLevels(s: string | undefined, n: number): number[]`, `mergeLevels(a: string, b: string): string`, `countDone(levels: string): number`
  - `progress.ts`:
    - `blankProgress(wordCount: number, now: number): Progress`
    - `mergeProgress(local: Progress | null, incoming: Progress | null): Progress | null`
    - `progressToSave(current: {gen: number; levels: string; lastWord: number; activeMs: number; wordCount: number}, stored: Progress | null, now: number): Progress | null`
    - `remoteUpdate(local: {gen: number; cs: readonly number[]}, incoming: Progress): RemoteUpdate | null`
    - `RemoteUpdate = {kind: 'reset'; gen: number; cs: number[]; lastWord: number} | {kind: 'raise'; cs: number[]}`
  - `pace.ts`: `readingPace(samples: Iterable<{cleared?: number; activeMs?: number}>): Pace`, `minutesText(words: number, wpm: number): string`
  - `format.ts`: `formatNumber(n: number): string`, `whenText(ts: number | undefined, now?: Date): string`, `backupFileName(d: Date): string`
  - `summary.ts`:
    - `sortTextIds(texts: ReadonlyMap<string, TextMeta>, progress: ReadonlyMap<string, Progress>): string[]`
    - `textSummary(meta: TextMeta, p: Progress | undefined, wpm: number, now?: Date): {line: string; percent: number}`
    - `readerStatus(done: number, total: number, wpm: number): string`
  - `zone.ts`: `wordsInZone(rects: readonly Rect[], pt: {x: number; y: number}, half: number, lineHeight: number): number[]`, `lensRect(rects: readonly Rect[]): Rect | null`, `mistStyle(c: number): {className: 'w' | 'w d'; color: string; textShadow: string}`

- [ ] **Step 1: Write `text.test.ts`**

```ts
expect(normalize("a\r\nb")).toEqual(["a", "b"]); // single newlines split when no blank line exists
expect(normalize("a\nb\n\nc")).toEqual(["a b", "c"]); // blank lines win; single newlines join
expect(normalize("x y")).toEqual(["x y"]);
expect(normalize("  \n\t\n ")).toEqual([]);
expect(normalize(null)).toEqual([]);
expect(normalize("p1\n \t\n\n\np2")).toEqual(["p1", "p2"]);
expect(countWords(["a b", "c"])).toBe(3);
expect(makeTitle([])).toBe("Untitled");
const t = "x".repeat(10) + " " + "y".repeat(60);
expect(makeTitle([t])).toBe(t.slice(0, 60) + "…"); // last space is at index 10 (not > 20), so cut at 60
expect(makeTitle(["word ".repeat(20).trim()])).toBe(
  "word ".repeat(12).trim() + "…",
); // cut at the last space at or before 60
expect(newId()).toMatch(/^[0-9a-z]{9,}$/);
```

Implementation note: write the NBSP in the regex as ` `.

- [ ] **Step 2: Write `levels.test.ts`**

```ts
expect(encodeLevels([0, 0.5, 0.999, 1, 2])).toBe("0hyzz");
expect(decodeLevels("0hz", 5)).toEqual([0, 17 / 35, 1, 0, 0]);
expect(decodeLevels(undefined, 2)).toEqual([0, 0]);
expect(mergeLevels("0z5", "a1")).toBe("az5");
expect(countDone("zz0z")).toBe(3);
expect(encodeLevels(decodeLevels("z0", 2))).toBe("z0");
```

Don't assert a round trip for every partial level. Floating point can drop one step, and the original does the same; `mergeLevels` on save makes it harmless.

- [ ] **Step 3: Write `progress.test.ts`**
  - `blankProgress(3, 5)` deep-equals `{gen: 1, levels: '000', cleared: 0, lastWord: -1, activeMs: 0, wordCount: 3, updatedAt: 5}`. It replaces the four inline defaults in the original; the difference in `levels`/`wordCount` is harmless because decoding pads.
  - `mergeProgress`:
    - `null` on either side returns the other.
    - A higher `gen` wins whole.
    - In the same `gen`, levels merge per character; `cleared` is recounted; `lastWord` comes from the newer `updatedAt`; `activeMs` and `updatedAt` take the max.
    - A missing `gen` counts as 1.
  - `progressToSave`:
    - Returns `null` when `stored.gen > current.gen`.
    - Merges levels with `stored.levels` when the gens are equal.
    - `activeMs` is the rounded max of current and stored when the gens are equal, otherwise just the current one.
    - `cleared` equals `countDone(levels)`. `updatedAt === now`.
  - `remoteUpdate`:
    - A higher incoming gen gives `kind: 'reset'` with decoded levels and `lastWord` (or -1 if that isn't a number).
    - The same gen gives `kind: 'raise'` with the per-word max.
    - A lower gen gives `null`.

- [ ] **Step 4: Write `pace.test.ts` and `format.test.ts`**
  - `readingPace([{cleared: 149, activeMs: 600000}])` is `{wpm: 180, own: false}`.
  - `readingPace([{cleared: 300, activeMs: 120000}])` is `{wpm: 150, own: true}`.
  - Clamped: `{cleared: 10000, activeMs: 120000}` gives 600, and `{cleared: 150, activeMs: 3600000}` gives 60.
  - `minutesText(0, 180)` is `''`, `minutesText(100, 180)` is `'under a minute'`, and `minutesText(450, 180)` is `'about 3 min'`.
  - `whenText` with `now = new Date(2026, 10, 27, 9)`:
    - the same day gives `'today'`; the day before gives `'yesterday'`; 3 days back gives `'3 days ago'`
    - 10 days back gives `toLocaleDateString(undefined, {day: 'numeric', month: 'short'})`
    - `undefined` gives `''`
  - `backupFileName(new Date(2026, 0, 5))` is `'mist-reader-backup-2026-01-05.json'`.

- [ ] **Step 5: Write `summary.test.ts`**

These are exact lines. They use numbers below 1000, so locale digit grouping doesn't matter.

- A not-started 450-word text, wpm 180: `450 words · not started · about 3 min`, percent 0.
- 100 words, 40 cleared, `updatedAt` today: `100 words · 40% read · under a minute left · last read today`, percent 40.
- 1000 words, 1 cleared: the line contains `under 1% read`, percent 0.
- Finished: `10 words · finished · last read today`.
- `sortTextIds`: newest of `progress.updatedAt || meta.createdAt` first.
- `readerStatus(3, 10, 180)` is `3 of 10 words · under a minute left`, and `readerStatus(10, 10, 180)` is `Finished · all 10 words`.

- [ ] **Step 6: Write `zone.test.ts`**

Algorithm (from the original `hitTest`):

1. Pick the line whose centre `y + h/2` is nearest `pt.y`.
2. Return `[]` if that distance is more than `lineHeight/2 + 1`.
3. Otherwise return the indices `j` with `|y_j − bestY| < 2` and `|x_j + w_j/2 − pt.x| ≤ half`.

Tests:

- Two lines of 3 rects each, at `x = 0, 50, 100` with `w = 40` and `h = 30`, one line at `y = 0` and one at `y = 36`. `wordsInZone(r, {x: 60, y: 15}, 50, 36)` is `[0, 1]`, and `{x: 60, y: 51}` gives `[3, 4]`.
- `{x: 60, y: 200}` gives `[]`, and an empty `rects` gives `[]`.
- `lensRect([])` is `null`. For the rects `{x: 10, …}` and `{x: 60, w: 40, …}` on one line, it returns `{x: 10, y, w: 90, h}`. The caller adds the original padding (−6, −3, +12, +6).
- `mistStyle(1)` is `{className: 'w d', color: '', textShadow: ''}`, and `mistStyle(0)` is `{className: 'w', color: '', textShadow: ''}`.
- `mistStyle(0.5)`:
  - `color` is `'color-mix(in srgb, var(--ink) 50%, transparent)'`
  - `textShadow` is `'0 0 2.50px color-mix(in srgb, var(--mist) 50%, transparent)'`
  - `className` is `'w'`
- Note on that last point: the original left the class untouched for partial levels. After a start-over arrived from another tab, that could leave a stale `d` on a partly-cleared word. Setting `'w'` fixes it; list it as a fixed bug.

- [ ] **Step 7: Run and watch them fail, then implement each module, then run and watch them pass**

Run: `npx vitest run tests/unit/core`
Expected first: FAIL, modules not found. After implementing: all pass.

- [ ] **Step 8: Remove `--passWithNoTests`, then run `npm run lint && npm run typecheck && npm test`**

Expected: exit 0.

- [ ] **Step 9: Commit**

```bash
git add src/core tests/unit package.json && git commit -m "Extract pure logic into src/core with unit tests"
```

---

### Task 5: Storage with one contract suite and no wasted re-reads

**Files:**

- Create: `src/storage/{errors,local-store,memory-store,settings}.ts`
- Test: `tests/unit/storage/store-contract.test.ts`, `tests/unit/storage/local-store.test.ts`, `tests/unit/storage/settings.test.ts`

**Interfaces:**

- Consumes: `types.ts` and `constants.ts` (Task 4).
- Produces:
  - `errors.ts`:
    - `StoreError {code: 'quota_exceeded' | 'missing' | 'unavailable'}`
    - `toStoreError(e: unknown): StoreError`. It maps the original's quota checks: `name` `QuotaExceededError`/`NS_ERROR_DOM_QUOTA_REACHED`, `code` 22/1014, or `code === 'quota_exceeded'`.
  - `Store` interface, in `local-store.ts` or its own `store.ts` (implementer's choice; exported from `src/storage/index.ts`):
    ```ts
    interface Store {
      readonly persistent: boolean;
      subscribeLibrary(cb: LibraryListener): () => void;
      readBody(id: string): Promise<string>; // rejects StoreError{code:'missing'}
      readProgress(id: string): Progress | null; // sync, reads storage directly
      createText(
        id: string,
        meta: TextMeta,
        body: string,
        prog: Progress,
      ): Promise<void>;
      updateMeta(id: string, patch: Partial<TextMeta>): Promise<void>;
      writeProgress(id: string, data: Progress): Promise<void>;
      deleteText(id: string): Promise<void>;
    }
    type LibraryListener = (
      texts: ReadonlyMap<string, TextMeta>,
      progress: ReadonlyMap<string, Progress>,
      changedId: string | null,
    ) => void;
    ```
  - Notifications are batched in one microtask. `changedId` is the id if exactly one id changed in that batch, and `null` otherwise. `subscribeLibrary` emits once with everything (`changedId: null`).
  - `createLocalStore(storage?: Storage, win?: Window): Store`, `createMemoryStore(): Store`, `storageWorks(storage?: Storage): boolean`.
  - `settings.ts`: `loadSettings(storage?: Storage): {lift: number; zone: ZoneKey; band: boolean}` (validated, with defaults), `saveSetting(key: 'lift' | 'zone' | 'band', value: string): void` (swallows errors).

- [ ] **Step 1: Write `store-contract.test.ts`**

A `describe.each([['local', () => createLocalStore(localStorage, window)], ['memory', createMemoryStore]])` suite:

- The first `subscribeLibrary` callback gets empty maps and `null`.
- After `createText('a', …)`, the callback gets `texts.get('a')`, `progress.get('a')` and `changedId === 'a'`.
- `readBody('a')` resolves to the body. `readBody('zz')` rejects `{code: 'missing'}`.
- `updateMeta('a', {title: 'T'})` keeps the other meta fields.
- `writeProgress` then `readProgress` round-trips.
- `deleteText('a')` removes it from both maps and from `readBody`.
- Two writes for different ids in one tick produce one callback with `changedId === null`.

- [ ] **Step 2: Write `local-store.test.ts`**
  - Writes the exact keys `mist.v1.text.a`, `mist.v1.body.a` and `mist.v1.prog.a`, as JSON.
  - A failed `createText`: when `setItem` throws a quota `DOMException` on the meta key, it rejects `{code: 'quota_exceeded'}` and no `mist.v1.*.a` key is left.
  - Corrupt entry (Review Focus 2): with `mist.v1.text.bad = '{oops'` and a valid `a`, the library lists only `a` and doesn't throw.
  - Own writes don't re-read storage: spy on `Storage.prototype.getItem`. After `writeProgress('a', …)`, `getItem` was called only for keys `mist.v1.prog.a` and `mist.v1.text.a` at most, never for every key.
  - Another tab: dispatch `new StorageEvent('storage', {key: 'mist.v1.prog.a', newValue: …})` and the listener gets `changedId === 'a'`. Dispatching it with `key: null` (Review Focus 5) after `localStorage.clear()` gives empty maps and `changedId === null`.
  - Keys outside the prefix are ignored.

- [ ] **Step 3: Write `settings.test.ts`**
  - With empty storage, `{lift: 0.6, zone: 'medium', band: true}`.
  - `lift = '0.1'` gives 0.6, `zone = 'huge'` gives `'medium'`, and `band = 'off'` gives false.
  - `saveSetting('lift', '0.9')` writes `mist.set.lift`.
  - When storage throws, it uses the defaults and nothing throws.

- [ ] **Step 4: Run, watch the tests fail, implement, then run and watch them pass**

Implementation notes:

- `LocalStore` keeps `texts`/`progress` maps in memory. It loads them all once on the first subscribe and updates them in place after each successful write.
- The `storage` listener re-reads only the named key's `text.`/`prog.` entry; `body.` keys change nothing. A `null` key re-reads everything.
- Pass the maps themselves as `ReadonlyMap`, not copies.

Run: `npx vitest run tests/unit/storage`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/storage tests/unit/storage && git commit -m "Add typed stores with a shared contract and incremental updates"
```

---

### Task 6: New page shell, styles, fonts and the library screen

After this task the root `index.html` is the new app. Library features work in the build; the reader comes in Task 7.

**Files:**

- Modify: `index.html`. Keep the original `<body>` markup verbatim with these changes:
  - drop the `<script>` block and the three Google Fonts `<link>`s
  - add `<script type="module" src="/src/main.ts"></script>`
  - move the inline `style="margin:0"` on `#empty` into CSS
- Create: `src/main.ts`, `src/fonts.ts`, `src/styles/{base,library,reader}.css`
- Create: `src/ui/{dom,notes,app-state,body-cache,library,backup}.ts`
- Test: `tests/unit/ui/library.test.ts`

**Interfaces:**

- Consumes: Tasks 4 and 5.
- Produces:
  - `dom.ts`: `byId<T extends HTMLElement = HTMLElement>(id: string): T`. It throws `Error('Missing #' + id)` if the element is absent.
  - `notes.ts`:
    - `showNote(el: HTMLElement, msg: string): void`
    - `errorText(e: unknown): string`. A quota error gives `The browser’s storage for this page is full. Back up, then delete a text you’ve finished to make room.`; anything else gives `The browser didn’t allow it.`
    - `class UndoBar { constructor(root: HTMLElement, msg: HTMLElement, undo: HTMLButtonElement, close: HTMLButtonElement); show(message: string, onUndo: () => void): void; hide(): void }`
  - `app-state.ts`:
    ```ts
    interface Word {
      el: HTMLSpanElement;
      c: number;
      p: number;
    }
    interface Para {
      el: HTMLParagraphElement;
      start: number;
      end: number;
      geo: Rect[] | null;
      geoV: number;
    }
    interface ReaderSession {
      // the original `R`, same field names; lh/lhV renamed
      id: string;
      meta: TextMeta;
      words: Word[];
      paras: Para[];
      gen: number;
      lastWord: number;
      activeMs: number;
      cleared: number;
      dirty: boolean;
      saveTimer: ReturnType<typeof setTimeout> | 0;
      inside: boolean;
      armed: boolean;
      anchor: { x: number; y: number } | null;
      cx: number;
      cy: number;
      last: number;
      lastMove: number;
      raf: number;
      zone: number[];
      lastWritten: string;
      markerIdx: number;
      lineHeight: number;
      lineHeightV: number;
    }
    interface AppState {
      store: Store;
      texts: ReadonlyMap<string, TextMeta>;
      progress: ReadonlyMap<string, Progress>;
      libLoaded: boolean;
      bodies: BodyCache;
      unsaved: Map<string, { meta: TextMeta; body: string }>;
      reader: ReaderSession | null;
      layoutVersion: number;
      settings: { lift: number; zone: ZoneKey; band: boolean };
    }
    function currentPace(state: AppState): Pace; // samples = stored progress except the open text, plus the open reader's live counts
    ```
  - `body-cache.ts`: `class BodyCache { constructor(store: Store); get(id: string): Promise<string>; set(id: string, body: string): void }`. It replaces the original's three "cache else store" copies.
  - `library.ts`:
    - `createLibrary(state: AppState, open: (id: string, meta: TextMeta, body: string, prog: Progress) => void): Library`
    - `interface Library { onStoreChange(): void; show(): void; hide(): void; isVisible(): boolean; updatePasteSize(): void; hideUndo(): void; showNote(msg: string): void; startFromRaw(raw: string): void }`
    - `startFromRaw` reproduces the original `startFromRaw`, including the `unsaved` handling.
  - `backup.ts`: `wireBackup(state: AppState, keepMsg: HTMLElement): void`.
  - `main.ts`: `init()` mirrors the original `init`. It picks a store with `storageWorks`, shows the blocked-storage and touch notes, subscribes, and calls `library.onStoreChange()`. In this task `open` is a stub that throws; Task 7 replaces it.

- [ ] **Step 1: Write `tests/unit/ui/library.test.ts` (jsdom)**

Load the `<body>` of `index.html` into `document.body` and use `createMemoryStore`.

- `renders items newest first with summary lines`: two seeded texts give two `.item`s, and the `.t-meta` text equals `textSummary(...).line`.
- `does not render while hidden`:
  - Call `hide()`, trigger a store change, and await two microtasks. A `MutationObserver` on `#text-list` records 0 mutations.
  - Call `show()`. It renders once.
- `delete asks first`: click Delete. The item shows `Delete this text?` with Delete and Cancel.

- [ ] **Step 2: Run and watch the test fail, then implement the files above**

- CSS is copied verbatim from the original `<style>` and split by its comment sections: base (tokens, buttons, notes), library and reader. The only changes are the two font variables, `--font-read:"Literata Variable", Georgia, "Times New Roman", serif` and `--font-ui:"Inter Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`, plus `#empty{margin:0}`.
- `fonts.ts` imports `@fontsource-variable/inter/wght.css` and `@fontsource-variable/literata/opsz.css`.
- `main.ts` imports `./fonts` and the three CSS files.
- `library.onStoreChange()` renders only if the library is visible; otherwise it marks itself stale. `show()` renders if stale.

Run: `npx vitest run tests/unit/ui`
Expected: all pass.

- [ ] **Step 3: Build and run the library e2e tests against the new app**

Run: `npm run build && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test --grep @library`
Expected: all `@library` tests pass.

Add the Review Focus 2 e2e test in `tests/e2e/storage-failures.spec.ts`, `missing body shows a note` (`@library`, runs on both targets):

- Seed a valid text, then remove its `mist.v1.body.<id>` key and reload.
- Click the text. `#note` reads `This text couldn’t be opened. Its saved copy may have been cleared by the browser.`
- Run it on the legacy target too: `npm run test:e2e:legacy -- --grep "missing body"`.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "Move markup, styles, fonts and the library screen into src"
```

---

### Task 7: The reader

**Files:**

- Create: `src/ui/{reader,mist,saving,adjust,start-over,focus}.ts`
- Modify: `src/main.ts` (wire everything, replace the `open` stub)
- Test: `tests/unit/ui/saving.test.ts`

**Interfaces:**

- Consumes: Tasks 4–6.
- Produces:
  - `reader.ts` (uses `Word`, `Para` and `ReaderSession` from Task 6's `app-state.ts`):
    - `openReader(state: AppState, ui: ReaderUi, id: string, meta: TextMeta, body: string, prog: Progress): void`
    - `closeReader(state: AppState, ui: ReaderUi): void`
    - `backToLibrary(state: AppState, ui: ReaderUi, library: Library): void`
    - `paint(w: Word): void`, which applies `mistStyle`
    - `updateStatus(state)`, `placeMarker(state)`, `checkMarker(state)`, `resumeScroll(state)`
    - `ReaderUi` holds the looked-up elements: `box`, `paras`, `lens`, `marker`, `status`, `bar`, `title`, `note`, `undo: UndoBar`
  - `mist.ts`: `wireMist(state: AppState, ui: ReaderUi): void`. It covers the pointer, scroll, resize, blur and visibility listeners, `hitTest` (via `wordsInZone`), `updateLens` (via `lensRect`), the `frame` loop, and arming with `ARM_DISTANCE_PX`.
  - `saving.ts`:
    - `markDirty(state, r: ReaderSession, ui: ReaderUi): void`
    - `flush(state, r: ReaderSession, ui: ReaderUi): void`. It is synchronous up to the store call and uses `progressToSave`.
    - `onRemote(state, ui, p: Progress): void`, which uses `remoteUpdate`
  - `main.ts` subscription: when `changedId === null || changedId === reader.id` and the progress map has the open id, call `onRemote`.
  - `adjust.ts`, `start-over.ts` and `focus.ts` each export one `wireX(state, ui)` that reproduces the matching original section.

- [ ] **Step 1: Write `tests/unit/ui/saving.test.ts` (jsdom, memory store)**
  - `flush skips when another tab started over`: with stored `gen: 3` and session `gen: 2`, `flush` writes nothing (spy on `store.writeProgress`).
  - `flush retries after a failure`: with fake timers, `writeProgress` rejects quota once. The note reads `Your latest progress isn’t saved. The browser’s storage for this page is full. Back up, then delete a text you’ve finished to make room.` After 10 000 ms it is retried and the note clears.
  - `first save failure is retried with createText`: with `state.unsaved` holding the id, `flush` calls `createText` with the current title, and `unsaved` is emptied on success.

- [ ] **Step 2: Run and watch the tests fail, then implement the modules by porting the original sections**

Keep the original event names, guards and ordering. `R` becomes `state.reader`, and constants come from `constants.ts`. Do not port the `window.__mist` hook; tests import modules instead.

Run: `npx vitest run tests/unit`
Expected: all pass.

- [ ] **Step 3: Run the full e2e suite against the new app**

Run: `npm run build && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e`
Expected: every test passes, including all `@reader` and `compat` tests; capture is skipped.

- [ ] **Step 4: Run it 3 times to catch flakiness, then run `npm run check`**

Run: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test --repeat-each=3 && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run check`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "Move the reader into focused modules"
```

---

### Task 8: Production build — inline CSS/JS, preload fonts, enforce budgets

**Files:**

- Create: `build/inline-assets.ts`, `scripts/check-dist.mjs`, `tests/e2e/budget.spec.ts`
- Modify: `vite.config.ts`, `package.json` (`check:dist` script, inserted into `check` after `build`)

**Interfaces:**

- Produces: `inlineAssets(): Plugin` (Vite plugin).

- [ ] **Step 1: Write `tests/e2e/budget.spec.ts` (app target only; skip when `E2E_TARGET=legacy`)**
  - `no third-party requests`: after loading and opening the sample text, `thirdPartyRequests` is empty, and every same-origin request is `index.html` or ends in `.woff2`.
  - `library is not rebuilt while reading`:
    - Seed 3 texts and open one.
    - Attach a `MutationObserver` to `#text-list`.
    - Rest on words for 3 s, moving across 10 words.
    - The mutation count is 0. The original page gives about 1 per second.

- [ ] **Step 2: Write `scripts/check-dist.mjs`**

It exits non-zero with a message on any failure:

- `dist/` contains `index.html` and `assets/*.woff2`, and nothing else (no `.js` or `.css` files)
- the gzipped size of `index.html` (`zlib.gzipSync`, level 9) is ≤ 15132 bytes; print the actual size
- `index.html` contains no `googleapis` or `gstatic`
- it has exactly two `<link rel="preload" as="font" type="font/woff2" crossorigin`, one with `href` matching `/inter-latin-wght-normal-.*\.woff2/` and one matching `/literata-latin-opsz-normal-.*\.woff2/`

- [ ] **Step 3: Run both and confirm they fail on the current build**

Run: `npm run build && node scripts/check-dist.mjs`
Expected: FAIL, because `.js`/`.css` files are present and there are no preload links.

- [ ] **Step 4: Implement `inlineAssets()` and wire it in `vite.config.ts`**

- The plugin has `enforce: 'post'`, so its `generateBundle` runs after Vite's HTML plugin.
- Use the `transformIndexHtml` hook with `order: 'post'`. Using `ctx.bundle`:
  1. replace each `<script type="module" crossorigin src=".../assets/X.js"></script>` with `<script type="module">` holding the chunk's code
  2. replace each `<link rel="stylesheet" crossorigin href=".../assets/X.css">` with `<style>` holding the asset's source
  3. inject the two font preload tags into `head`, with `href` = `base` + the emitted file name
- Then, in `generateBundle`, delete the inlined JS/CSS entries from the bundle.
- Set `build.modulePreload: { polyfill: false }` and `build.assetsInlineLimit: 0` (fonts stay files).
- Use `build.rolldownOptions`, not the deprecated `rollupOptions`, if any output option is needed.
- If inlined code contains `</script`, escape it as `<\/script`.

- [ ] **Step 5: Run the checks**

Run: `npm run build && node scripts/check-dist.mjs && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e`
Expected: check-dist prints a size ≤ 15132 and exits 0; all e2e tests pass, including budget.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "Inline CSS and JS, preload fonts, and enforce size and request budgets"
```

---

### Task 9: CI and Pages deploy

The spec lists two workflows. This plan uses one `ci.yml` with a `check` job and a `deploy` job that `needs: check`, so a red `main` never deploys. That's a deliberate deviation, called out in the PR.

**Files:**

- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Write `ci.yml`**
  - `on`: `push` to `main`, `pull_request`, `workflow_dispatch`.
  - `check` job (ubuntu-latest):
    - checkout, then setup-node (`node-version-file: .nvmrc`, `cache: npm`)
    - `npm ci`, `npx playwright install --with-deps chromium`, `npm run check`
    - upload `playwright-report/` with `if: ${{ !cancelled() }}`, retention 14 days
  - `deploy` job:
    - `needs: check`, `if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'`
    - permissions `contents: read`, `pages: write`, `id-token: write`
    - concurrency group `pages` with `cancel-in-progress: false`
    - environment `github-pages` (url from the deploy step)
    - steps: checkout, setup-node, `npm ci`, `npm run build`, configure-pages, upload-pages-artifact (`path: dist`), deploy-pages
  - Action versions as in Global Constraints.

- [ ] **Step 2: Validate it**

Run: `npx --yes @action-validator/cli@0.6.0 .github/workflows/ci.yml`
Expected: exit 0, no errors.

- [ ] **Step 3: Simulate CI locally from a clean install**

Run: `rm -rf node_modules dist && npm ci && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run check`
Expected: exit 0.

- [ ] **Step 4: Commit and push, then check the run**

```bash
git add .github && git commit -m "Add CI and GitHub Pages deploy" && git push
```

Run: `gh run list --repo moustique-cat/mist-reader --branch restructure-project --limit 1` (REST). If the API is unreachable from the sandbox, say so in the final report instead of claiming CI passed.

---

### Task 10: Remove scaffolding and rewrite the README

**Files:**

- Delete: `tests/e2e/legacy/`, `tests/e2e/capture-fixtures.spec.ts`
- Modify: `playwright.config.ts` (drop `E2E_TARGET`; always serve `dist` on 4173), `package.json` (drop `test:e2e:legacy`), `.prettierignore`, `eslint.config.js`, `budget.spec.ts` (drop the legacy skip), `tests/fixtures/README.md` (point to the commit, not the deleted spec)
- Modify: `README.md`

- [ ] **Step 1: Remove the scaffolding and run `npm run check`**

Run: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run check`
Expected: exit 0. `grep -rn "legacy\|E2E_TARGET" --exclude-dir=node_modules --exclude-dir=docs .` finds only `tests/fixtures/` and `compat.spec.ts`.

- [ ] **Step 2: Rewrite `README.md`**

Follow the spec's README outline, in its order:

1. What Mist Reader is, and a link to `https://moustique-cat.github.io/mist-reader/`.
2. How to use it: the original bullets, kept.
3. Where your texts are kept, and backups: the original text, without the Google Fonts sentence.
4. Browser support: Chrome/Edge 111+, Safari 16.2+, Firefox 113+. Use a mouse or trackpad.
5. Working on the code:
   - Node 22.12+ (`.nvmrc`)
   - `npm install`, `npm run dev`, `npm run check`
   - a short map of `src/core`, `src/storage` and `src/ui`, and `tests/unit` vs `tests/e2e`
   - "Pushes to `main` deploy automatically"
   - `PW_CHROMIUM_PATH` for using an existing Chromium
6. License: MIT.

Remove the Pages setup steps, the "open the file" route and "What to try". Run `npx prettier --check README.md`.

- [ ] **Step 3: Commit and push**

```bash
git add -A && git commit -m "Remove migration scaffolding and rewrite the README" && git push
```

- [ ] **Step 4: Hand off**

Use superpowers:finishing-a-development-branch. The PR description (if a PR is chosen) must include:

- the owner's one-time step: switch Settings → Pages → Source to "GitHub Actions" **before** merging
- the single-workflow deviation
- the known font-swap trade-off on return visits
- any bugs fixed along the way, each with its commit
