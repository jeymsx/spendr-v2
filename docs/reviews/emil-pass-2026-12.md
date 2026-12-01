# UI polish pass, December 2026

A read-through of `src/components`, `src/pages`, `src/web` and the CSS with
Emil Kowalski's skills: emil-design-eng, mobile-native, gestures,
improve-animations, animation-performance and break-ui (the review-animations
standards were read directly). Phone first, desktop second.

**Outcome (2026-12-01):** every high, medium and low finding is fixed on the
branch `polish/emil-pass`, with the owner's choices on the decisions below,
except these:

- **L6, wish names:** the form allows 60 and the database 200. Matching them
  needs a migration for a case that only a restore can produce, and rows
  already truncate it cleanly, so it is left.
- **M13, drawers opened by a route** (`ui/RouteDrawer`) still close in a
  frame: the route change unmounts them before an exit can play. Drawers
  opened in place (Add, a transaction) now leave over 150ms.
- **Goals past 100%:** the ring now goes round a second time, as Apple's
  activity rings do, with a shadow at the tip of the second lap. But goal
  funding hands a goal no more than its target (the rest of an account
  stays unassigned for the next goal), so no goal reaches it yet. Whether a
  goal should count surplus in its accounts is the owner's call.

Checked by `npm run check`, `npm run lint`, `npm test` and the browser check
`dev/qa/polish-pass.mjs` (light and dark, 393, 360 and 1440).

- **Severity:** high = a daily user feels it or it does the wrong thing;
  medium = noticeably off; low = polish.
- **Phone changes?** says whether the 393px phone would look or move
  differently, since the desktop renders the phone's own pages.
- Every finding was re-read at its file:line. Break-ui findings were reasoned
  from the code, not yet seen in a browser.

## What is already right

Worth saying first, because most of the app is in good shape:

- One reduce-motion system for the phone setting and Spendr's own switch
  (`index.css:66`, `ui/motion.js`), reaching CSS and script alike.
- Sheet drag (`ui/useSheetDrag.js`) and swipe rows (`ui/SwipeRow.jsx`) follow
  the finger 1:1, dismiss on distance or flick speed, rubber-band at the
  edges, capture the pointer and hand off to a zero-bounce spring that keeps
  the release velocity. This is the gestures skill's checklist, done.
- Press feedback on the primitives is asymmetric (90ms in, 320ms out), uses
  `scale` so it composes, and never fires on disabled buttons.
- Inputs are 16px (no iOS zoom), tap highlight is off, `hover:` utilities are
  gated by Tailwind v4, `theme-color` follows the theme, safe areas are
  handled on the sheet and the shell.
- Transaction rows, people, bills, wishes and budget rows already survive long
  names: `min-w-0` text, `shrink-0` amounts, amounts never truncated.

## High

| # | Where | What is wrong | Fix | Phone changes? |
|---|---|---|---|---|
| H1 | `components/SwipeConfirm.jsx:108-140` | A plain tap can confirm. `begin()` jumps the knob to the finger and `end()` judges that position, so tapping the right quarter of the pill deletes, pays or posts with no swipe. The comment says a tap does nothing. | Keep the knob's position in a ref, note where the finger landed, and confirm only after it travelled past the threshold from there. | No |
| H2 | `components/ui/DetailRow.jsx:58,72` with `TxDetailSheet.jsx:576` | A loan payment row's label is "To {account name}" and cannot shrink; the value (an amount) truncates. "To BPI Family Savings Payroll Account (Joint)" leaves "₱…" at 393px. | Label shrinks and truncates; an amount value never truncates. Text values get a wrap option (fixes the one-line Description too). | Only with long names |
| H3 | `pages/accounts/ListCard.jsx:72-74,200,217` | Over the limit, a credit card reads "-₱5.0K left" and "100% of ₱50.0K used" (the label uses the clamped bar value). With no limit set: "0% of ₱0.00 used". | Over: "₱5.0K over". Clamp only the bar's width. Hide the limit line when there is no limit. | Only in those states |
| H4 | `pages/Dashboard.jsx:560-565` | The net worth figure is 36px, nowrap, full until ₱1B, inside a clipped card: ₱12,345,678.90 is cut mid-glyph at 360px, ₱1.2M at 320px. | Fit the font to the card (clamp or a container query), or switch to the compact form earlier on narrow cards. | Only for big figures |
| H5 | `index.css:1982-1989` | `user-select: none` on every element, desktop included. Nobody can copy a note, a help article, a reference number or an amount from the desktop table. | Keep controls unselectable; let content opt in (`select-text` on notes, help articles, descriptions, detail values), and give `html.web` text back. arkitektr's rule: "only content selects". | Only where text opts in |
| H6 | `web/CommandPalette.jsx:226`, `web/pro.css:645` | The palette plays the popover entrance on every Ctrl+K or `/`. It is the most-used keyboard surface; Emil's rule is no animation at that frequency. | Give it `animation: none` (or a 100ms fade). | No (desktop) |
| H7 | `web/ui/Popover.jsx:44`, used by Transactions' date and account filters and `ui/DateInput.jsx:62` | Only menus take focus when opened. Dialog popovers are portalled to the end of `<body>`, so Tab from the trigger skips past them: keyboard users cannot reach the filters. | Focus the first control in dialog popovers too, keep Tab inside, return focus to the trigger on close. | No (desktop) |

