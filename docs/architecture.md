> The fuller, current map is [ARCHITECTURE.md](../ARCHITECTURE.md) at the repo root.

# How Spendr is built

A short map of the moving parts. The reasons live next to the code, in the
comments, so this only says where to look.

## Local first

Everything a person logs is written to IndexedDB on their device first
(Dexie, `src/db/db.ts`). The app works offline and never waits on the
network to save. Supabase is the copy that other devices sync from.

- **Schema:** `src/db/db.ts`, one `db.version(n)` per change. Record shapes
  are declared once in `src/types/rows.d.ts`.
- **Writes:** `src/db/*.js` (transactions, balances, trash, bills, wishes).
  Pages call these rather than writing tables directly.
- **Balances are worked out, not stored by hand.** An account's balance is
  its opening plus its transactions (the arithmetic in
  `src/features/accounts/lib/balance.ts`, the writes in `src/db/balances.ts`).
  A card always opens at nothing: what it owed when it was added is a
  transaction. A direct balance
  write gets undone on the next reconcile.

## Sync (`src/sync/sync.ts`, `src/app/providers/SyncManager.tsx`)

- **Transactions** sync by a watermark: the cloud stamps `updated_at`, and
  each device pulls rows newer than the last one it saw.
- **Small tables** (accounts, categories, bills, goals, wishes and so on) sync
  row by row. Each row has a stable `syncId`; newest `updatedAt` wins, and a
  row this device hasn't sent yet is never overwritten by a pull.
- **Deletes** go through a tombstone log (`deletions`), so other devices
  remove the row too.
- **Live:** Supabase Realtime tells devices a table changed
  (`src/sync/realtime.ts`), and a new transaction is also sent device to device
  directly (`src/sync/liveShare.ts`).
- **First sync** on a device that already has data asks whether to keep this
  device's data, the account's, or both (`src/sync/firstSync.ts`).
- **Optional steps:** a table or column added by a migration that hasn't been
  run yet is skipped, not fatal (`optionalSync`, `OPTIONAL_COLS`), so an
  update can ship before its migration runs.

## The cloud (`supabase/`)

- **Migrations:** `supabase/migrations/NNN_name.sql`, numbered, run by hand
  in the Supabase SQL editor, in order. Each one is safe to run twice.
- **Row-level security:** every table is "own rows only".
- **Edge functions:** `supabase/functions/send-reminders` sends push reminders
  on a schedule (pg_cron, see `020_push_reminders.sql`).
  `supabase/functions/spendr-ai` reads a note's lines or a recording for smart
  logging, through Cloudflare Workers AI; it keeps nothing, and counts each
  person's day (`043_ai_usage.sql`).

## New versions

The service worker opens the app from the copy on the device and fetches a new
version behind it. `src/app/appUpdate.ts` looks for one on opening and on coming
back, and brings it in by itself when nothing would be lost. A feature with
something a reload would clear says so with `src/shared/lib/holdUpdate.ts`.

## Phone and computer

- **Phone:** pages in each feature's `src/features/<feature>/components`, routes in `src/app/phone/App.tsx`, shell in
  `src/app/phone/AppLayout.tsx`.
- **Computer:** `src/app/desktop`. Some pages are desktop pages of their own
  (a feature's `components/desktop`, laid out by `src/shared/ui/desktop/Page.tsx`); the rest reuse the
  phone's page inside the desktop frame (`PhonePage`, `RouteDrawer`). Routes
  are in `src/app/desktop/WebApp.tsx`.
- **Shared UI:** `src/shared/ui` holds the primitives (Button, Sheet,
  Field and the rest). `npm run check` flags hand-rolled versions of them.

## Logic

- `src/features/<feature>/lib`: domain rules, mostly pure functions with tests
  beside them (budgets, goals, forecast, recap, quick log, wishes, help centre
  text); `hooks/` beside it is the React glue.
- `src/shared`: what more than one feature uses: `ui`, `components`, `hooks`,
  `providers` (theme, auth, toast, currency) and `lib` (money, dates, colour,
  platform helpers).
- `src/sync`: the sync engine; `src/db`: Dexie and its writes.

## Words people read

- **Help centre:** `src/features/help/lib/help.ts`, shared with the website in `site/`.
- **What's New and the changelog:** `src/features/settings/lib/release.ts` and
  `src/features/settings/lib/changelog.ts`. See [releasing.md](releasing.md).
- **Privacy policy and terms:** `src/features/settings/lib/policy.ts`.

## The website (`site/`)

A separate Astro project for the landing page. It reads the help centre from
`src/features/help/lib/help.ts`, and its screenshots are captured from the real app by
`site/scripts/capture.mjs`.
