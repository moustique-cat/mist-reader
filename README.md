# mist-reader

Mist reader to help with ADHD.

Paste a text you need to read. Every word starts blurred, and a word clears only while your cursor rests on it. A quick sweep clears nothing. What you've cleared stays clear, and your place in each text is kept for next time.

This is a proof of concept: one HTML file, no build step, no account and no server.

## Open it

**From GitHub Pages (recommended).** In this repository, go to **Settings → Pages**. Under "Build and deployment", choose **Deploy from a branch**, pick the branch `poc-standalone` (or `main`, once this is merged) and **/ (root)**, then **Save**. After a minute or two the page is at:

https://moustique-cat.github.io/mist-reader/

**From the file.** You can also download `index.html` and open it directly. Browsers differ in how they save for a page opened this way: some tie saved texts to the exact file location, and some may not keep them reliably. It's fine for a quick look; for texts you want to come back to, use GitHub Pages.

Use a mouse or trackpad. On a touch screen the mist doesn't lift.

## Where your texts are kept

Texts and progress are saved in your browser's local storage, on this computer only. Nothing is sent anywhere. The page loads its fonts from Google Fonts and falls back to system fonts when offline.

Browser storage can be wiped: by clearing site data, in a private window, and Safari may remove it if you don't open the page for about a week. To guard against that, use **Back up to a file** at the bottom of the page. **Restore from a backup** brings texts back, and never lowers progress you've made since.

## How to use it

- **Paste and start.** You see the word count and a rough reading time before you begin.
- **Read.** Rest the cursor on the words. A tinted band shows which words are clearing.
- **Adjust.** Lift time (how long a word takes to clear), clearing width, and the clearing band on or off.
- **Focus.** Goes full screen and hides everything but the text and your progress.
- **Come back.** Your texts are listed with how far you've got. Opening one takes you to where you stopped.
- **Start over** and **Delete** both ask first and can be undone.

## What to try

- Does the lift time hold you to reading without dragging?
- Does the clearing band help you see which words count, or pull your eye? Try it hidden.
- Come back the next day. Can you pick up where you left off without effort?
- On something long, is the mist enough, or would you want the text split into sections?

## Left out for now

Splitting text into sections, checking understanding, and a view of how reading is going over time.
