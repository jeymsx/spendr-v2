# Spendr architecture

How the app fits together: where data lives, how it moves between devices,
the rules that keep it right offline, and how one codebase draws two layouts.
The reasons for individual choices live in the code's comments; this file
says where to look and what must stay true.

The app is strict TypeScript. Paths below leave off the file extension.
How `src` is laid out is the last section, [The layout](#the-layout).

## The big picture

```text
   phone layout (src/app/phone)   computer layout (src/app/desktop)
              \                     /
     features (src/features): views for both, logic, hooks
               shared (src/shared), src/db
                          |
                 Dexie (IndexedDB) on the device       <- source of truth here
                          |
            sync engine (src/sync/sync, SyncManager)
             push | pull | Realtime | Broadcast
                          |
               Supabase: Postgres + row-level security  <- copy other devices read
```

- `src/app/main` mounts the providers (theme, auth, toast, currency), the error
  boundary and the app lock, then `src/app/Shell`.
- `Shell` picks the layout: the phone app (`src/app/phone/App`, eager) or the computer
  app (`src/app/desktop/WebApp`, lazy, so a phone never downloads it). Both sit
  inside the same providers, so Dexie, contexts and sync are shared.

## Local first

Everything a person logs is written to IndexedDB on their device first, through
Dexie (`src/db/db`). The app never waits on the network to save, and works
fully offline. Supabase is the copy other devices sync from, not the source of
truth for a device that is already set up.

- **Schema:** `src/db/db`, one `db.version(n)` per change. Row shapes are
  declared once in `src/types/rows`.
- **Writes:** `src/db/*` (transactions in `src/db/tx`, balances, trash, bills,
  wishes, accounts). Pages call these rather than writing tables directly.
- **Reads:** a component reads a table with `useTable`, `useTables` or
  `useRow` (`src/shared/hooks/useTable`), never with a live query of its own.
  `src/db/held` reads each table once, behind the splash, and keeps it live, so
  a page has its rows on its very first frame and a write anywhere, including
  a pull from another device, redraws what shows it. The rows are shared:
  copy before sorting or changing them (a dev server freezes them, so a slip
  throws). `useLiveQuery` is left for the two story pages, which do slow work
  of their own.
- **Without Supabase settings** the app runs signed out, on the device only.
  That is a supported mode: CI builds it with no secrets.

## Offline-first rules

These are the rules that have cost data when broken. Keep them.

- **Balances come from the ledger.** An account's balance is its opening plus
  its transactions (`src/db/balances`). Never write `balance` directly: the
  next reconcile undoes it.
- **A row has a stable `syncId`.** Newest `updatedAt` wins, and a row this
  device has not sent yet is never overwritten by a pull.
- **Deletes leave a tombstone.** A delete is queued for the server
  (`src/sync/deletes`), and the cloud's `deletions` table tells other
  devices to remove the row too.
- **Recently deleted is kept thirty days.** A deleted transaction, with
  everything that went with it (installments, split legs, refunds, debt
  changes), is one trash entry (`src/db/trash`). The trash syncs and is in
  backups. Putting one back is a new write that beats the tombstone.
- **The app works before its migration runs.** A new table syncs through
  `optionalSync` (`src/sync/push`), and a new column is listed in
  `OPTIONAL_COLS` (`src/sync/columns`), so a missing table or column is
  skipped with a note, not fatal. An update can ship before the owner runs
  its migration.
- **The first sync asks.** A device that already has data, signing in to an
  account that also has data, is asked whether to keep this device's data,
  the account's, or both (`src/sync/firstSync`, `FirstSyncSheet`). This exists
  because a fresh laptop once overwrote real balances.

## Sync

The engine is `src/sync/sync`: a front door that re-exports one module per
concern from the modules beside it in `src/sync/`. `src/app/providers/SyncManager` decides when it
runs.

- **Push.** `src/sync/localChanges` hooks every synced table and reports a
  write that is the user's own (not a pull, not bookkeeping). SyncManager
  then pushes the tables that changed. Unsent rows carry `synced: 0`.
- **Pull.** Transactions pull by watermark: the cloud stamps `updated_at`,
  and each device asks for rows newer than the last one it saw
  (`src/sync/watermarks`, `pullTxs`). Small tables (accounts,
  categories, bills, goals, wishes, notes and the rest) pull row by row
  (`pullSimple`).
- **When.** On sign-in (a full sync, `fullSync`), when the window gets focus
  or becomes visible, when the device comes back online, on pull to sync,
  and every 45 seconds while visible.
- **Realtime.** Supabase Realtime tells a device a table changed
  (`src/sync/realtime`), one channel per table so a table missing from the
  publication fails alone. A ledger change is applied from the event; any
  other table is a nudge to pull it. Every resubscribe does one catch-up pull.
- **Broadcast.** A new transaction is also sent device to device over a
  private per-user Broadcast channel (`src/sync/liveShare`). It is only a head
  start: the database still gets the row by the usual push.
- **Adding a synced table** touches: the Dexie version, `SYNCED_TABLES`,
  `SMALL_TABLES` with row mappers, the pull, `REALTIME_TABLES`, backups and
  `clearLocalLedger`. `wishes` is a recent example. The SQL side is in
  `supabase/CLAUDE.md`.

## The cloud (`supabase/`)

- **Migrations:** `supabase/migrations/NNN_name.sql`, numbered, safe to run
  twice. The owner runs them by hand in the Supabase SQL editor, in order.
- **Row-level security:** every table is "own rows only".
- **Realtime:** a table must be in the `supabase_realtime` publication to be
  heard (migration 030); the Broadcast channel's policies are migration 031.
- **Edge function:** `supabase/functions/send-reminders` sends push
  reminders on a schedule (pg_cron, see `020_push_reminders.sql`).
  `supabase/functions/spendr-ai` reads a note's lines or a recording, for
  somebody who has turned smart reading on (`043_ai_usage.sql`).

## Backup and restore

`src/features/backup/lib/backup` writes and reads a JSON backup of every table that syncs
(transactions, accounts, categories, templates, recurring, debts, goals,
badges, challenges, trash, notes, note folders, wishes), plus a whitelist of
settings.

- `balances` is left out because it is derived; device-local `meta` is left
  out so a restore cannot overwrite this device's own state.
- A restore replaces, except badges, which merge: a badge is something that
  happened, and sync would put it straight back.
- The reader accepts any version up to `BACKUP_VERSION`, so old files still
  restore. A table that syncs belongs in the backup; there is no third kind.
- CSV import is `src/features/import/components/ImportWizard`; reports (PDF and spreadsheet) are
  under Settings.

## Phone and computer

One set of data and logic, two presentations.

- **Phone:** pages in each feature's `components`, routes in `src/app/phone/App`, shell in
  `src/app/phone/AppLayout`.
- **Computer:** `src/app/desktop`, routes in `src/app/desktop/WebApp`. A route
  renders one of three things: a desktop page of its own (a feature's
  `components/desktop`, laid out by
  `src/shared/ui/desktop/Page`); a phone page inside the desktop frame (`PhonePage`);
  or a phone form in a side panel over a page that stays mounted
  (`RouteDrawer`).
- **The phone must not change for the computer's sake.** Desktop work may
  add an export or an inert hook to phone files; how it looks on the
  computer goes in `src/app/desktop/web.css` or `src/app/desktop/pro.css`. See
  `src/app/desktop/CLAUDE.md`.
- **Layout choice:** `src/shared/hooks/useViewMode`, overridable with
  `localStorage['spendr-view-mode']` (`auto`, `mobile`, `desktop`).
- **Shared UI:** `src/shared/ui` holds the primitives (Button, Sheet,
  Field, Card and the rest) and the shared motion; `src/shared/ui/desktop` holds the
  desktop's own. `npm run check` flags hand-rolled versions. Rules are in
  [DESIGN.md](DESIGN.md).

## Logic and words

- A feature's `lib`: domain rules, mostly pure functions with tests beside
  them (budgets, goals, forecast, recap, quick log, wishes, credit statements).
- `src/shared/lib`: helpers more than one feature uses (dates, colour,
  keyboard, platform, storage; money, currency and exchange rates in
  `shared/lib/money`).
- `hooks` and `src/shared/providers`: React glue. A hook or context gets its
  own module, so Fast Refresh keeps working.
- **Help centre:** `src/features/help/lib/help` (one file per topic in `src/features/help/lib/help/`),
  shared with the website in `site/`.
- **What's New and the changelog:** `src/features/settings/lib/release` and
  `src/features/settings/lib/changelog`. See [docs/releasing.md](docs/releasing.md).
- **Privacy policy and terms:** `src/features/settings/lib/policy`.

## The website (`site/`)

A separate Astro project for the landing page. It reads the help centre from
`src/features/help/lib/help`, and its screenshots are captured from the real app by
`site/scripts/capture.mjs`.

## The layout

`src` is laid out by feature. A feature's logic, hooks and views sit
together, so a change to wishes touches one folder.

- **Phone and computer share logic; only presentation splits.** A feature's
  `lib` and `hooks` serve both layouts. Its `components` hold the phone
  views and the views both layouts use; desktop-only views are in
  `components/desktop`.
- **Imports that leave their folder use `@/`** (`src/`): `@/db/db`,
  `@/features/wishlist/lib/wishes`. A file in the same folder stays
  `./thing`. Lint keeps imports in one order.
- **Which way dependencies point:** `app` uses features; features use
  `shared`, `db`, `sync` and `types`, and each other's modules by their full
  path. There are no barrel files: a feature is imported module by module,
  so a lazy page does not pull a whole feature into the first load. A few
  older links still point the other way (`db`, `sync` and three of the
  desktop primitives use some feature rules, such as transfer legs and
  installments, and a few settings views import `SyncManager`); they move when that code is next changed.

```text
src/
  app/                 the shell
    main.tsx           mounts providers, error boundary, app lock
    appUpdate.ts       brings in a new version by itself, when nothing would be lost
    Shell.tsx          picks the phone or computer layout
    index.css          the global stylesheet and its tokens
    phone/             phone routes (App), AppLayout, Navbar, pull to sync
    desktop/           desktop routes (WebApp), layout, sidebar, top bar,
                       command palette, PhonePage, RouteDrawer, web.css, pro.css
    providers/         SyncManager, FirstSyncSheet, FxContextSync
  features/<feature>/
    components/        views; desktop-only views in components/desktop
    hooks/
    lib/               rules, tests beside them
    types/             only where a feature has declarations of its own
  shared/
    ui/                design system primitives and motion
    ui/desktop/        the desktop's primitives
    components/        bigger pieces more than one feature uses (page header,
                       confirm sheets, currency picker, icons, glass art)
    hooks/             back, keyboard, scroll lock, live query, rates, view mode
    providers/         theme, auth, toast and currency contexts
    lib/               dates, colour, keyboard, platform, storage, glass
    lib/money/         money formatting, currency, exchange rates, money input
  db/                  Dexie schema, versions and the writes
  sync/                the sync engine, Realtime, Broadcast, first sync,
                       the Supabase client (loaded on first use, see supabase.ts)
  types/               row shapes and shared types
  assets/              logos read at build time
  dev/                 the standing note gallery (dev/standing-gallery.html)
```

### Features

| Feature | What is in it |
|---|---|
| `home` | Dashboard and its parts, WebHome, the standing note |
| `accounts` | Accounts, AccountDetail, AccountNew, AccountEdit, statement history, credit cards and cycles, loans, investments, account brands and card designs |
| `transactions` | Transactions list, detail and edit, Recently deleted, search, dedupe, flows, transfer fees and legs, installments |
| `tidy` | Tidy entries: which categories and names do not match the rest of the ledger (`lib/fixes.ts`), and fixing them together |
| `week` | The weekly summary: a week next to a usual one (`lib/weekLook.ts`), the morning the bell says it (`lib/weekTime.ts`), and what is being tried |
| `logging` | AddExpense, AddInflow, Transfer, the quick log and its parser, talking to it, the list of things to log, smart reading, templates, the category guess, splits and people |
| `categories` | CategoryDetail, the category manager and form, PH categories |
| `budget` | Budget, settings budgets, budget levels, rollover |
| `payday` | Left to spend, the figure Home leads with: the days until payday, what each card takes, the sum and its words, and the plan for a payday |
| `insights` | Insights and its subpages, trend, net worth, cash flow, forecast, income streams, and why a month went over (`lib/whyOver.ts`) |
| `goals` | Goals, GoalDetail |
| `debts` | Debts, person detail |
| `recurring` | Recurring, RecurringDetail, RecurringForm, bills, bill brands |
| `notes` | Notes, the editor, folders, filing |
| `wishlist` | Wishlist, WishForm, wishes |
| `achievements` | Achievements, badges, no-spend challenges, celebrations |
| `recap` | Monthly recap, the yearly Wrapped, year plan and personality, share cards |
| `notifications` | Notifications page, bell and popover, nudges, push and reminders |
| `onboarding` | Onboarding, Getting started, install guide |
| `auth` | Login, delete account |
| `lock` | App lock, PIN pad, passkeys |
| `settings` | Settings and the pages that compose the others: preferences, profile, accent, rates, sync status, What's New, the changelog, policy |
| `backup` | Backup, restore, erase device |
| `import` | The CSV import wizard |
| `reports` | PDF and spreadsheet reports |
| `help` | Help centre pages and articles (read by `site/` too) |
| `feedback` | Report a bug, crash log, the developer inbox |
| `designSystem` | The developer-only design system: rules, every shared part drawn live, and a picture of every screen (`lib/components.ts`, `lib/screens.ts`) |

### How it was decided

- `logging` stays its own feature rather than folding into `transactions`:
  writing a row and reading the ledger change for different reasons.
- Currency, exchange rates and money formatting are `shared/lib/money`, not
  a feature: nearly every feature formats money.
- No-spend challenges live with `achievements`, where their page is.
- The help articles moved with the website's imports changed in the same
  commit; `site/` resolves the app's `@/` through its own Astro and
  TypeScript config.
- The move was pure renames and import edits, so `git log --follow` keeps
  each file's history.
