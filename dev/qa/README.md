# Browser checks

Scripts that drive a real Chrome against the dev server, the way a person
would: they load data, tap through a feature at phone and computer sizes,
print a `PASS` or `FAIL` line per check, and leave screenshots in
`%TEMP%/spendr-qa-out` (or `QA_OUT`), outside the repo so no dev server
watches them.

They sign in with a fake session and sync to a **stand-in for Supabase** on
your machine, never the real cloud.

## Once

- Google Chrome installed. Set `CHROME` to its path if it isn't in the usual
  place.
- `npm ci --prefix dev/qa/standin`
- Most checks load the sample ledger from `dev/seed-sample-data.html`; the
  rest write their own data with `seed.mjs`.

## Running

Three terminals, from the repo root (Git Bash):

```bash
node dev/qa/standin/server.mjs
VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_ANON_KEY=anon npx vite --port 5190 --strictPort
node dev/qa/run.mjs                      # everything, one at a time: about 45 minutes
node dev/qa/run.mjs --jobs 2             # faster, less steady: see below
node dev/qa/run.mjs wishlist home-rail   # some
node dev/qa/wishlist.mjs                 # one, on its own
```

- Load the app once before running: a cold dev server can take longer than
  a check waits for its first page.
- `APP_PORT` (or `APP`, a whole address) points the checks at another server.
  Only ever one started with the stand-in's address, as above.
- `run.mjs` keeps checks that sign in to one lane, emptying the stand-in
  before each, since they share it. The rest run side by side with `--jobs`.
- Side by side is faster but not steadier: on 2026-10-13, `--jobs 3` failed
  9 of 16 checks that then passed one at a time, on timing alone. Rerun a
  failure on its own before believing it.
- Restart the dev server for a long run. One left up for hours stalled page
  loads and failed healthy checks.
- Some checks take a width or theme: `W=1100 THEME=dark node dev/qa/desktop-sweep.mjs`.

## The checks