## Medium

| # | Where | What is wrong | Fix | Phone changes? |
|---|---|---|---|---|
| M1 | `index.css:1496-1500`, `ui/Sheet.jsx:440` | Sheets open and close with keyframes, which restart from zero. Tap the scrim while a sheet is still rising and it jumps to fully open before sliding out; reopen while it is leaving and it jumps off screen first. | Move enter and exit to transitions (`@starting-style` for the entry), so a sheet reverses from wherever it is. Same curve and timing. Desktop's centred modal keeps its own entrance. | Only when interrupted |
| M2 | `index.css:147` (`body` transition) | Switching light and dark fades the page ground over 300ms while every card switches instantly, so for a moment it is half light, half dark. | Switch every colour in one frame (no transition while the theme changes), as arkitektr's `lib/theme-switch` does; optionally reveal the new look in a circle from the tap. | Yes, the theme switch |
| M3 | `components/SegTabs.jsx:38` | The Bills, Debts and Categories tabs overshoot (`cubic-bezier(0.34, 1.4, 0.64, 1)`), against the zero-bounce rule. Segments are about 28px tall, with no press state, and duplicate `ui/Segmented`. | Ease out over 200ms with no overshoot; 36px tall; or replace with `ui/Segmented`. | Yes, no overshoot |
| M4 | Press scales that snap: `transactions/QuickFilter.jsx:26`, `FilterSheet.jsx:123`, `AddExpense.jsx:782,795`, `RecurringForm.jsx:484`, `accounts/shared.jsx:77`, `goals/shared.jsx:244`, `AccountNew.jsx:545,651`, `Dashboard.jsx:528,544,669`, `CardStyle.jsx:546` | `active:scale-*` beside `transition-colors`: the transition does not cover `scale`, so the press jumps instead of easing. The Transactions chips and Home's eye are touched daily. | Use the shared `.press` class (quick in, slow out) instead of hand-rolled press classes. | Press motion only |
| M5 | `ui/IconButton.jsx:89-94`, `ui/InfoButton.jsx:66` | IconButton is 32 or 36px and InfoButton 28px, with no larger hit area. `.hit-slop` exists (`index.css:1864`) but the primitives do not use it. | Give each size an invisible hit area to 44px inside the primitive (a positioned class in `@layer components`, so a caller's `absolute` still wins). | No |
| M6 | Small remove buttons beside amount inputs: `DivideScreen.jsx:266`, `PeopleSplit.jsx:205` (28px), `onboarding/StepAccounts.jsx:122` (24px); `transactions/QuickFilter.jsx:25` chips (32px) | A slip removes a split line; chips are under the 44px target. | Add `relative hit-slop`. The quick-filter on state also measures about 2.6:1 (`text-primary` on a 10% tint); use `seg-active` like Recurring. | No (chip colour slightly) |
| M7 | `components/SyncManager.jsx:83-99` | The sync pill mounts and unmounts in a frame (its `transition-all` never runs), sits over Home's bell and settings discs at z-400 and takes their taps for 3 to 8s, and on error shows the raw `err.message`. | `pointer-events-none`, fade in and out with `ui/Presence`, a friendly error line. | Yes |
| M8 | `ui/ProgressBar.jsx:82,96`, `accounts/ListCard.jsx:212`, `LimitMeter.jsx:119,131` | Bars grow with `transition-all` 500 to 700ms on `width` (and `left`): layout work every frame on Home, over the 300ms budget. | Reveal the fill with `clip-path: inset()` or `scaleX` from the left, about 300ms, ease-out. Rounded ends survive a clip-path reveal. | Subtly faster |
| M9 | `web/pro.css:641-646,678-681`, `web/ui/Popover.jsx:88` | Every desktop popover and menu scales from its centre, and still rises from -4px when it flips above its trigger. | Set the origin from where `place()` put it (top or bottom, start or end); flip the offset when above. Dialogs stay centred. | No (desktop) |
| M10 | `web/ui/Popover.jsx:57-64` (Add menu in the top bar) | Opens on the first hover with no intent delay, so moving across the top bar drops a menu over the page. | Wait about 120ms before opening; cancel on leave. | No (desktop) |
| M11 | `index.css:1584` with `web/WebLayout.jsx:56` | Every sidebar click replays a 220ms rise (`ease`, 6px) on the page. Desktop navigation is high-frequency. | On desktop: no animation, or a 120ms fade. | No (desktop) |
| M12 | `web/CommandPalette.jsx:72,224`, `web/ui/Drawer.jsx:22`, `web/ui/Dialog.jsx:16-30` | No focus trap: Tab walks into the page behind. Closing leaves focus on `<body>`. Pressing E opens the Add drawer without focusing the amount. | One shared `useFocusTrap`; restore focus to the trigger; autofocus a form's first field. | No (desktop) |
| M13 | `web/ui/Drawer.jsx:37` | Slides in over 220ms, disappears in a frame on close (scrim too). | A 150ms exit (faster than the entry), like `.sheet-panel-exit`. | No (desktop) |
| M14 | `web/NotificationsPopover.jsx:66,92`, `web/web.css:277` | The bell panel is hand-rolled: not portalled, focus not returned, no arrow keys, its own radius, colours and keyframe. | Rebuild on `Popover`. | No (desktop) |
| M15 | `web/pro.css:147,196` | Collapsing the sidebar animates `width`, so every chart and table reflows for 200ms; labels vanish on the first frame. | Fade the labels, drop the width transition (or move a transform). | No (desktop) |
| M16 | `web/ui/DataTable.jsx:121-127` | Sortable headers are `<th onClick>`: not focusable, no Enter or Space. | A `<button>` inside the header with a focus ring. | No (desktop) |
| M17 | `pages/Dashboard.jsx:621`, `ui/AmountHero.jsx:73-78` | Home's three tiles show full figures to ₱100K, which overrun an 83px column at 360px. AmountHero (confirm, detail, delete sheets) has no `nowrap`, so "-" can sit alone on a line above an overflowing ₱1,234,567.89. | Tiles: compact from ₱10K. AmountHero: `whitespace-nowrap` and a font that fits. | Only for big figures |

## Low

| # | Where | What is wrong | Fix | Phone changes? |
|---|---|---|---|---|
| L1 | `lib/currency.js:247-249` | The sign is chosen before rounding, so a float sum of -2.7e-17 prints "-₱0.00". | Round, then sign. | Rarely |
| L2 | `lib/currency.js:327` | ₱999,950 prints "₱1000.0K". | Step up to M when the rounded value reaches 1000. | Rarely |
| L3 | `pages/Budget.jsx:161,301` | Unrounded sums make an exactly-spent budget read "₱0.00 over". | Round when summing. | Rarely |
| L4 | `pages/debts/shared.jsx:55` | An emoji-first name ("🦊 Fox") makes the avatar "�F". | Initials by grapheme (`Array.from`). | Rarely |
| L5 | `pages/Goals.jsx:127-129` | "₱12.3M of ₱12.3M" truncates at 320px or 200% text: the amounts are what get cut. | Wrap, or show only the saved figure. | Only at 320px |
| L6 | `DebtFormSheet.jsx:190`, `WishForm.jsx:195` vs `037_wishes.sql:51` | The debt name has no length limit; the wish name allows 60 in the form, 200 in the database. | `maxLength={40}` on the name; match the wish limits. | No |
| L7 | `components/TxConfirmSheet.jsx:12,342`, `settings/Preferences.jsx:361`, `RecurringForm.jsx:556` | Three more switch copies; the row ones announce as "button", not "switch". | Use `ui/Switch` (or `role="switch" aria-checked` on the row). | No |
| L8 | `pages/Recurring.jsx:342-665` | `RecurringFormSheet` is imported nowhere (dead code with an unlabelled toggle). | Delete it. | No |
| L9 | `transition-all` in `CalendarView.jsx:211`, `Recurring.jsx:524`, `QuickAddSheet.jsx:131,146`, `PaymentSheet.jsx:139`, `CategoryForm.jsx:303,332,484`, `Categories.jsx:158`, `StepFilePicker.jsx:81`, `import/shared.jsx:213`, `Guide.jsx:109`, `QuickLogOverlay.jsx:543,578`, `CardStyle.jsx:328` | Animates whatever changes next, layout included. QuickLog's confirm disc trails the keyboard by 100ms on every resize. | Name the properties. | Subtle |
| L10 | `ui/Segmented.jsx:20` | The thumb slides on Tailwind's weak `ease-out`; no arrow-key movement in the radiogroup. | `var(--ease-out)`; left and right arrows move the choice. | Barely |
| L11 | `accounts/NewCardStyleStep.jsx:84,96,116` | Entrances of 450 to 500ms after a 300ms delay: buttons settle about 800ms after the step appears. | 220 to 250ms, stagger of 60ms or less. | Yes, quicker |
| L12 | `components/CardStyle.jsx:117` | The card turn overshoots (`1.28`) over 520ms, commented as deliberate. | Zero bounce, about 400ms, or record it as the one exception besides Wrapped. | Yes |
| L13 | `pages/Login.jsx:59,66`, `ImportWizard.jsx:115` | `min-h-screen` (100vh): Login in iOS Safari, before install, scrolls and sits off-centre. | `min-h-dvh`. | Safari only |
| L14 | `pages/accounts/QrSheets.jsx:174` | The QR lightbox pops in and out with no fade and no Escape. | `ui/Presence` fade, Escape closes. | Yes, a fade |
| L15 | `web/pro.css:939,1237,1273,1384` | Desktop cards lift 2px on raw `:hover`; it sticks after a tap on a touchscreen laptop or iPad. | Movement only under `(hover: hover) and (pointer: fine)`, or brighten instead of lifting. | No (desktop) |
| L16 | `web/WebSidebar.jsx:49` | A native `title` on every nav item, even with the label showing; in the collapsed rail it waits about a second on every item. | No title when expanded; a real tooltip when collapsed, instant after the first. | No (desktop) |
| L17 | `web/ui/controls.jsx:111-134`, `web/ui/charts.jsx:77...` | The search clear is a square with no focus ring (Chrome may draw its own ✕ too); charts remove the focus outline with nothing in its place. | Pill, ring, reset the native cancel button; ring on `:focus-visible`. | No (desktop) |
| L18 | `web/ui/Dialog.jsx:33,40` | Dialog and sheet-as-dialog enter differently; scrims pop on some, fade on others. | One modal entrance and one scrim fade. | No (desktop) |
| L19 | `web/WebTopBar.jsx:66,143` | The sync button goes 50% and not-allowed on every sync; the avatar has no hover or press. | `aria-disabled`; `d-btn` press. | No (desktop) |
| L20 | `index.html:5` | `maximum-scale=1, user-scalable=no` blocks pinch-zoom for people who need it. Inputs are already 16px, so it is no longer needed for focus zoom. | Decision below. | Pinch-zoom only |

## Decisions for you

1. **Pinch-zoom (L20).** Mobile-native says never disable zoom; arkitektr
   chose to keep the app from pinch-zooming because it zooms the whole
   interface. I would leave it as it is for a two-person app, unless you want
   it for accessibility.
2. **Text selection (H5).** On the phone, which content should be copyable:
   notes, help articles, transaction descriptions, detail-sheet values? I
   would say all four, and everything on desktop.
3. **Home's tiles (M17).** Compact from ₱10K everywhere, or only when the
   column is narrow? I would say everywhere; the exact figure is a tap away.
4. **Goals over 100%.** The ring and label stop at 100% even when you have
   saved three times the goal. Probably right for a goal.
5. **Card turn overshoot (L12).** Keep as a deliberate exception, or settle it.
6. **Navbar bottom padding.** `Navbar.jsx:246` uses a fixed 16px while
   `.pb-nav` assumes 5rem plus the home-indicator inset, so pages over-clear
   by about 34px on Face ID iPhones. You set this by hand in 1911a9d, so I
   have left it out unless you want it looked at.

## What a design system should settle

Found across the three reviews; these are the Spendr design-system page's
first chapters.

- **Press:** scales in use are 0.86, 0.90, 0.94, 0.95, 0.96, 0.97, 0.98 and
  0.99, plus about 42 controls that dim instead. Settle on three: buttons and
  chips 0.97, cards 0.985, icon chips 0.9; text links dim.
- **Durations:** 75, 90, 100, 120, 150, 160, 180, 200, 220, 240, 250, 300,
  320, 450, 500, 520 and 700ms. `ui/motion.js` names curves but no durations.
  Name presets with a use each (arkitektr's pop, rise, collapse, fill,
  release, quick).
- **Easing:** `ui/motion.js` has three curves, but components hand-type six
  more (`0.32,0.72,0,1` five times, `0.2,0.9,0.25,1` four, `0.2,0.7,0.3,1`
  three) and two overshoots. Only three files import the shared ones.
- **Radii:** the house rule says 24px cards, but `ui/Card` defaults to 16px
  (`2xl`), desktop popovers are 20px, the bell panel 16px, sheets 28px, the
  drawer 28px, `--d-r-xl` 30px, and arbitrary 8, 9, 18, 22, 24, 26px appear.
- **Two token sets:** the phone uses `slate-*` utilities with `dark:`
  variants; the desktop has `--d-*` tokens. Colours, scrims (four different
  ones), shadows and the focus ring have drifted between them. One set of role
  tokens (ground, surface, raised, line, ink, muted, scrim), swapped for dark,
  shared by both.
- **Disabled:** 0.4 on the phone, 0.5 on the desktop.
- **Duplicate primitives:** five switches, two segmented controls (plus
  desktop's), two search fields, two skeletons, two buttons, Dialog beside
  Sheet, three selected-chip styles, a text tick and an SVG tick.
- **Hover:** no written rule for which hovers may move things. Proposed:
  colour on any hover; movement never (arkitektr: "hover brightens").
- **Gradients:** desktop's skeleton shimmer is a gradient sweep, against the
  house rule.

## Borrowed from arkitektr

`arki-boards` already has the design system Spendr is about to write. What
carries over:

- **One `DESIGN.md`** of rules, each with its *why*, grown from the owner's
  corrections by `/learn-taste`. Spendr's rules live across CLAUDE.md,
  comments and memory today.
- **One tokens file** (`src/styles/tokens.css`, Tailwind `@theme`): colour
  roles, a type scale where each size carries its line-height and tracking,
  radii 14 / 22 / 28, depth as a 1px ring and a 2px shadow.
- **Named motion presets**, and a hidden `/design-system` page that reads its
  numbers from `lib/motion`, so the docs cannot drift from the code.
- **Rules worth adopting as written:** bars fill by revealing, never by
  width; hover never moves anything; theme changes in one frame; only content
  selects; `hit-44` on small controls; "every component, every state" and
  "layout never jumps" checklists.
