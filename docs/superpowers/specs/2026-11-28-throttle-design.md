# Throttle: clear the mist at a pace you hold — design

Date: 2026-11-28
Status: approved 2026-11-28 (in conversation, from the owner's sketch)

## Intent

Today the mist lifts only where the cursor rests, at a fixed rate ("lift
time"). The owner wants a second way to read: an on-screen control that works
like a car's accelerator. Drag a grip to the right and the mist clears forward
through the text; the further right, the faster. Let go and the grip springs
back to the left and clearing stops.

## Goals

- A spring-loaded throttle bar at the bottom of the reader, as in the owner's
  sketch: a long track with a hatched grip that rests at the left.
- While the grip is held away from rest, the mist clears forward in reading
  order from the first word that is not yet clear, at a speed set by the
  grip's position.
- Letting go stops clearing at once and the grip returns to rest.
- Works with mouse, trackpad, touch and pen (pointer events), and from the
  keyboard.
- Progress, the progress bar, "last word", saving and the reading-pace
  estimate all keep working exactly as they do for hover clearing.

## Non-goals

- Replacing hover clearing. It stays as it is; the throttle is an addition.
- A throttle that stays where it is left (cruise control).
- Reading pressure from Force Touch, a gamepad or a USB pedal.
- A setting for top speed. Add one later if the fixed range feels wrong.
- Any change to saved data formats.

## Anti-goals

- Clearing that carries on after the reader has let go, lost the window, or
  left the reader. The point of a pedal is that releasing it stops.
- The bar covering the last lines of the text.
- Words popping clear one at a time. The front should look like mist rolling
  back.

## Approaches considered

1. **Throttle drives an automatic front through the text (chosen).** The grip
   sets words per minute; a front moves forward in reading order. Chosen
   because the hand holding the grip cannot also point at words.
2. **Throttle only speeds up hover clearing.** Dropped: the pointer cannot be
   on the grip and on the text at once.
3. **A throttle that stays put.** Dropped: it is cruise control, and it loses
   "let go to stop", which suits a reader made for wandering attention.

## Design

### Behaviour

- **Speed.** Grip position `p` in 0..1 maps to words per minute: 0 at rest,
  about 600 at the far right (`PACE_MAX_WPM`), on an eased curve so more of
  the travel covers ordinary reading speeds (roughly 150 to 350 wpm). A small
  dead zone near rest counts as 0, so a tiny nudge does nothing.
- **The front.** A position in word-index space that advances at the current
  speed. It starts at the first word whose clarity is below 1. Words within a
  few words behind the front rise smoothly to clear; clarity only ever goes
  up. Words that are already clear cost no time: the front skips them.
- **Each time the grip is picked up,** the front starts again from the first
  unclear word, so words cleared by hover in the meantime are accounted for.
- **End of text.** The front stops; holding the grip does nothing more.
- **Scrolling.** While the throttle is driving, the page scrolls smoothly to
  keep the front's line at a comfortable height (about 40% down the window,
  matching `resumeScroll`), and above the bar.
- **Release.** Pointer up, pointer cancel, window blur, the tab being hidden
  and leaving the reader all release the throttle. The grip animates back to
  rest (instantly under `prefers-reduced-motion`), and progress is flushed.
- **Stats.** Time with the throttle above zero counts as active reading time,
  and cleared words count towards pace, the same as hover clearing.
  `lastWord` follows the front.
- **Clearing band.** If the band setting is on, it sits over the words that
  are clearing at the front.

### The control

- A bar fixed to the bottom of the reader, centred, no wider than the reading
  column, respecting the safe-area inset. Shown in Focus mode too. The reader
  gets bottom padding so the end of the text clears the bar.
- Track with a grip (hatched, as sketched) and quiet "slow … fast" cues.
- The grip is a focusable `role="slider"` with a label and
  `aria-valuetext` such as "Stopped" or "About 240 words a minute".
- **Keyboard (builder's addition, accepted by the owner):** holding the right
  arrow, when focus is not in a text field, ramps the throttle up while held;
  releasing the key lets it spring back.
- Touch: `touch-action: none` on the bar so a drag moves the grip instead of
  scrolling the page.

### Code shape

- `src/core/throttle.ts`: pure logic, unit tested. The position-to-speed
  curve, and a step function that takes the words' clarities, the front and
  elapsed time and returns the new front and the clarities to raise.
- `src/ui/throttle.ts`: the bar, its pointer and keyboard handling, the
  spring-back, the frame loop while driving, and auto-scroll. It reuses
  `paint`, `updateStatus`, `updateLens`, `markDirty` and `flush`.
- `ReaderSession` gains the throttle's live state (position, front).
- Markup in `index.html`, styles in `src/styles/reader.css`.
- The README's "How to use it" gains a line, and "on a touch screen the mist
  doesn't lift" is corrected: on touch, the throttle is the way to read.

### Tests

- Unit: the speed curve (rest, dead zone, far right, monotonic); the step
  function (starts at the first unclear word, skips clear words, never lowers
  clarity, stops at the end, speed scales with time).
- e2e (Playwright): dragging the grip clears words from the start in order;
  releasing stops clearing and returns the grip; holding right arrow clears;
  progress survives a reload; hover clearing still works.

## Left to the builder

Exact curve, dead-zone size, width of the soft front, scroll smoothing,
keyboard ramp time, and the bar's visual detail, within the existing look.
