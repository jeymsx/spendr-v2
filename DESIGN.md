# Spendr design rules

The live design system is in the app at `/design-system` (developer only:
Settings, then Design system; on a phone it is under Developer). It draws
the real components, pictures every screen (`Screens`), lists every shared
part (`All components`) and reads its numbers from `src/app/index.css`, `src/app/desktop/pro.css` and
`src/shared/ui/motion.ts`, so it cannot drift from the code. This file
holds the rules and the reason for each. Add a rule here when the owner
corrects something, with its *why*.

## Character
- **Simple beats more.** Two people use Spendr daily. *Why: a feature that
  makes logging slower is a loss even when it is clever.*
- **Calm.** No glows, no gradients, no bounce. Wrapped is the one place that
  is allowed to be fun, and the yearly one may glow. Ask Spendr has a light
  at its foot, blue whatever the accent is, that rises when it listens. *Why: money is
  stressful enough.*
- **Rounded, blue, big type.** Big rounded cards, pill buttons, one accent
  (blue by default, picked in Settings), navy at night, large figures. The
  computer keeps the same look.

## Layout
- **Lists are cards:** a heading, then one card with hairline-separated rows.
  *Why: flat full-bleed lists read as off-brand.* A settings-style list on
  the page is `<Card surface="list" clip>`. Never the classes by hand.
- **A sheet is the card.** Its rows go straight on it (`SheetList`), with no
  box round them and a hairline only where the kind of thing changes. *Why: a
  card in a sheet drew every edge twice, and it read as a page of boxes.*
  `surface="recessed"` is for a form's or a detail's group of fields.
- **A few actions are a menu, not a sheet.** Up to about six words to press
  open in `Menu`, out of the button that was pressed, with the page still
  there. A sheet is for something you read, search, sort or fill in. *Why:
  blurring the whole screen for "Pin note" is a lot of ceremony.*
- **A choice that decides the whole form is asked before it.** The + on
  Recurring opens a menu (bill, income, transfer) and the form opens already
  being that. *Why: a selector over the amount fought it for the top of the
  page, and changing it half way rewrote the form under your thumb.*
- **A page about one thing ends with `ActionList`:** archive, then delete in
  red, as the last card. A form puts Delete in its title bar. *Why: the same
  action sat in five places in four looks.*
- **A row of a list is a `ListRow`.** 64px with a tile or a second line, 48px
  for one line of words; the name is 14px, the line under it 12px, and both
  start 68px in whatever the tile. It has every state (rest, hover, press,
  focus, picked, busy, disabled, done), and a figure in it is never cut. The
  head of a card that folds is its words alone, `RowWords`. *Why:
  there were 35 by hand, 60 to 82px tall, and lists that sit under each other
  could be seen not to match.*
- **Things side by side are one height.** The steps are 36, 40, 44, 48 and
  64px. A field, a `Segmented`, a one-line row and a large `Button` are all
  48, so a button under a field is `size="lg"`. On the computer everything in
  a bar is `--d-control`. `dev/qa/even-heights.mjs` measures it on every page.
  *Why: a 40px button beside a 36px picture looks like a mistake even to
  someone who cannot say what is wrong.*
- **A word about something is a `Tag`,** a number on a corner is a `Count`,
  words you press are a `TextButton`, and progress through steps is a
  `StepBar`. *Why: 22 tags came in nine sizes, and 14 text links pressed in
  four different ways or not at all.*
- **A row that opens something ends in `RowChevron`;** one that acts in place
  does not. A row that can be moved has a `DragHandle`. Holding a row may open
  its menu, but only as a shortcut to something already on screen.
- **One component per job.** A switch picture inside a row that is itself the
  button is `SwitchTrack`; the control is `Switch`. A big file is a folder
  behind a front door (`src/sync/sync.ts`, `AccountForm.tsx`): callers import the
  front door, the work lives in the modules beside it.
- **Both layouts, always.** The phone page in `src/features/<feature>/components`, the computer's
  route in `src/app/desktop/WebApp.tsx`.
- **The phone must not change for the computer's sake.** Desktop styling
  goes in `web.css` or `pro.css`. *Why: the computer renders the phone's own
  pages.*
