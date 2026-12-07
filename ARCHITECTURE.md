# Spendr architecture

How the app fits together: where data lives, how it moves between devices,
the rules that keep it right offline, and how one codebase draws two layouts.
The reasons for individual choices live in the code's comments; this file
says where to look and what must stay true.

The app is moving to TypeScript (strict). Paths below leave off the file
extension where a module is being converted, so they stay true either way.

## The big picture

```text
   phone layout (src/pages)       computer layout (src/web)
              \                     /
               shared logic: src/lib, src/hooks, src/db
                          |
                 Dexie (IndexedDB) on the device       <- source of truth here
                          |
            sync engine (src/lib/sync, SyncManager)
             push | pull | Realtime | Broadcast
                          |
               Supabase: Postgres + row-level security  <- copy other devices read
```

- `src/main` mounts the providers (theme, auth, toast, currency), the error
  boundary and the app lock, then `src/Shell`.
- `Shell` picks the layout: the phone app (`src/App`, eager) or the computer
  app (`src/web/WebApp`, lazy, so a phone never downloads it). Both sit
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
- **Reads:** pages subscribe to Dexie with live queries
  (`src/hooks/useLiveQuery`), so a write anywhere, including a pull from
  another device, redraws what shows it.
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
  (`src/lib/sync/deletes`), and the cloud's `deletions` table tells other
  devices to remove the row too.
- **Recently deleted is kept thirty days.** A deleted transaction, with
  everything that went with it (installments, split legs, refunds, debt
  changes), is one trash entry (`src/db/trash`). The trash syncs and is in
  backups. Putting one back is a new write that beats the tombstone.
- **The app works before its migration runs.** A new table syncs through
  `optionalSync` (`src/lib/sync/push`), and a new column is listed in
  `OPTIONAL_COLS` (`src/lib/sync/columns`), so a missing table or column is
  skipped with a note, not fatal. An update can ship before the owner runs
  its migration.
- **The first sync asks.** A device that already has data, signing in to an
  account that also has data, is asked whether to keep this device's data,
  the account's, or both (`src/lib/firstSync`, `FirstSyncSheet`). This exists
  because a fresh laptop once overwrote real balances.

## Sync

The engine is `src/lib/sync`: a front door that re-exports one module per
concern from `src/lib/sync/`. `src/components/SyncManager` decides when it
runs.

- **Push.** `src/lib/localChanges` hooks every synced table and reports a
  write that is the user's own (not a pull, not bookkeeping). SyncManager
  then pushes the tables that changed. Unsent rows carry `synced: 0`.
- **Pull.** Transactions pull by watermark: the cloud stamps `updated_at`,
  and each device asks for rows newer than the last one it saw
  (`src/lib/sync/watermarks`, `pullTxs`). Small tables (accounts,
  categories, bills, goals, wishes, notes and the rest) pull row by row
  (`pullSimple`).
- **When.** On sign-in (a full sync, `fullSync`), when the window gets focus
  or becomes visible, when the device comes back online, on pull to sync,
  and every 45 seconds while visible.
- **Realtime.** Supabase Realtime tells a device a table changed
  (`src/lib/realtime`), one channel per table so a table missing from the
  publication fails alone. A ledger change is applied from the event; any
  other table is a nudge to pull it. Every resubscribe does one catch-up pull.
- **Broadcast.** A new transaction is also sent device to device over a
  private per-user Broadcast channel (`src/lib/liveShare`). It is only a head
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

## Backup and restore

`src/lib/backup` writes and reads a JSON backup of every table that syncs
(transactions, accounts, categories, templates, recurring, debts, goals,
badges, challenges, trash, notes, note folders, wishes), plus a whitelist of
settings.

- `balances` is left out because it is derived; device-local `meta` is left
  out so a restore cannot overwrite this device's own state.
- A restore replaces, except badges, which merge: a badge is something that
  happened, and sync would put it straight back.
- The reader accepts any version up to `BACKUP_VERSION`, so old files still
  restore. A table that syncs belongs in the backup; there is no third kind.
- CSV import is `src/pages/ImportWizard`; reports (PDF and spreadsheet) are
  under Settings.

## Phone and computer

One set of data and logic, two presentations.

- **Phone:** pages in `src/pages`, routes in `src/App`, shell in
  `src/layouts/AppLayout`.
- **Computer:** `src/web`, routes in `src/web/WebApp`. A route renders one of
  three things: a desktop page of its own (`src/web/pages`, laid out by
  `src/web/ui/Page`); a phone page inside the desktop frame (`PhonePage`);
  or a phone form in a side panel over a page that stays mounted
  (`RouteDrawer`).
- **The phone must not change for the computer's sake.** Desktop work may
  add an export or an inert hook to phone files; how it looks on the
  computer goes in `src/web/web.css` or `src/web/pro.css`. See
  `src/web/CLAUDE.md`.
- **Layout choice:** `src/web/useViewMode`, overridable with
  `localStorage['spendr-view-mode']` (`auto`, `mobile`, `desktop`).
