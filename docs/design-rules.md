# Design rules for any project

## 0. The rule over all the others

- Subtract before you add. Name the need a thing serves, or don't build it.
- Ask "what can go?" before "what is missing?".

## 1. UX: how it works

Do

- Start from the job: who is this for, and what are they trying to get done?
- One main action per screen.
- Show value before asking for anything. No account before the first result.
- Count fields, not steps. Every field and choice earns its place.
- Never ask twice, and never ask for what the app already knows.
- Default the common case. Rare options sit one step away.
- Show, don't make them remember: options, history, last-used values.
- Show the full cost and the date before anyone commits.
- Say what's happening and what's next. Respond within 1 second,
  and show progress for anything over 10 seconds.
- Prevent errors and allow undo. Confirm only what can't be reversed.
- Follow conventions. Be original only where it is the product's value.
- Make the repeat action one tap.

Don't

- No feature nobody asked for: settings pages, filters, sorting, search,
  export buttons, dark-mode toggle, notification preferences, profile pages.
- No onboarding tour, tooltip sequence or checklist widget.
- No confirmation dialog for routine actions. No success toast for everything.
- No wizard for something one screen can do.
- No option where a good default would do.
- No placeholder or fake content: lorem ipsum, invented testimonials,
  made-up numbers, sample logos, "Coming soon".
- No chatbot bolted on. No AI badge on each result.

## 2. Content: the words

Do

- Lead with the point. One idea per sentence.
- Use the reader's words, and the same word for the same thing everywhere.
- Buttons say what happens: "Approve and print", not "Submit".
- Errors say what went wrong and how to fix it, without blame.
- Specifics beat adjectives: a number, a date, a name.
- Cut. If removing a sentence loses nothing, remove it.

Don't

- No hype: seamless, effortless, elevate, unlock, supercharge, powerful,
  robust, cutting-edge, game-changing, revolutionary, magic.
- No copy that fits any product. Swap in a competitor's name:
  if the sentence is still true, rewrite it.
- No filler: "Welcome back!", "Here you can manage your...",
  "Get started in minutes", "We're excited to...".
- No helper text under a field that the label already explains.
- No groups of three for rhythm. No "not just X, but Y". No rhetorical questions.
- No exclamation marks. No Title Case Everywhere. No emoji in interface text.
- No "Oops!" or jokes in errors.
- No vague buttons: OK, Submit, Continue, Learn more.
- No "AI-powered" as a selling point. Say what the person gets.
- No empty state with three paragraphs. One line and one action.

## 3. Visual: how it looks

Do

- Hierarchy: each screen has one most important thing, and it looks that way.
  Check: squint. The first thing you still see is the main action or message.
- Contrast: different things look clearly different, not slightly different.
  Check: primary and secondary buttons can't be confused.
- Proximity: related things sit close, unrelated things sit apart.
  Check: remove the borders. The groups are still obvious.
- Alignment: every element lines up with something else.
  Check: a few vertical lines cover the whole screen.
- Consistency: the same thing looks and behaves the same everywhere.
  Check: sizes, spacings, colours and radii come from a small fixed set of tokens.
- Type: one or two typefaces, four or five sizes, body 16 px or more,
  lines of 45 to 75 characters.
  Check: heading, body and caption are distinct without colour.
- Colour with restraint: neutral base, one accent with one job.
  Check: the screen still works in greyscale.
- Every state designed: empty, loading, error, disabled, success, focus.
  Check: it holds up with the longest name and the other language.
- Let the content decide the structure.

Don't

- No purple, violet or blue gradients. No glow, glass or neon effects.
- No shadow on everything. No card inside a card. No rounded-everything.
- No emoji as icons. No sparkle icon for AI features. No icon on every heading.
  An icon appears only where it speeds recognition, always with a label.
- No decorative illustrations, blobs, mesh backgrounds or stock 3D art.
  Real photos of the real thing, or nothing.
- No badges, pills or "New" labels unless they carry a state someone needs.
- No centred text for anything longer than a headline.
- No default font chosen by nobody.
- No template landing page: centred hero, three feature cards, testimonials,
  pricing tiers, gradient call-to-action.
- No dashboard of stat tiles on a screen that has one job.
- No three-column grid of equal cards for unequal things.
- No sidebar, tabs or breadcrumbs for an app with three screens.

## 4. Motion

- Animate only to show that something is loading or that something just changed.
- Test: remove the animation. If the user loses no information, it goes.
- No hover lifts, bounces, entrance animations or drifting backgrounds.
- Respect the "reduce motion" setting.

## 5. Generated images

- No text inside a generated image. Real type goes on top.
- Reject glossy stock looks, extra fingers and warped objects. Regenerate,
  or use a real photo.
- No generated people standing in for real customers or staff.
- No other company's brand, logo or character.
- Always have a fallback for when the model is slow or down.

## 6. Accessibility: works for everyone

- Keyboard and screen reader work, with a visible focus ring.
- Text contrast is at least 4.5:1. Colour is never the only signal.
- Tap targets: 24 px minimum, 44 px for main controls.
- Holds up at 200% zoom, on a small phone and with motion turned off.
- Plain language. Codes and forms can be pasted and autofilled.

## 7. Code

- No comments that narrate what the next line does.
- No abstraction, option or config for a need that does not exist yet.
- No catch-all error handling that hides the failure. Fix the cause.
- No silenced warning, skipped test or disabled check to make something pass.
- No fallback that returns fake or default data when the real call fails.
- No leftover scaffolding: unused files, dead code, TODOs, debug logs.
- No new dependency for something a few lines can do.
- No rewrite of code outside the task.

## 8. Process: how you decide

- Pick one measure of success before you build.
- Ask for the smallest version that does the job.
- Fence the builder in: tokens only, real content only, one job per screen.
- After each build, list everything added beyond the request.
  Justify each item with a named need, or remove it.
- Design with real content on a real device.
- Watch five people use it. Fix what trips them. Repeat.
- Nothing customer-facing ships half-built.