- **Every box pads what it holds; boxes never touch.** Cards pad 16px, and
  nothing inside sits closer than 10px to an edge. A group spaces its
  children with one `gap` on the parent, never a margin on each child, and
  never a negative margin to pull something out. *Why: hand-spaced blocks
  drifted on the design system's own first draft; `dev/qa/design-system.mjs`
  now fails on it.*
- **Nothing jumps.** A page opens with its data already there (`useTable`,
  see ARCHITECTURE.md) and a form opens already filled in: fill it in a
  layout effect, before the first paint. Where something really does have to
  arrive late, its room is there first. *Why: shifting content is the
  clearest sign of an unfinished app.* `dev/qa/layout-shift.mjs` and
  `first-draw.mjs` watch for it on every page.
- **An error takes a place that is already there:** beside the label, in the
  hint's line, or under the last button. Never a new line in the middle.
  *Why: it pushed Save away from the thumb on its way to it.*
- **A button's words never change its width.** One that says "Saving" or
  "Delete for good?" wears `SteadyLabel`, which is as wide as its longest.
- **Hiding figures changes ink, not height.** A card with its amounts hidden
  is the same card to the pixel.
- **A card decides by its own width,** with a container query, not by the
  window's. *Why: the net worth card is narrow in a wide window when the
  sidebar is open, and its four figures broke in it.*
- **An amount is one word.** It is never cut and never on two lines; its
  column fits the longest one and the name's column gives up the room
  (`DataTable` measures it). *Why: the owner saw a minus sign alone above
  its own figure.*
- **Centred means centred.** A row centres its words on its tile and its
  button, and a box round buttons pads all four sides alike.

## Colour and shape
- One accent carries every "chosen" and "do this". Everything else is slate
  and the three surfaces (`bg-page`, `bg-panel`, `bg-lifted`).
- Emerald is money in and on track, red is money out, over and delete, amber
  is a caveat.
