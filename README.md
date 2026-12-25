<div align="center">
  <img src="public/icons/icon-512.png" alt="Spendr" width="64" height="64"/>
  <h1>Spendr</h1>
  <p>A personal finance app for the Philippines: log what you spend in seconds, see where it goes, and keep more of it. Works offline, installs like an app, and syncs across your devices.</p>
  <p><a href="https://spendr-v2.vercel.app">spendr-v2.vercel.app</a></p>
</div>

![Spendr on a phone and a computer](docs/images/spendr-main.png)

## What it does

- **Accounts the way you have them:** cash, GCash and Maya, banks, credit cards
  with their statements and due dates, loans and investments, in any currency.
- **Fast logging:** expense, income or transfer, or type "150 jollibee" into
  quick log. Spendr remembers which category a description goes under.
  Templates, splits, refunds and installment plans are built in.
- **Budgets:** monthly limits per category, with leftovers rolled over or
  moved into savings.
- **Bills and pay:** recurring bills with reminders, and a forecast of what's
  safe to spend until payday that learns when your pay comes in.
- **Saving:** goals funded by your real balances, a wishlist that makes you
  wait before you buy, and no-spend challenges.
- **Debts:** who owes you and whom you owe, with partial payments.
- **Insights:** spending by category, trends, net worth, and a monthly Wrapped.
- **Yours to keep:** works without a connection, backs up to a file, imports
  and exports CSV, locks with Face ID, and deletes your account from inside
  the app.

It has two layouts from one codebase: a phone layout that installs as a PWA,
and a computer layout with split views, side panels and a command palette.

## How it works, in one paragraph

Everything you log is saved on your device first, in IndexedDB. The app never
waits on the network to save, and runs fully offline. When you sign in, a sync
engine sends your changes to Supabase (Postgres with row-level security) and
pulls changes from your other devices, live over Realtime. Balances are worked
out from the ledger, never typed in. More in [ARCHITECTURE.md](ARCHITECTURE.md).

## Built with

- **TypeScript**, strict mode, checked by `tsc` in CI
- **React 18** and **React Router 7**, built by **Vite 6**
- **Tailwind CSS 4**, with Spendr's own design system (see [DESIGN.md](DESIGN.md))
- **Dexie 4** over IndexedDB, the source of truth on the device
- **Supabase**: Postgres, row-level security, Realtime and Broadcast, an edge
  function for push reminders
- **Motion** for animation, **Recharts** for charts, **Tiptap** for notes,
  **react-pdf** for reports
- **vite-plugin-pwa** (Workbox) for install and offline
- **Vitest** and Testing Library for tests, **ESLint** for lint

## Getting started

### Prerequisites

- Node.js 22 or newer (CI runs 22) and npm
- Optional: a Supabase project, for sign-in and sync

### Run it

```bash
npm ci
cp .env.example .env    # optional: leave it blank to run without sync
npm run dev             # http://localhost:5173
```

Without Supabase settings the app runs fully on the device, signed out. That
is a supported mode, not a broken one.

### Environment variables

Set these in `.env` (copied from `.env.example`). Both are public client
values; never put a service role key here.

| Name | What it is |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project's URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase project's anon (public) key |

### Supabase (for sign-in and sync)

1. Create a project, and copy its URL and anon key into `.env`.
2. Run every file in `supabase/migrations/`, in number order, in the SQL
   editor. Each one is safe to run twice.
3. Turn on Google under Authentication, then Providers.
4. For push reminders, deploy `supabase/functions/send-reminders` (its header
   lists the secrets it needs; `node scripts/vapid-keys.mjs` makes the keys).
5. For smart reading, deploy `supabase/functions/spendr-ai` with JWT
   verification off. Its header lists the two Cloudflare secrets it needs.
   Without it, everything else works and smart reading says it isn't available.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Starts Vite on port 5173 (copies the flag icons first, via `predev`) |
| `npm run build` | Builds the app into `dist/` (copies the flag icons first, via `prebuild`) |
| `npm run preview` | Serves the built `dist/` locally |
| `npm run check` | The type checker, then the AST checks: unbound names, use before declaration, hooks after an early return, broken imports, hand-rolled UI, em dashes in copy |
| `npm run typecheck` | `tsc` over the app and the Vite config, strict, no output |
| `npm test` | Runs the Vitest suite once |
| `npm run test:watch` | Runs Vitest in watch mode |
| `npm run lint` | ESLint over the repo |
| `npm run design` | The design check on its own (also part of `check`) |
| `npm run gallery` | Takes the design system's pictures of every screen again (needs a dev server: `APP_PORT=5190 npm run gallery`) |
| `npm run format` | Formats with Prettier |
| `npm run format:check` | Reports files Prettier would change, without changing them |

CI runs typecheck, check, lint, tests and the build on every pull request and
every push to `main` (`.github/workflows/ci.yml`); a branch with no pull request
can be run from the Actions tab. A green build alone proves nothing: run
`npm run check` too.

## Project structure

```text
src/
  app/          the shell: main, Shell, phone/ and desktop/ routes and layouts
  features/     one folder per feature (accounts, budget, insights, ...):
                components/ (desktop-only in components/desktop), hooks/, lib/
  shared/       what several features use: ui/ (the design system),
                components/, hooks/, providers/, lib/ (money in lib/money)
  db/           the local database (Dexie) and the writes to it
  sync/         the sync engine, Realtime, Broadcast, the Supabase client
  types/        shared types, including the row shapes
  assets/       logos read at build time
supabase/
  migrations/   numbered SQL, run by hand in order
  functions/    the push reminder function
site/           the landing page (Astro)
scripts/        checks/ (npm run check), tools/ (one-off code edits), build helpers
docs/           releases, reviews and old plans
dev/            dev-only pages and the browser checks in dev/qa
```

Imports that leave their folder use `@/` for `src/`. The layout and the
feature list are in [ARCHITECTURE.md](ARCHITECTURE.md#the-layout).

## Documentation

- [CONTRIBUTING.md](CONTRIBUTING.md): conventions, commits, checks and releases
- [ARCHITECTURE.md](ARCHITECTURE.md): data flow, sync, offline rules, the two layouts
- [DESIGN.md](DESIGN.md): the design rules, with the reason for each
- [docs/releasing.md](docs/releasing.md): versions and release steps
- [dev/qa/README.md](dev/qa/README.md): the browser checks

## Versions

Semantic versioning from 1.0.0: MAJOR for changes people have to relearn,
MINOR for anything new, PATCH for fixes. See
[docs/releasing.md](docs/releasing.md).

## License

© 2024–2026 James Sablay. All rights reserved.
