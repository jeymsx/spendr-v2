# Spendr design rules

The live design system is in the app at `/design-system` (developer only:
Settings, then Design system). It draws the real components and reads its
numbers from `src/index.css`, `src/web/pro.css` and
`src/components/ui/motion.js`, so it cannot drift from the code. This file
holds the rules and the reason for each. Add a rule here when the owner
corrects something, with its *why*.

## Character
- **Simple beats more.** Two people use Spendr daily. *Why: a feature that
  makes logging slower is a loss even when it is clever.*
- **Calm.** No glows, no gradients, no bounce. Wrapped is the one place that
  is allowed to be fun. *Why: money is stressful enough.*
- **Rounded, blue, big type.** Big rounded cards, pill buttons, one accent
  (blue by default, picked in Settings), navy at night, large figures. The
  computer keeps the same look.

## Layout
- **Lists are cards:** a heading, then one card with hairline-separated rows.
  *Why: flat full-bleed lists read as off-brand.* A settings-style list on
  the page is `<Card surface="list" clip>`; a group inside a sheet is
  `surface="recessed"`. Never the classes by hand.
- **One component per job.** A switch picture inside a row that is itself the
  button is `SwitchTrack`; the control is `Switch`. A big file is a folder
  behind a front door (`lib/sync.js`, `AccountForm.jsx`): callers import the
  front door, the work lives in the folder beside it.
- **Both layouts, always.** The phone page in `src/pages`, the computer's
  route in `src/web/WebApp.jsx`.
- **The phone must not change for the computer's sake.** Desktop styling
  goes in `web.css` or `pro.css`. *Why: the computer renders the phone's own
  pages.*
- **Every box pads what it holds; boxes never touch.** Cards pad 16px, and
  nothing inside sits closer than 10px to an edge. A group spaces its
  children with one `gap` on the parent, never a margin on each child, and
  never a negative margin to pull something out. *Why: hand-spaced blocks
  drifted on the design system's own first draft; `dev/qa/design-system.mjs`
  now fails on it.*
- **Nothing jumps.** Skeletons are the size of what they replace; space for
  things that appear later is reserved. *Why: shifting content is the
  clearest sign of an unfinished app.*

## Colour and shape
- One accent carries every "chosen" and "do this". Everything else is slate
  and the three surfaces (`bg-page`, `bg-panel`, `bg-lifted`).
- Emerald is money in and on track, red is money out, over and delete, amber
  is a caveat.
- Depth comes from the surface colour, not from blur or big shadows.

## Type
- Inter, named sizes only (`text-13`, never `text-[13px]`); the check fails
  a new one.
- Figures that change are tabular. Semibold for names and numbers.
- 44, 56 and 64px are Wrapped's alone; 88 and 112px are the yearly
  Wrapped's one big number per slide.

## Motion
- **Things settle, they never overshoot.** Springs are critically damped.
- **Quick in, slow out:** a press answers in 90ms and settles over 320ms.
  *Why: equal durations both ways feel rubbery.*
- Presses use the shared classes, never a hand-written `active:scale-*`:
  `.press` (buttons, cards: 0.98), `.press-chip` (chips, swatches, small
  controls: 0.97), `.press-icon` (icon chips: 0.9), `.press-fade` (dims).
- Curves by name: `--ease-out`, `--ease-sheet`, `--ease-settle` in CSS;
  `EASE_OUT`, `EASE_SHEET`, `EASE_SETTLE`, `EASE_MOVE`, `EASE_SWIPE` from
  `ui/motion.js` in script. Never a hand-typed `cubic-bezier`, never
  `transition-all`.
- Rows inside a card dim on press; they do not shrink. *Why: a row shrinking
  away from its card's edges reads as the list breaking.*
- Hover changes colour, never position.
- Reduce motion (the phone's or Spendr's switch) stops all of it.

## The yearly Wrapped
- **Its own colours, not the accent.** One calm two-tone gradient per slide,
  each slide its own hue (`src/pages/recap/year/yearTheme.js`). *Why: the
  first mockup in the accent read as one long blue screen.*
- **Nothing behind the words but colour:** no rays, patterns or giant
  symbols. *Why: the owner asked for Apple Music Replay's calm.*
- White text only, and every base clears 4.5:1 against it (a test checks).
- One big number per slide and one glass illustration from the app's own
  art, tinted for the slide.

## Words
- Sentence case, never all caps (only Wrapped's receipts and the PDF).
- No em dashes; the check enforces it.
- Short in tight spots: "vs last week", not "vs the week before".
- Plain words. Help lives in `src/lib/help.js`, shared with the website.

## Not settled yet
The December 2026 polish pass found these; the design system's "To settle"
page tracks them until each becomes a rule above.
- Durations (seventeen). Buttons and cards pressing to 0.97 rather than
  0.98 (`.press` is shared with the yearly Wrapped, so it waits).
- The phone's Reduce Motion reaches only rules written for it; a global
  rule like the in-app switch's would also reach Wrapped.
- Two token sets (`slate-*` with `dark:` pairs on the phone, `--d-*` on the
  computer), four scrims, two disabled opacities.
- Radii: Card's 18px default against the 24px house rule.
- Duplicate primitives: segmented controls, search fields, skeletons,
  Dialog beside Sheet. (Switch tracks share `SwitchTrack` now.)