- Those meanings have names in `shared/lib/tones.ts`: `MONEY_IN` (#10b981),
  `MONEY_OUT`, `CAVEAT`, `QUIET` (slate-400 marks), `CATEGORY_FALLBACK`
  (slate-500, a row with no category), `DEFAULT_ACCENT`, the transaction
  `KIND` looks and the `TONE` map. A component imports the name, never the
  hex; the check flags one typed by hand. A category's colour, a bank's brand
  and a palette to pick from are data, not meanings. *Why: money in had
  drifted into two greens, one typed in each of a dozen places.*
- Charts draw their frame from `chartTheme` in the same file: slate-400 ticks,
  a 12% grid, 40 to 45% reference lines.
- A category, a transaction or a notification wears `CategoryTile`: its glyph
  on a 14% wash of its colour. Rows are 40px (16px corners), compact lists 36
  or 32 (12px), a page header 48, the picker 50 with its name underneath.
  Never a hand-written `.cat-tile`; the check flags one.
- **Never white on the accent.** Words and marks on it are `text-on-primary`,
  a knob is `--accent-knob`, a spinner is `current`. *Why: Graphite is a
  near-black accent by day and a pale grey one at night, and white on pale
  grey cannot be read.* The check flags it.
- **A face names its own ink.** Something with a face of its own (the net
  worth card, dark or white by theme) defines its ink beside its background
  (`--wallet-ink`, `-soft`, `-faint`), and what sits on it uses those names,
  never `text-white`. *Why: the card turned white in light mode and two of
  its labels stayed white on it.* `dev/qa/readable-text.mjs` reads every
  word on every page against what is painted behind it.
- Corners by name: `rounded-xl` for what sits inside a row, `2xl` for cards
  and fields, `3xl` for a card that is the page's subject, `--radius-sheet`
  for a sheet, `full` for buttons and chips. No pixel radii; the check flags
  them.
- Three opacities for what is not at full strength: 40% cannot be used, 50%
  is over and done, 60% is busy. *Why: "disabled" was 40 on one screen and 50
  on the next.*
- What is behind a panel, by token: `--scrim-soft` beside something still being
  read, `--scrim` behind a sheet, `--scrim-photo` round a picture, and
  `--scrim-frost` under words with no panel. Quick log's question has
  `--scrim-veil`, thinner, so the page is still there behind it. *Why: there were eleven, and
  nobody had chosen any of them.*
- **A card is its edge, never a shadow.** By day it is white with a 1px line
  round it (`border-edge`); fields and icon buttons wear the same line. A
  shadow is for what floats over the page or is being carried: a menu, a
  sheet, a toast, a dragged row, the knob on a slider. *Why: the owner found
  the light cards' drop shadow looked odd next to how clean a plain edge is.*
- Depth comes from the surface colour, not from blur or big shadows. In
  Lights out it comes from the edge: the page is true black, a card is a
  breath off it (`#080808`) and its hairline (`--surface-edge`) says where
  it is, on the phone and the computer. *Why: any fill you can see beside
  black is grey, and it stopped looking like the lights were out.* Its greys
  are neutral, without the slate blue the other looks have.
- A month is drawn one way: `MonthCalendar`. No lines and no box, since the
  numbers already line up. One disc carries the state: filled is picked,
  tinted is today, and a range runs a band through it. A day with something
  on it is strong and can be pressed; one without is quiet and cannot. One
  thing in a cell: a bill's logo stands in for its number, not under it.
- Picking one of a few, by how many and what for: `Segmented` for two to four
  views of the same thing, `RangePills` for how far back a chart looks, `Chip`
  for filters and for longer or uneven choices, `PickSelect` for a value in a
  row. An amount in a form is `AmountInput`; a day is `DateField`.

## Type
- Inter, named sizes only (`text-13`, never `text-[13px]`); the check fails
  a new one.
- Figures that change are tabular. Semibold for names and numbers.
- No word alone on a last line: the whole app wraps with `pretty`, headings
  with `balance` (`index.css`), so nothing needs a class for it. *Why: the
  owner asked for no orphans.*
- 44, 56 and 64px are Wrapped's alone; 88 and 112px are the yearly
  Wrapped's one big number per slide.

## Motion
- **Things settle, they never overshoot.** Springs are critically damped.
- **Quick in, slow out:** a press answers in 90ms and settles over 320ms.
  *Why: equal durations both ways feel rubbery.*
- Presses use the shared classes, never a hand-written `active:scale-*`:
  `.press` (wide buttons, cards: 0.98), `.press-chip` (small buttons, chips,
  swatches: 0.97), `.press-icon` (icon chips: 0.9), `.press-fade` (dims,
  beside the element's own `active:opacity-*` or `active:bg-*`),
  `.press-grab` (a slider thumb grows to 1.1, so the finger does not hide
  it). `npm run check` fails on `active:scale-*` outside `shared/ui`, and on
  a primitive's control with no press unless a `design-ok:` says why.
- Every tappable thing answers the moment the finger lands: text links and
  menu rows dim (`.press-fade`), cards and buttons shrink. `Segmented`
  options dim too; the thumb follows on release. A clickable
  element is a `<button>`; a pointer-only twin of a real control is a
  `<button tabIndex={-1} aria-hidden>`, never a clickable `<div>`.
- Curves by name, by role: `--ease-out` (arriving, settling), `--ease-exit`
  (leaving), `--ease-move` (moving in place), `--ease-sheet` (a surface from
  an edge), `--ease-settle` (a press letting go), `--ease-swipe` (finishing
  what a thumb started). In script the same names from `ui/motion.ts`:
  `EASE_OUT` as a string, `EASE_OUT_ARR` for Motion's `ease`. Never a
  hand-typed `cubic-bezier`, never `transition-all`; decoration's one-off
  curves are named together in index.css's token block.
- Durations by name, by role: `--press-in` 90ms, `--dur-instant` 100ms (a
  hover tint on a dense desktop list), `--dur-quick` 150ms (a colour or fade
  answering a hover or a pick), `--dur-base` 200ms (a control changing
  state), `--dur-slow` 300ms (a fill, a reveal, a sliding pill),
  `--press-out` 320ms, `--dur-morph` 420ms (one surface turning into
  another), `--dur-slower` 500ms (colour washing over a meter). Tailwind:
  `duration-base`; script: `DUR_BASE`. Never `duration-200` or an inline
  `'300ms'`; the design check flags both, and a real exception says why
  with `design-ok:`.
- Rows inside a card dim on press; they do not shrink. *Why: a row shrinking
  away from its card's edges reads as the list breaking.*
- Hover changes colour, never position. A theme change happens in one frame.
  A bar fills by revealing, not by its width.
- **A message waits to be read.** A toast's time stops while it is held,
  hovered, focused or the app is in the background. *Why: Undo is no use if it
  leaves while you reach for it.*
- Move with `transform`, `opacity` and `clip-path`; never animate `width`,
  `left` or `top`. A row opening its height (`Collapsible`, `Presence`) is
  the one exception. A drag writes the element's style, not React state.
  *Why: layout every frame drops frames on a phone.*
- What opens and closes (sheets, menus, popovers, dialogs, drawers) runs on
  transitions from `@starting-style`, not keyframes. *Why: closing half way
  then turns round from where it is instead of jumping to its first frame.*
- **What opens is seen leaving,** quicker than it came, still showing what it
  showed (`usePresent`, `useKept`), and stops taking presses the moment it
  starts to go. *Why: a thing gone in one frame reads as a glitch, and a
  press lost to a fading scrim reads as a dead button.*
- Leaving starts at once: `--ease-exit` is as quick off the mark as the
  curves that arrive. *Why: a slow start holds a thing at full strength just
  after the tap that sent it away.*
- **Reduce motion: nothing slides, grows or blurs.** The phone's setting
  reaches CSS through a `prefers-reduced-motion` rule beside each moving
  rule: a slide or blur becomes a short fade, a loop stops, a small shift
  happens in one frame. Spendr's switch cannot be a media query, so it marks
  `<html class="reduce-motion">` and finishes every CSS animation at once.
  Script reads `prefersReducedMotion()` (once per gesture) or
  `useReduceMotion()` (in render), never Motion's own hook, which only knows
  the phone; a Motion tree sits in `<MotionConfig reducedMotion>` fed by
  `useReduceMotion()`. Spinners keep turning. *Why per rule and not one
  global block: a global block would turn the sheet and page fades into cuts
  and reach the yearly Wrapped, which has reduced versions of its own.* A
  new animation that moves something ships with its reduce rule.
- **Waiting has three sizes, all in `ui`:** `LoadingScreen` for the whole
  screen (32px ring on the page ground; `booting` on the screens the app
  boots through, so the splash hands over once), `LoadingPane` for part of
  one (28px, in a box sized like what is coming), and `Spinner` beside words
  in a button or row (`size`, `tone`: `primary`, `white` on the accent,
  `current` to follow the text). An icon that turns, such as the sync
  arrows, is `Spin`. Never `animate-spin` by hand; the check fails it. When
  the shape of what is coming is known, a skeleton beats any spinner.
- **Escape closes the overlay on top,** through `useEscape(onClose,
  {enabled, capture, target})` rather than a keydown listener of its own.
  Modals listen in capture and stop the key so the drawer or page under
  them does not also close; drawers and panels step aside when
  `e.defaultPrevented` or a sheet is open. A listener that also reads
  arrows or Tab keeps its own, one listener per component.

## The yearly Wrapped
It follows a study of Spotify Wrapped's design language, in Spendr's own type
and art. *Why: the owner chose that look in December 2026; glows, gradients
and grain are allowed here, and only here (Ask Spendr’s light aside).*
- **One dark ground, one key colour a slide.** Every word on a slide is in
  its key: headline, figures, captions. White is only for the story's
  controls, the hint and a list's picked-out row; a headline is never white.
  Every key clears 4.5:1 on the ground (`yearTheme.test.ts`).
- **A field of heat at the edges, the middle left dark.** Six shapes (arcs,
  rings, blobs, fan, portal, stage) drawn in WebGL through the chapter's eight-colour
  ramp, with film grain (`year/fieldGl.ts`, `YearField.tsx`). Never the same
  shape on three slides in a row (a test checks). Without WebGL, the still
  CSS glow (`YearGlow.tsx`).
- **Chapters.** The money (coral), the habits (lime), who you were (lilac),
  Spendr's blue for the opening, the one line about the year, the plan and the
  close. Each opens with a short line of its own, three seconds long.
- **Each slide stays as long as it takes to read** (`YEAR_SLIDES` in
  `yearTheme.ts`). A counting number holds the clock until it is done;
  share comes in 1.8 seconds into a slide.
- **Motion:** lines rise 40px out of a light blur, 100ms apart, then hold
  still. Words under a figure fade in on their own, after it. The big number
  counts up over about two seconds, slow off the mark and quick through the
  middle, at most twice a story. No bounce.
- **A slide can be a scene,** not one still frame: the plan shows the year,
  then each move on its own, then the list, with the title morphing between
  them; the badges run on three rows at the field's slant, feathered at the
  edges. *Why: the owner found single still slides basic.*
- **Type:** semibold and set tight, never extrabold; the intro is a
  wordmark, the name small over a large Wrapped. Paragraphs wrap with
  `text-pretty` so no word is left alone on a line. *Why: the owner found
  the heavy weights thick.*
- **Words keep off the field's heat.** Lay a slide out round its field:
  text and art sit on the dark middle.
- **It ends on cards to share,** swiped side by side: the year, the
  personality, the top categories (`yearPicture.ts`). All three stand on
  Spendr's blue rings held still (the last slide itself uses a quieter
  version with the ring higher, the disc lower), with every word in
  white: figures one weight down from the slides and set tight. The words
  start under the ring and keep left of the bottom disc; the website sits at
  the foot. Hide amounts turns the amount into its share of what came in, or
  dots. *Why: the owner chose the last slide's background and white type in
  December 2026.*
- **The pop-up that says it is ready** (`YearReadyModal.tsx`) stands on the
  same picture as those cards, laid out the same way: under the ring, to the
  left, in white. *Why: the owner disliked it on a glow of gradients.*
- **No boxes behind the art or the words.** Glass art stands on the ground
  with its own shadow; lists are rows split by a faint hairline in the key;
  figures stand on their own. *Why: grey rounded tiles read as generated.*
- **Few words.** A chapter opener is one line. A plan move is its title;
  why and what it is worth are in the plan's sheet.
- **Music, one track a chapter** (`year/yearMusic.ts`, made in Lyria): the
  chapters crossfade, the new track rising faster than the old one falls,
  so there is never a quiet gap; a track picks up where it left off. A
  hold, a pause or a hidden tab hushes it; a quick tap does not. It starts
  on the first tap, as browsers require, and a switch beside pause turns it
  off for good.
- **On a computer,** next and back arrows sit beside the story.

## Words
- Sentence case, never all caps (only Wrapped's receipts and the PDF).
- No em dashes; the check enforces it.
- Short in tight spots: "vs last week", not "vs the week before".
- Plain words. Help lives in `src/features/help/lib/help.ts`, shared with the website.

## Kept true by
A rule nobody checks is a rule for a month. `npm run check` and the tests
hold these, and each says what to use instead:
- **Hand-made parts** (`scripts/checks/designcheck.mjs`): sheets, hairlines,
  spinners, chevrons, category tiles, segmented controls, presses, curves,
  durations, type sizes, corners, scrims, disabled opacities, white on the
  accent, a card inside a sheet, list rows, tags, text links, filled buttons,
  step dots, a shadow or a hand-mixed edge on a card, and errors that do not
  say what to do.
- **Neighbours match** (`dev/qa/even-heights.mjs`): every page is measured for
  things side by side, and rows of one list, that are not one height.
- **Every shared part is in the design system**
  (`designSystem/lib/components.test.ts`): a new file in `shared/ui` needs a
  line saying what it is for and a page that draws it.
- **Every screen is pictured** (`designSystem/lib/screens.test.ts`): a new
  route needs a line and a picture, taken with `npm run gallery`.

## Not settled yet
- Two token sets: `slate-*` with `dark:` pairs on the phone, `--d-*` on the
  computer.
- The computer has its own Segmented, search box, skeletons and `Dialog`
  beside `Sheet`.
- Escape is per overlay: two overlays open together each hear it. Sheet
  keeps its own stack; the rest rely on capture and `defaultPrevented`.
