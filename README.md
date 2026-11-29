# Mist Reader

Mist reader to help with ADHD.

Paste a text you need to read. Every word starts blurred, and a word clears only while you hold the mouse button down on it. Moving the cursor over the text does nothing, and a quick click or sweep clears nothing. If you'd rather not hold a button, you can switch to clearing by resting the cursor on the words instead. Or hold the throttle at the bottom, and the mist rolls back through the text at the pace you set. What you've cleared stays clear, and your place in each text is kept for next time. There is no account and no server.

**Use it:** https://moustique-cat.github.io/mist-reader/

## How to use it

- **Paste and start.** You see the word count and a rough reading time before you begin. Text copied from a web page or a document keeps its shape: each heading and list item gets a paragraph of its own, and list items keep their numbers or bullets.
- **Read.** Press and hold on the text, and move along the words as you read them. Let go and the mist stays where it is.
- **Or hold the throttle.** Drag the grip on the bar at the bottom to the right and the mist clears forward through the text, faster the further you pull. Let go and it stops. Holding the right arrow key does the same.
- **Adjust.** Clear by (holding the button down, or hovering: one or the other, never both), mist (light, medium or heavy: how hard the words are to make out), lift time (how long a word takes to clear), clearing width, and the clearing band, a tint over the words that are clearing (off at first).
- **Focus.** Goes full screen and hides everything but the text and your progress.
- **Come back.** Your texts are listed with how far you've got. Opening one takes you to where you stopped.
- **Start over** and **Delete** both ask first and can be undone.

## Where your texts are kept

Texts and progress are saved in your browser's local storage, on this computer only. Nothing is sent anywhere.

Browser storage can be wiped: by clearing site data, in a private window, and Safari may remove it if you don't open the page for about a week. To guard against that, use **Back up to a file** at the bottom of the page. **Restore from a backup** brings texts back, and never lowers progress you've made since.

## Browser support

Chrome and Edge 111+, Safari 16.2+, Firefox 113+. Holding and hovering both need a mouse or trackpad; on a touch screen, use the throttle.

## Working on the code

You need Node 22.12 or newer. CI uses the version in `.nvmrc`.

```
npm install
npm run dev      # local dev server
npm run check    # format, lint, types, unit tests, build, size check, e2e tests
```

Where things are:

- `src/core`: pure logic (text splitting, progress, pacing, summaries), no browser APIs.
- `src/storage`: saving and loading texts, progress and settings in local storage.
- `src/ui`: the screens and their behaviour. `src/styles` holds the CSS.
- `tests/unit`: Vitest tests for `core`, `storage` and `ui`.
- `tests/e2e`: Playwright tests that drive the built page in Chromium. `tests/fixtures` holds data saved by the original app, to check it still opens.

`npm run check` runs the e2e tests, which need Chromium: run `npx playwright install chromium`, or set `PW_CHROMIUM_PATH` to an existing Chromium binary.

Pushes to `main` deploy automatically.

## License

MIT
