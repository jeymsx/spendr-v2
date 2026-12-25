# Spendr: notes for working on this repo

Spendr is a local-first personal finance PWA for the Philippines (React 18,
Vite, Tailwind 4, Dexie, Supabase). It has a phone layout and a computer
layout. The owner and their brother use it daily; simple UX wins over more
features.

Read [docs/architecture.md](docs/architecture.md) for how it fits together,
and [docs/releasing.md](docs/releasing.md) before any push.

## Commands

```bash
npm run dev      # Vite on :5173 (the owner keeps their own server on :5174)
npm run check    # types + AST checks; run it, a green build proves nothing
npm test         # vitest
npm run lint
npm run build
```

`check`, `test` and `build` wait their turn, two at a time on this computer: use
them rather than `npx vitest run` or `npx vite build` for a whole run, and give
them time instead of starting another. `npm test -- <file>` does not wait. Save
a long run's output to a file and read that, rather than running it again to see
a different part.

## Pushing and versions

- **Never push until the owner says so.** Commit locally; a push deploys.
- **Every push bumps the version** in `package.json`, once, by semantic
  versioning: MAJOR (relearn / removed / migration must run first), MINOR
  (anything new), PATCH (fixes only). Update What's New in
  `src/features/settings/lib/release.ts` and move the last release into `src/features/settings/lib/changelog.ts`.
  Steps in [docs/releasing.md](docs/releasing.md).
- Work on a branch, merge to `main` fast-forward, then push both.
- A second copy to work in: `node scripts/tools/worktree.mjs add <branch>`, and
  `remove <name>` when done. It shares the installed packages, so don't run
  `npm ci` in one, and never clear one with `git worktree remove` or `rm -rf`:
  they can follow the link and empty the real `node_modules`. `npm ci` or
  `npm install` in the main copy changes them all, so finish the others first.
- No attribution lines in commit messages.

## Database changes

- New tables and columns go in `supabase/migrations/NNN_name.sql`, numbered
  after the last one, safe to run twice.
- **The owner runs migrations** in the Supabase SQL editor. Don't apply them
  to the live project yourself; read-only queries are fine when asked.
- The app must keep working before a migration runs: new tables sync through
  `optionalSync`, new columns go in `OPTIONAL_COLS` (`src/sync/sync.ts`).
- A new synced table needs: Dexie version (`src/db/db.ts`), `SYNCED_TABLES`,
  `SMALL_TABLES` with row mappers, the pull, `REALTIME_TABLES`, backups
  (`src/features/backup/lib/backup.ts`) and `clearLocalLedger`. `wishes` is a recent example.
- Components read tables with `useTable` (`src/shared/hooks/useTable.ts`), not
  a live query: the rows are read once at start (`src/db/held.ts`; a new table
  is listed there) and shared, so copy before sorting.
- The SQL side of a new table is in `supabase/CLAUDE.md`.

## Writing UI

- Use the primitives in `src/shared/ui` (Button, Sheet, Field, Card ...).
  `npm run check` flags hand-rolled versions.
- Start from the design system: `DESIGN.md` for the rules, `/design-system`
  in the app (developer only, or any dev server) for the live components and
  values. New and changed code uses its primitives, named tokens and the
  shared motion in `shared/ui/motion.ts`; a rule it lacks gets added there first.
  Old code is not migrated just for tokens: it moves when a change touches it.
- The design system keeps itself true, and the tests fail when it is not:
  a new part in `shared/ui` needs a line in `designSystem/lib/components.ts`
  and a page there that draws it; a new route needs a line in
  `designSystem/lib/screens.ts` and a picture. **Before a release that
  changed how anything looks, run `npm run gallery`** (needs a dev server,
  `APP_PORT`), look at what changed in `src/assets/gallery`, and commit it.
- Every feature needs both layouts: the phone page in `src/features/<feature>/components`, and the
  computer's route in `src/app/desktop/WebApp.tsx` (its own page or the phone's page
  in `PhonePage` / `RouteDrawer`).
- Lists are cards: a heading, then one card with hairline-separated rows.
- Motion: smooth, no bounce, no glows or gradients.
- Check UI in a real browser at phone (393px) and desktop (1440px) widths,
  light and dark, before calling it done. The browser checks in `dev/qa`
  (see its README) do this and stay in the repo; add one for a new feature.

## Words people read

- Sentence case, no all caps, no em dashes (the check enforces dashes).
- Short: "vs last week", not "vs the week before".
- Help centre articles live in `src/features/help/lib/help.ts` and are shared with the
  website, so keep them true when behaviour changes.
- Notes stay out of What's New for now.

## Code style

- Comments explain why, in plain sentences, above the code they're about.
- `src` is strict TypeScript: give new functions typed parameters.
- An import that leaves its folder uses `@/` (`@/db/db`); one in the same
  folder stays `./thing`. Imports are kept in one order by lint.
- Tests sit beside the file they test (`thing.test.ts`).
- A hook exported next to components breaks Fast Refresh: give hooks and
  contexts their own module.

## Traps that have bitten before

- Windows paths are case-insensitive: `trend.ts` shadowed `Trend.tsx`. Name
  logic modules distinctly from components.
- React StrictMode runs effects twice in dev; a cleanup that flips module
  state breaks things only in dev.
- `src/app/desktop/pro.css` is unlayered, so it beats Tailwind utilities; put desktop
  defaults in `@layer components`.
- Leaving a page while a sheet or its question is open goes through
  `leaveThen` (`src/shared/lib/backGuard.ts`): the sheet holds a history step,
  and a plain `navigate` lands on that step or is undone by it.
- Never write `balance` directly; it's worked out from the ledger
  (`src/db/balances.ts`).
- Bash heredocs eat backslashes; write files with an editor tool instead.

## Where things are

| Need | Look in |
|---|---|
| A feature (logic, hooks, both layouts) | `src/features/<feature>`, see ARCHITECTURE.md |
| A phone page | `src/features/<feature>/components`, routes in `src/app/phone/App.tsx` |
| A desktop page | `src/features/<feature>/components/desktop`, routes in `src/app/desktop/WebApp.tsx` (see `src/app/desktop/CLAUDE.md`) |
| Shared UI, hooks and helpers | `src/shared/ui` (desktop ones in `ui/desktop`), `src/shared/hooks`, `src/shared/lib` (money in `lib/money`) |
| Sync | `src/sync/sync.ts`, `src/app/providers/SyncManager.tsx` |
| Notifications and push reminders | `src/features/notifications/lib/notifications.ts`, `src/features/notifications/lib/reminders.ts` |
| What's New | `src/features/settings/lib/release.ts`, `src/features/settings/lib/changelog.ts` |
| Help centre | `src/features/help/lib/help.ts` |
| Dev-only pages | `dev/` (see `dev/README.md`) |
| Browser checks | `dev/qa` (see `dev/qa/README.md`) |
| The website | `site/` (see `site/CLAUDE.md`) |
| The database and the edge function | `supabase/` (see `supabase/CLAUDE.md`) |
| Old design notes | `docs/plans/` (historical; the code wins) |
