# Firefox extension: read a web page under the mist — design

Date: 2026-12-01
Status: design agreed with the owner in conversation on 2026-12-01; this
write-up awaits the owner's review.

Terms (Page, Article, Selection, Reader, Text) are as defined in
`GLOSSARY.md`. The choice to read the Article in the Reader instead of
misting the Page itself is ADR 0001. Interface text and code follow
`docs/design-rules.md`.

## Intent

Mist Reader today only reads text that someone pastes into the web app. The
owner wants the same reading on articles found on the web, without copying
and pasting: press a button in Firefox, and the article on the current page
opens in Mist Reader's Reader, under the mist, the way Firefox's Reader View
opens a page.

## Measure of success

It replaces copy-pasting into the web app. For one week, the owner opens
with the button every article they would have pasted. On at least 9 in 10,
the Reader shows the right text, with nothing missing and no clutter. If it
misses more often, article extraction is the first thing to fix.

## Goals

- A Firefox desktop extension named "Mist Reader", listed on
  addons.mozilla.org (AMO).
- One toolbar button. Pressing it on a Page opens the Reader with that Page's
  Article, or with the Selection if text is selected.
- The Reader is the web app's Reader, with the same mist, clear by, throttle,
  settings, Focus, Start over and progress line.
- The five settings are remembered and apply on every Page.
- The extension shares the web app's code and is built and checked in this
  repository.

## Non-goals

These were each considered and turned down by the owner:

- **Keeping anything from reading.** No saved Texts, no progress kept, no
  Library in the extension, no backup. Every time the Reader opens, the text
  starts fully misted, including when it is closed and opened again on the
  same tab.
- A keyboard shortcut, a right-click menu item, or an options page.
- Misting the Page in place (ADR 0001).
- Images, tables, code blocks, captions and working links in the Article.
- PDFs, Chrome, and Firefox for Android. The code should not make them hard
  later, and nothing is built for them now.
- Any change to the web app.

## Anti-goals (failure even if it works)

- Anything is sent anywhere. Pages, Articles and settings never leave the
  browser.
- The extension reads a Page the reader didn't press the button on.
- Installing it shows a permission warning such as "Access your data for all
  websites".
- The Page is changed: its content, its scroll position, or anything the
  reader typed into it.
- The web app behaves differently in any way.

## Behaviour

### Opening the Reader

1. The reader presses the toolbar button on a Page.
2. If text is selected on the Page, that Selection is the text to read.
   Otherwise the extension takes the Page's Article.
3. The tab shows the Reader in place of the Page, as Firefox's Reader View
   does, with the text fully misted and the Page's title as the title.
4. The extension sees the Page only at that moment, and only that Page.

The Article is taken once, when the button is pressed. If the Page changes
afterwards (a feed loads more, a story is edited), the Reader doesn't change.

### What the Article keeps

Only words in paragraphs, as in the web app:

- Paragraphs and list items become paragraphs. Headings become their own
  paragraphs.
- Images, figures, captions, tables and code blocks are left out.
- Links become their plain text.
- The text then goes through the same `normalize()` as pasted text, so a
  Selection and an Article split into words exactly as a paste would.

### When there's nothing to read

Both messages appear in a small panel under the toolbar button, since the
Reader doesn't open. Each is one line with no button.

- **No article found** (and nothing selected):
  "No article found on this page. Select the text you want to read, then
  press the button again."
- **A page Firefox protects** (its own `about:` pages, its Reader View,
  view-source, its PDF viewer, and Mozilla sites such as addons.mozilla.org,
  support.mozilla.org and accounts.firefox.com):
  "Firefox doesn't let extensions read this page. That includes its own
  pages, addons.mozilla.org and PDFs."

  This is also what a new reader sees if they press the button straight
  after installing, while still on addons.mozilla.org.

Text inside frames from another site (an embedded post, for example) isn't
reachable with the permission the extension has, so it is neither in the
Article nor readable as a Selection.

### In the Reader

The web app's Reader as it is, with these differences:

- **The back button** reads "← Back to the page" instead of "← Your texts".
  It, Esc (when no settings panel or Focus is open) and pressing the toolbar
  button again all return to the Page, scrolled where it was.
- **The title** is the Page's title, shown as text, not an editable field.
- **No notes about saving.** The web app warns when it can't save; the
  extension saves nothing on purpose, so it never shows that note.
- **Reading time** uses the default pace until the current reading gives
  enough to measure, as the web app does for a first text. There's no
  history to learn from.

Start over keeps its confirm and undo, as in the web app.

### Settings

Clear by, mist, lift time, clearing width and the clearing band, with the
web app's values, defaults and validation. They are changed in the Reader's
Adjust panel only, and stored in the extension's own storage, which is the
only thing the extension stores. They are separate from the web app's
settings; Firefox keeps the two apart.

## Approaches considered

How the Reader appears in the tab:

1. **Open the Reader as the extension's own page, in the same tab
   (chosen).** The button takes the Article from the Page, then the tab
   moves to the extension's Reader page; going back returns to the Page.
   This is how Firefox's Reader View works. The Page's styles, scripts and
   Content Security Policy can't touch the Reader, the fonts and Focus
   (full screen) work as in the web app, and the Reader page can be tested
   like the web app. Trade-off: the address bar shows the extension's
   address while reading, and a Page Firefox doesn't keep in its back-forward
   cache reloads when the reader goes back. Firefox restores its scroll
   position, but anything the Page loaded on demand (a long feed) may be
   lost.
2. **A full-window frame over the Page.** The Page stays loaded underneath.
   Dropped because a Page's Content Security Policy can stop an extension
   frame from loading, so the Reader would fail on some sites, and Focus
   needs the Page to allow full screen in frames.
3. **Drawing the Reader into the Page itself** (in a shadow root). Dropped:
   the Page's own styles, fonts, keyboard handlers and Content Security
   Policy all reach it, which is the fragility ADR 0001 avoids.

## Technical shape

### Manifest and permissions

- Manifest V3. The button panel does all the work, so no background script
  is needed; if the builder finds one is, it uses Firefox's form (a
  background `scripts` entry, not a service worker).
- Permissions: `activeTab`, `scripting`, `storage`. None of them shows a
  warning at install. No host permissions.
- The toolbar button is placed on the toolbar when installed
  (`action.default_area`: `navbar`), not hidden in the Extensions menu.
- `browser_specific_settings.gecko`: a fixed add-on ID, and
  `data_collection_permissions: { required: ["none"] }`, which AMO requires
  of new extensions since November 2025.
- `strict_min_version` 140.0, the first Firefox desktop release with the
  built-in data collection consent, so nothing more is needed for consent.

### Pieces

- **Button panel**: the toolbar button's popup. It injects the extraction
  script into the active tab; then it either opens the Reader and closes
  itself, or shows one of the two messages. On the Reader page it sends the
  tab back to the Page. (If opening the panel on every press flickers, the
  builder may use a click handler that only opens the panel for a message,
  as long as the behaviour above holds.)
- **Extraction script**: runs once in the Page. It returns the Selection if
  there is one, else the Article found by Mozilla's Readability library
  (`@mozilla/readability`, Apache-2.0, the code behind Firefox's Reader
  View), reduced to paragraphs as above. Readability rewrites the document it
  reads, so it is given a copy of the Page, never the Page itself. If it
  finds nothing, or only a few words, the script reports "no article".
  (Readability's quick `isProbablyReaderable` check is documented as giving
  both false positives and false negatives, so it doesn't decide this
  alone.)
- **Hand-over**: the text and title pass to the Reader through the
  extension's session storage (in memory, cleared when Firefox closes),
  keyed by tab. This is not saving: nothing is written to disk. Reloading
  the Reader page shows the same text again under fresh mist.
- **Reader page**: an extension page that runs the web app's Reader code
  with the in-memory store (`createMemoryStore`), so progress lives only
  while the page is open, and with settings read from and written to the
  extension's storage.

### Code layout

- The extension's entry points live under `src/extension/` and its manifest
  and page markup under `extension/`. They import from `src/core`,
  `src/storage` and `src/ui`; nothing in the web app imports from the
  extension.
- The Reader's markup has one source, used by both the web app's
  `index.html` and the extension's Reader page, so the two can't drift.
- Changes to shared code are limited to what the extension needs: the back
  button's label and action, a read-only title, the saving note, and
  settings storage passed in instead of always `localStorage`. The web app's
  behaviour, text and saved data stay exactly as they are.
- A second Vite build writes the extension to `dist-extension/`. The web
  app's build, base path and size budget are unchanged.

### Dependencies

Following `.npmrc` (7-day wait, exact versions, approved install scripts):

- `@mozilla/readability` (runtime). Thousands of lines, maintained by
  Mozilla, and the same extraction Firefox uses, so it is worth a
  dependency.
- `web-ext` (development), Mozilla's tool for running the extension in
  Firefox, linting it with the same checks AMO runs, and building the
  `.zip`. If its install footprint or install scripts conflict with the
  dependency rules, the builder may use `addons-linter` alone plus a
  `zip` step, and says so in the PR.
- `selenium-webdriver` (development), to drive real Firefox with the
  extension installed. Playwright, which the web app's tests use, can't load
  Firefox extensions, and Puppeteer can install one in Firefox but can't
  press its toolbar button there. Selenium can do both. Drivers come from
  the machine (geckodriver on the CI runner), not downloaded at install.

## Tests

Tests drive the extension from outside, through what a reader does and
sees, never through its internals. There are two seams.

### 1. The real extension in real Firefox (the main seam)

