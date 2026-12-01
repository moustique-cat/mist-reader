# Mist Reader

Mist reader to help with ADHD.

Paste a text you need to read. Every word starts blurred, and a word clears only while you hold the mouse button down on it. Moving the cursor over the text does nothing, and a quick click or sweep clears nothing. If you'd rather not hold a button, you can switch to clearing by resting the cursor on the words instead. Or hold the throttle at the bottom, and the mist rolls back through the text at the pace you set. What you've cleared stays clear, and your place in each text is kept for next time. There is no account and no server.

**Use it:** https://moustique-cat.github.io/mist-reader/

## How to use it

- **Paste and start.** You see the word count and a rough reading time before you begin.
- **Read.** Press and hold on the text, and move along the words as you read them. Let go and the mist stays where it is.
- **Or hold the throttle.** Drag the grip on the bar at the bottom to the right and the mist clears forward through the text, faster the further you pull. Let go and it stops. Holding the right arrow key does the same.
- **Adjust.** Clear by (holding the button down, or hovering: one or the other, never both), mist (light, medium or heavy: how hard the words are to make out), lift time (how long a word takes to clear), clearing width, and the clearing band, a tint over the words that are clearing (off at first).
- **Focus.** Goes full screen and hides everything but the text and your progress.
- **Come back.** Your texts are listed with how far you've got. Opening one takes you to where you stopped.
- **Start over** and **Delete** both ask first and can be undone.

## Where your texts are kept

Texts and progress are saved in your browser's local storage, on this computer only. Nothing is sent anywhere.

Browser storage can be wiped: by clearing site data, in a private window, and Safari may remove it if you don't open the page for about a week. To guard against that, use **Back up to a file** at the bottom of the page. **Restore from a backup** brings texts back, and never lowers progress you've made since.

## Firefox extension

The Mist Reader extension for Firefox reads the web page you're on without copying and pasting it. Press its button on the toolbar, and the tab shows the page's article in the same Reader, fully misted, the way Firefox's Reader View opens a page. If you've selected text, that's what you read instead. The back button, Esc or the toolbar button take you back to the page where you were.

The page is read only when you press the button, and nothing is sent anywhere. Nothing from reading is kept either: each time the Reader opens, the text starts fully misted. Only your settings are remembered, apart from the web app's. Firefox doesn't let extensions read its own pages, addons.mozilla.org or PDFs.

It needs Firefox 140 or newer on a computer. The listing on addons.mozilla.org will be linked here once it's published.

## Browser support

Chrome and Edge 111+, Safari 16.2+, Firefox 113+. Holding and hovering both need a mouse or trackpad; on a touch screen, use the throttle.

## Working on the code

You need Node 22.12 or newer. CI uses the version in `.nvmrc`.

```
npm install
npm run dev      # local dev server
npm run check    # format, lint, types, unit tests, build, size check, e2e tests, the extension
```

Where things are:

- `src/core`: pure logic (text splitting, progress, pacing, summaries), no browser APIs.
- `src/storage`: saving and loading texts, progress and settings in local storage.
- `src/ui`: the screens and their behaviour. `src/styles` holds the CSS.
- `src/extension` and `extension/`: the Firefox extension.
- `tests/unit`: Vitest tests for `core`, `storage`, `ui` and the extension's text taking.
- `tests/e2e`: Playwright tests that drive the built page in Chromium. `tests/fixtures` holds data saved by the original app, to check it still opens.
- `tests/firefox`: tests that install the built extension in Firefox and press its button.

Before changing something, read `docs/design-rules.md` (how the interface, its text and the code are written), `GLOSSARY.md` (the words the project uses: Text, Reader, Clear, Throttle…) and the decisions in `docs/adr/`. Issues and specs are on GitHub.

`npm run check` runs the e2e tests, which need Chromium: run `npx playwright install chromium`, or set `PW_CHROMIUM_PATH` to an existing Chromium binary.

### Building the Firefox extension

The extension shares the web app's Reader. Its manifest and pages are in `extension/`, its code in `src/extension/`.

```
nvm use                    # the Node version in .nvmrc
npm ci
npm run build:extension    # builds it into dist-extension/
npm run package:extension  # the .zip to upload to addons.mozilla.org, in web-ext-artifacts/
```

To try it, open `about:debugging` in Firefox, choose "This Firefox", then "Load Temporary Add-on", and pick `dist-extension/manifest.json`.

`npm run check` also lints the extension and tests it in real Firefox (`tests/firefox`), which needs Firefox 140 or newer and geckodriver. They are found on the `PATH`, as on CI, or set `FIREFOX_PATH` and `GECKODRIVER_PATH`. Each test run starts Firefox with a new, empty profile. Point `FIREFOX_PATH` at a copy of Firefox kept for testing, not the one you browse with. CI keeps each build's `.zip` as an artifact. The extension's version is in `extension/public/manifest.json`, raised by hand for each release.

### Changing `main`

`main` only takes changes through a pull request, and a pull request merges only once CI's `check` job has passed. No one can push to `main` directly, force-push it or delete it, admins included. Each merge into `main` deploys the web app to GitHub Pages.

### Dependencies

`.npmrc` holds the rules every install follows: a new release waits 7 days before npm installs it, versions are written exactly, packages come from the npm registry only, and a dependency's install script runs only if `allowScripts` in `package.json` approves it. For an urgent security fix, `npm install --min-release-age=0 <name>@<version>` skips the wait.

Dependabot proposes updates once a month, after the same 7-day wait. It also flags dependencies with a known vulnerability and proposes a fix as soon as there is one, without the wait. Its pull requests go through CI like any other, and nothing merges unless you merge it.

## License

Copyright (C) 2026 Moustique

Mist Reader is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [`LICENSE`](LICENSE).

Versions published before this change were released under the MIT License.