| Check | What it covers |
|---|---|
| `phone-smoke` | The main screens, empty screens, pull to sync, Back on a cold page, What's New |
| `desktop-sweep` | Every desktop page: loads, no errors, nothing too wide, a title at the top (`W`, `THEME`) |
| `narrow-desktop` | At 1100 with the sidebar open, nothing wider than its page or cut off (`W`, `SIDEBAR`) |
| `even-heights` | Every page: things side by side, fields over buttons, and the rows of one list are one height (`W`, `THEME`, `ONLY=/a,/b`, `PART=1/2`). `ROWS=1` lists the rows it measured, and `SHEETS=1` also measures what each button opens. Not in the default run while it is slow: about a minute and a half in two parts |
| `worst-case` | Every page with the longest names and largest amounts that could really be typed: nothing past its panel, cut off, overlapping, or squeezed out of its table (`W`, `THEME`, `ONLY=/a,/b`, `PART=1/3`, `SHOTS=1`). `SHEETS=1` also presses the buttons on each page and checks what opens. Not in the default run while it is slow: about two minutes in three parts |
| `layout-shift` | Every page of a build on a slow phone connection with nothing cached: anything that moves without being asked, with what moved and from where (`DIST`, `HOW=load\|go\|press`, `W`, `ONLY`, `PART=1/3`, `LABEL`, `VIDEO=1`). `press` also presses each button on the page. Not in the default run |
| `first-draw` | Leaves each page and comes back, watching every frame: no grey lines, and the page is its full height from the first one (`W`, `DATA`, `PART`). Not in the default run |
| `readable-text` | Every word on every page against what is painted round it: nothing below 2.2:1 (`W`, `THEME`, `STYLE`, `ACCENT`, `DATA`, `DS=1` for the design system, `LEAST`, `PART`). Not in the default run |
| `interrupt` | Everything that opens, caught half way: closed while opening, opened again while closing, pressed over and over. It turns round from where it is, the page behind can be pressed at once, and it ends as the last press left it (`W`, `PART`, `ONLY=modal`) |
| `empty-ledger` | With no data, every page's skeleton gives way to its empty state |
| `tap-targets` | A list, not a pass or fail: anything under 32px a finger has to hit, with where to find it. Not in the default run |
| `phone-popups` | What covers a phone's screen and is not a sheet: the achievements guide, an account's QR code and quick log fit, take focus, and close on system Back; a closing sheet takes no taps; an amount changed after a split goes back to the split (`W`, 320 by default) |
| `back-guard` | System Back closes sheets, asks before losing a form, skips stale entries |
| `form-guards` | Every form asks before typed input is thrown away, and only then |
| `scroll-restore` | Back lands where you left a desktop page |
| `desktop-drawers` | A form's side panel keeps the page under it mounted |
| `desktop-settings` | Desktop Settings: overview, sticky nav, accent picker, Recently deleted (`W`, `THEME`) |
| `settings-phone` | The phone's Settings: what everybody sees, Recently deleted only while it holds something, the developer's page (`W`, `THEME`) |
| `year-ready` | The pop-up that says the year's Wrapped is ready: from December 26, once, never with What's New; the bell on January 1; its row and tile on Insights |
| `orphans` | Text that ends on a line of one word, counted with and without the app's wrapping rule |
| `insights-pages` | Net worth and Forecast: the figures on each page agree, the sum adds up, and Left to spend says the same everywhere (`PART=phone\|desktop`, `W`, `THEME`, `STYLE`) |
| `one-daily-amount` | Home and Forecast give one Left to spend, and Budget says when the money is tighter; an overdue card says so; a paid bill is no warning; milestones, badges and picked challenges (`PART=phone\|desktop`, `W`, `THEME`, `STYLE`) |
| `clearer-lists` | Recurring gives real dates, with suggestions below your own bills; Debts say what for and when; each day in Transactions says what it came to; Goals say what each needs a month; a day’s badges and milestones share a line; nothing cut, squeezed away or overlapping (`PART=phone\|desktop`, `W`, `THEME`, `STYLE`) |
| `live-sync` | Two devices: an expense on the phone reaches the laptop live |
| `backup` | A whole account through a backup file and back, every table and setting; a card that does not add up is asked about; a card far over its limit says so |
| `balances` | Two devices: every balance ends where the ledger says |
| `report-a-bug` | Report a bug from the phone; the developer's inbox on the computer |
| `year-wrapped` | The yearly Wrapped on phone and computer, light and dark; the plan shown in December and taken in January; the plan check in a monthly Wrapped |
| `year-wrapped-music` | The yearly Wrapped's music: starts on a tap, crossfades between chapters with no gap, survives fast Next and Back, pause and the switch |
| `year-line` | The one line on the yearly Wrapped: more kept, somewhere new with a long name, a trip, and none for a year with little in it; where it stands and what its share button sends (`PART=phone\|web`) |
| `design-system` | Every design-system page for the developer, phone and computer, light and dark; anyone else sent back |
| `gallery` | Not a check of one thing: a picture of every screen, phone and computer, in light, dark and Lights out, for the design system's Screens page (`npm run gallery`; `ON`, `LOOK`, `ONLY`, `PART=1/3`, `ACCENT`, `OUT`). Says so when a screen runs past the edge or logs an error. Not in the default run |
| `change-the-others` | Recategorising one row offers to move the others like it |
| `template-amount` | A template's amount can be changed on its confirm sheet |
| `installments` | An installment plan counts as one purchase everywhere |
| `pay-early` | Paying a card before its bills close: Pay early, Next statement, paid ahead covering the bill (`THEME`) |
| `account-bank` | A second account at a bank you already use, added under the first, on both layouts (`THEME`; `LAYOUT` for `phone` or `desktop` alone) |
| `pay-for-month` | Installment months paid before they are billed: each off its own bill, picked under Paying for (`THEME`) |
| `wishlist` | The wishlist on the phone and computer: add, wait, decide, buy |
| `recurring-transfers` | Recurring transfers on the phone and computer, light and dark: the reminder's link opens the check sheet, move with a changed amount, skip, the form's From and To, the Transfers tab and To move panel, the bell (`THEME`) |
| `polish-pass` | The December 2026 polish pass: Home's figure fits at 360, an over-limit card says "over", a sheet caught mid-rise turns round, 36px tabs, desktop text selection, a palette that opens without animating (`THEME`) |
| `pinned-top` | A page's pinned header is clear at rest, even with the window left moved as the iPhone keyboard leaves it, and frosts once scrolled |
| `reduced-motion` | Reduce motion both ways, the phone's setting and the switch: a sheet opens without rising, the monthly Wrapped's slides arrive without moving; a run with neither sees both move (`MODES`) |
| `home-wallet` | The computer's net worth card ends level with the cards beside it, at eight widths, and its switch |
| `left-to-spend` | Left to spend on Home and the plan for a payday: pay that came in is offered a plan once, half of a card, savings and a line of your own each move the number, saving logs nothing, the breakdown adds up, and after that spending lowers it while paying the card, the savings or the bill does not (`PART`, `W`, `THEME`, `STYLE`) |
| `month-over` | "Why November went ₱4,300 over" on Top expenses: past its usual or its limits it names the categories with a reason each, the figures add up to the title, nothing is cut, and an ordinary month or a longer range says nothing (`PART`, `W`, `THEME`, `STYLE`) |
| `home-rail` | Home's nine round buttons, in order, scrolling sideways |
| `first-visit-weight` | A signed-out first visit loads neither supabase-js nor dnd-kit; a stored session is still restored at once; links' names hold their visible words (Lighthouse's label check) |
| `getting-started` | The Getting started list in Notifications (not Home or Help), its panel and bell row on the computer, its help article |
| `log-from-note` | A note's "7 to log": what it offers and what it leaves alone, one by one, smart reading asked for once and sent only the unclear lines, the rows and balances, one Undo, never offered twice; all six looks. Needs the stand-in |
| `talk-to-log` | Hold the + and say it, or the microphone beside the box: every way in and out, the microphone off after each, nothing sent that should not be, refused, missing, silent, offline, used up; all six looks. Needs the stand-in; about five minutes, one recording runs its whole minute |
| `ask` | Ask Spendr with no account: what it answers by itself, its buttons and their Undo, the way in and back, the light at its foot (`PART=phone\|web`, `THEME`) |
| `ask-advice` | Advice from Ask Spendr, signed in: it asks before anything is sent, only totals go and none of the seeded names is in them, a number the AI made up is never shown, a follow-up, a button with its Undo, what it declines, a split of money that isn't here yet, and the switch in Preferences (`LOOK=` as for `ask-smart`). Needs the stand-in |
| `ask-limits` | How much Ask Spendr can take, and that it says so: a countdown and a note when the 60 seconds run out, a way to say the rest, a question that is too long kept whole, and nothing imagined offered as an entry. The clock is wound on, so it talks for 15 seconds; `talk-to-log` talks for the whole minute. Needs the stand-in |
| `ask-smart` | Ask Spendr signed in: a question it can't work out is sent only once smart reading is on, only the question goes, and asking aloud (`LOOK=phone-light\|phone-dark\|phone-out\|web-light\|web-dark\|web-out`). Needs the stand-in |
| `notes`, `note-order` | Folders, tags and search; opening a note doesn't reorder the list |
| `tidy` | Tidy entries: what it lists and what comes ticked, one entry left out from the sheet, the fix changes as many as the button said and no balance, one Undo puts back exactly what was there, "Leave it" is remembered, and one row, long names, a long list, a tidy ledger and an empty one (`PART=phone\|web`, `THEME=light\|dark\|black`) |
| `week` | The weekly summary: on the bell once from nine on Monday, a day later when pay comes in, what it says of a dear, a cheap and an ordinary week, Try it and how it went the Monday after, Not this week, and the switch that turns it off (`PART=phone\|web`, `THEME=light\|dark\|black`) |
| `tags` | Tags and trips: # in Description on the forms, picking several rows, Budget's trips and a tag's page (rename, delete, Undo, past ones), search, the filter, Insights by tag, quick log's #, and the computer (`PART=form\|quick\|pick\|page\|insights\|web`, all by default; `THEME`) |
| `chart-ranges` | The balance, net worth and forecast charts glide between ranges instead of redrawing, and go straight there with Reduce motion (`W`; `STILL=0` or `1` for one half) |
| `trend-phone`, `trend-desktop` | Insights' Trend: lines on and off, ranges, its settings |
| `bill-calendar` | Recurring's calendar: each bill's logo on its day, a tick only where a charge was made, a late one in red; the figure is the bills left and follows the month; a picked day lists only its own; nothing under the calendar moves from month to month, six weeks or five; Now comes back; nothing off the edge (`PART=phone\|desktop`, `W`, `THEME`, `STYLE`) |
| `menus` | The small menus on the phone: Add opens above its button and inside the screen, closes on a press outside, on Back and on a pick; a folder held keeps its menu after the release; Recurring's + asks bill, income or transfer; custom dates pick either way round (`W`) |
| `zoom-back` | Back from a page an Insights card opened: the card is there again, and the browser's transition ended on a copy of it (`OLD=1` for a browser without view transitions) |
| `cash-flow-chart`, `cash-flow-report` | The cash flow chart's labels; hovering and opening its bands |
| `export-xlsx` | The spreadsheet export and what's in it |
| `spending-dialogs-wrapped` | 1.0.1's fixes: Spending's columns, dialog buttons, Wrapped's share icon |
| `csp` | The production build under `vercel.json`'s headers: no Content Security Policy refusals. Needs `npm run build` first; not in the default run |
| `app-update` | A new version put out while Spendr is open: it comes in by itself on opening and on coming back, waits for a touch, a form or a menu, never loads twice, and still opens with no connection. Needs `npm run build` first (`DIST=<folder>`); not in the default run |
| `website` | The website's features page and home. Needs the site on :4325 (`cd site && npm run dev -- --port 4325`); not in the default run |