- **Shared UI:** `src/components/ui` holds the primitives (Button, Sheet,
  Field, Card and the rest) and the shared motion; `src/web/ui` holds the
  desktop's own. `npm run check` flags hand-rolled versions. Rules are in
  [DESIGN.md](DESIGN.md).

## Logic and words

- `src/lib`: domain rules, mostly pure functions with tests beside them
  (budgets, goals, forecast, recap, quick log, wishes, credit statements).
- `src/utils`: small helpers (dates, money input, installments, credit cycles).
- `src/hooks`, `src/context`: React glue. A hook or context gets its own
  module, so Fast Refresh keeps working.
- **Help centre:** `src/lib/help` (one file per topic in `src/lib/help/`),
  shared with the website in `site/`.
- **What's New and the changelog:** `src/lib/release` and
  `src/lib/changelog`. See [docs/releasing.md](docs/releasing.md).
- **Privacy policy and terms:** `src/lib/policy`.

## The website (`site/`)

A separate Astro project for the landing page. It reads the help centre from
`src/lib/help`, and its screenshots are captured from the real app by
`site/scripts/capture.mjs`.

## Proposed target layout

**Status: proposed.** This is the plan for the feature-based move that
follows the TypeScript conversion. The move itself may adjust it; once it
lands, this section becomes the description of what is.

### Goals

- A feature's logic, hooks, types and views sit together, so a change to
  wishes touches one folder.
- **Phone and computer share logic; only presentation splits.** A feature's
  `lib` and `hooks` serve both layouts. Its `components` hold the phone
  views and the views both layouts use, with desktop-only views in
  `components/desktop`.
- Dependencies point one way: `app` uses `features`, features use `shared`,
  `db`, `sync` and `types`. Nothing below a feature imports a feature.

### Folders

```text
src/
  app/                 shell, routing, providers
    main.tsx           mounts providers, error boundary, app lock
    Shell.tsx          picks the phone or computer layout
    phone/             phone routes (today's App) and AppLayout
    desktop/           desktop routes (today's WebApp), layout, sidebar,
                       top bar, command palette, PhonePage, RouteDrawer
    providers/         theme, auth, toast, currency contexts; SyncManager
  features/
    <feature>/
      components/      views; desktop-only views in components/desktop
      hooks/
      lib/             pure rules, tests beside them
      types/
      index.ts         the feature's public surface
  shared/
    ui/                design system primitives and motion (components/ui)
    ui/desktop/        the desktop's primitives (web/ui)
    hooks/             cross-feature hooks (back, keyboard, scroll lock)
    lib/               money, currency, dates, colour, platform helpers
  db/                  Dexie schema, versions and the writes
  sync/                the sync engine, Realtime, Broadcast, first sync
  types/               row shapes and shared types
```

### Features

Worked out from `src/pages`, `src/web/pages`, `src/lib` and
`src/components` as they are today.

| Feature | What moves in |
|---|---|
| `home` | Dashboard and its parts, WebHome, the standing note |
| `accounts` | Accounts, AccountDetail, AccountNew, AccountEdit, statement history, credit cards and cycles, loans, investments, account brands and card designs |
| `transactions` | Transactions list, detail and edit, Recently deleted, search, transfer fees and legs, dedupe |
| `logging` | AddExpense, AddInflow, Transfer, quick log and its parser, templates, the category guess, splits and people |
| `categories` | CategoryDetail, the category manager and form, PH categories |
| `budget` | Budget, settings budgets, budget levels, rollover |
| `insights` | Insights and its subpages, trend, net worth, cash flow, forecast and income streams |
| `goals` | Goals, GoalDetail, no-spend challenges |
| `debts` | Debts, person detail |
| `recurring` | Recurring, RecurringDetail, RecurringForm, bills, bill brands, reminders' schedule |
| `notes` | Notes, the editor, folders, filing |
| `wishlist` | Wishlist, WishForm, wishes |
| `achievements` | Achievements, badges, celebrations |
| `recap` | Monthly recap, the yearly Wrapped, year plan and personality, share cards |
| `notifications` | Notifications page and bell, nudges, push and reminders |
| `onboarding` | Onboarding, Getting started, install guide |
| `auth` | Login, the auth context's screens, delete account |
| `lock` | App lock, PIN pad, passkeys |
| `settings` | Settings pages that compose the others: preferences, profile, accent, rates, sync status |
| `backup` | Backup, restore, erase device |
| `import` | The CSV import wizard |
| `reports` | PDF and spreadsheet reports |
| `help` | Help centre pages and articles (still shared with `site/`) |
| `feedback` | Report a bug, crash log, the developer inbox |
| `design-system` | The developer-only design system page |

### Open points for the move

- Whether `logging` folds into `transactions`.
- Where currency and exchange rates live: `shared/lib` or a `currency`
  feature.
- `help` articles are read by `site/`, so their path is part of the
  website's build; move them with the import updated in the same commit.
- Each step should be a pure move (no edits beyond imports), checked by
  `npm run check` and the browser checks in `dev/qa`, so history stays
  readable with `git log --follow`.