The built extension is installed as a temporary add-on in Firefox, driven by
Selenium WebDriver through geckodriver. Each test opens a page served by a
local test server, presses the real toolbar button (through Firefox's
browser-chrome context, which geckodriver allows when started with system
access), and checks what appears. The button is placed on the toolbar by
default (the manifest's `action.default_area` is `navbar`), which also means
a new reader sees it without opening the Extensions menu.

It covers, at least:

- An article page opens the Reader with the expected title and paragraphs,
  fully misted, and the Page is unchanged when the reader goes back.
- A selection on a page is read instead of the Article.
- A page with no article shows the "No article found" message; the Reader
  doesn't open.
- `about:preferences` and a PDF show the "Firefox doesn't let extensions
  read this page" message.
- In the Reader: holding the mouse button on words clears them; the throttle
  clears forward and stops on release; Focus works.
- A settings change is still there when the Reader opens on another page,
  and after Firefox restarts with the same profile.
- Esc, the back button and the toolbar button each return to the Page at the
  same scroll position.
- Nothing from reading is kept: opening the Reader again shows the text
  fully misted.

Pages Firefox protects by domain (addons.mozilla.org and the other Mozilla
sites) aren't visited in tests; `about:preferences` and a PDF exercise the
same message.

### 2. Taking text from a page

One function takes a page's document (and its selection) and returns the
Selection, or the Article's title and paragraphs, or "no article". It runs
in Vitest with a DOM, like the existing unit tests in `tests/unit`. It
exists as a seam because extraction is the measure of success and needs
checking on many pages quickly:

- Saved article pages from sites whose licences allow it (for example
  Wikipedia, CC BY-SA), each with its expected paragraphs.
- Headings, lists and links kept as text; images, tables, code and captions
  dropped.
- Pages with no article, and the "few words" threshold.
- The page itself is not modified.

### Also

- The web app's existing unit and Playwright tests run unchanged and pass,
  which shows the shared Reader code still behaves the same.
- The built extension passes `web-ext lint` with no errors.
- `npm run check` runs all of these. The Firefox tests need Firefox 140 or
  newer and geckodriver: CI uses the ones on GitHub's Ubuntu runner. Locally, environment
  variables can point to existing binaries, as `PW_CHROMIUM_PATH` does for
  the web app's tests.
- The first commit of the extension proves the toolbar-button click works
  in headless Firefox on CI. If it doesn't, the tests run under a virtual
  display (`xvfb-run`) instead; they are never skipped.
- One step stays by hand, because only AMO can sign: after each release is
  signed, install the signed version from AMO and open one article.

## Release

- CI builds the extension `.zip` and keeps it as a build artifact.
- The owner uploads it to AMO by hand. AMO asks for the source code of
  bundled extensions; the answer is this public repository at the release
  commit, plus the build steps in the README (Node version from `.nvmrc`,
  `npm ci`, the extension build command).
- The extension's version is set in its manifest and raised by hand for
  each release, separate from the web app.
- The README gains a short section for the extension: what it does, a link
  to its AMO listing once it exists, that nothing is sent anywhere and
  nothing from reading is kept, and how to build it.

## Delivery

- Starts after the review of the existing tests
  ([issue 10](https://github.com/moustique-cat/mist-reader/issues/10)) is
  merged. The extension changes shared Reader code, and the web app's tests,
  trimmed and reliable, are what show those changes break nothing.
- Branch `firefox-extension` from `main`, one pull request, in reviewable
  commits: shared Reader markup and the small shared-code changes first
  (web app tests still pass unchanged), then the extension, then tests and
  CI, then the README.
- The PR lists everything added beyond this spec, each with the need it
  serves, as the design rules ask.

## Left to the builder

- The "no article" threshold (how few words count as nothing found).
- The add-on ID, the Reader page's file names, and the build tooling details.
- How the Reader markup is shared between the two builds.
- The extension's icon, within the web app's existing look.
- Whether the button panel opens on every press or only for a message (see
  "Pieces").

## Sources checked

Checked on 2026-12-01 against current documentation (via Context7):

- MDN, WebExtensions: `activeTab` (no install warning; access ends when the
  tab navigates; no access to cross-origin frames), content script limits
  (restricted Mozilla domains; no injection into Reader View, view-source,
  the PDF viewer or `about:` pages), `scripting.executeScript`, the toolbar
  button and popup (`action.onClicked` doesn't fire when a popup is set),
  `storage.session` (in memory, extension pages only by default),
  `tabs.goBack`, `background` (Firefox doesn't support a background service
  worker), and `browser_specific_settings` (`data_collection_permissions`
  must be declared to publish on AMO).
- Mozilla's add-ons blog, 2025-10-23: data collection declarations required
  for new extensions from 2025-11-03; Firefox 140 for desktop is the first
  version with the built-in consent.
- `mozilla/readability` README: `parse()` modifies the DOM it is given and
  should get a clone; `isProbablyReaderable()` options and caveats.
- `mozilla/web-ext`: `lint` (runs `addons-linter`) and `build` (packages the
  `.zip`).
- Selenium documentation, Firefox: installing a temporary add-on
  (`installAddon(path, true)`) and the chrome context (needs geckodriver's
  system access option).
- Puppeteer's WebDriver BiDi notes: `installExtension` works in Firefox;
  `triggerExtensionAction` is Chrome-only.