## The parts they share

- `harness.mjs` opens Chrome (`SLOW=2` waits twice as long for everything, on
  a busy computer), and deletes the profile it made when it closes, along with
  any over two hours old left by a check that was stopped; `seed.mjs` writes a small ledger, and
  `worst-data.mjs` and `state-data.mjs` lay another over it: the longest
  words and largest amounts, nothing at all, one of each, two years of use.
  `dev/seed-sample-data.html` has a button for each, to look by hand.
- `walk.mjs` opens every page in turn for the checks that look at all of
  them. Its switches work on each: `W`, `THEME`, `STYLE=clean`,
  `ACCENT=737373`, `DATA=worst|empty|one|many|sample`, `TEXT=200` (large
  text), `ONLY=/a,/b`, `PART=1/3`, `SHOTS=1`, `DS=1`.
- `serve.mjs` serves a finished build, for what a dev server is too slow to
  measure.

## Keeping them current

Every check in the default run passed on 2026-10-13 (1.0.1), along with
`csp` and `website`. When one fails, look at whether the app or the check is
out of date before fixing either: most failures so far were checks written
for an older screen, or waiting a fixed time for a page that was still
compiling. Prefer `s.until(...)` over a fixed `sleep`.

## Writing one

Copy the nearest check. The harness gives you:

- `session()`: a headless Chrome with a throwaway profile, on a free port.
- `s.goto`, `s.evaluate` (a string of page JS), `s.until`, `s.clickText`,
  `s.shot('name.png')`, `s.consoleLog`.
- `s.check(name, ok, detail)` prints the line; `s.close()` prints the tally
  and fails the run if anything failed.
- Signing in: a fake session in `localStorage['sb-localhost-auth-token']`,
  then answer the first-sync question (see `wishlist.mjs`).

Traps:

- `evaluate` takes a template string, so a regex in it needs its backslashes
  doubled: `/\\d+/`, not `/\d+/`.
- A badge earned on first load celebrates over the page; dismiss it with
  "Back to Home" before tapping what's underneath.
- `innerText` skips sections still under `content-visibility`; use
  `textContent`.
- `element.focus()` fires no focus event in headless Chrome until
  `Emulation.setFocusEmulationEnabled` is on.
- Don't time gestures with real sleeps; timers in a background tab run late.
- Don't write files under `src/` while checks run: Vite reloads every open
  page.
