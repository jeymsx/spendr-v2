# Contributing to Spendr

Spendr is a small app with two daily users, so simple UX wins over more
features. These are the rules the code already follows. Read
[ARCHITECTURE.md](ARCHITECTURE.md) for how it fits together and
[DESIGN.md](DESIGN.md) before touching UI.

## Setup

```bash
npm ci
cp .env.example .env    # optional: leave it blank to run without sync
npm run dev             # http://localhost:5173
```

Node 22 or newer. See the [README](README.md#getting-started) for Supabase.

## Code

- **TypeScript, strict.** `strict` is on in `tsconfig.json`, and new code is
  `.ts` or `.tsx`. No `any`, except at a documented boundary (an untyped
  library, a raw Supabase row before it is mapped), with the reason in a
  comment on that line. `@typescript-eslint/no-explicit-any` is an error.
- **Comments explain why,** in plain sentences, above the code they're about.
- **Tests sit beside the file they test** (`thing.test.ts`).
- **Imports that leave their folder use `@/`,** which is `src/`
  (`@/db/db`, not `../../db/db`). A file in the same folder stays `./thing`.
- **A hook or context gets its own module.** A hook exported beside
  components breaks Fast Refresh.
- **Name logic modules apart from components.** Windows paths are
  case-insensitive: `trend.js` once shadowed `Trend.jsx`.
- **Never write `balance` directly.** It is worked out from the ledger
  (`src/db/balances`).
- **StrictMode runs effects twice in dev.** A cleanup that flips module
  state breaks things only in dev.
- **Formatting:** `.editorconfig` and Prettier (`npm run format:check`).
  The repo has not been run through Prettier yet; do not reformat files you
  are not otherwise changing.

## UI

- **Use the design system.** Primitives from `src/shared/ui` (Button,
  Sheet, Field, Card and the rest), named tokens, and the shared motion in
  `src/shared/ui/motion`. The rules and their reasons are in [DESIGN.md](DESIGN.md); the
  live components are at `/design-system` in any dev server. A rule the
  system lacks gets added there first. `npm run check` flags hand-rolled
  versions, and the tests fail for a part or a page the design system does
  not know about (`designSystem/lib/components.ts` and `screens.ts`).
- **Both layouts, always.** The phone page in `src/features/<feature>/components`, and the
  computer's route in `src/app/desktop/WebApp` (its own page, or the phone's page in
  `PhonePage` or `RouteDrawer`). The phone must not change for the
  computer's sake: see `src/app/desktop/CLAUDE.md`.
- **Lists are cards:** a heading, then one card with hairline-separated rows.
- **Motion:** smooth, no bounce, no glows or gradients.
- **Check it in a real browser** at phone (393px) and desktop (1440px)
  widths, light and dark. Add a browser check in `dev/qa` for a new feature.

## Words people read

- Sentence case, no all caps.
- No em dashes. `npm run check` enforces this.
- Short: "vs last week", not "vs the week before".
- Help centre articles live in `src/features/help/lib/help` and are shared with the
  website, so keep them true when behaviour changes.

## Checks

Run these before you ask for a review. CI runs the same ones.

| Command | What it proves |
|---|---|
| `npm run typecheck` | `tsc` passes, strict, over the app and the Vite config |
| `npm run check` | The type check, then the AST checks: unbound names, use before declaration, hooks after an early return, broken imports, hand-rolled UI, em dashes |
| `npm run design` | The design check on its own (part of `check`) |
| `npm run gallery` | Takes the design system's pictures of every screen again (needs a dev server: `APP_PORT=5190 npm run gallery`) |
| `npm run lint` | ESLint, with no new errors; it also keeps imports in one order (`npx eslint --fix` sorts them) |
| `npm test` | The Vitest suite |
| `npm run build` | The production build |
| `npm run format:check` | What Prettier would change (not yet gating) |

`check`, `test` and `build` take turns, two at a time across every copy of the
repo on the computer (`scripts/turn.mjs`). One that says it is waiting is not
stuck: it goes ahead after five minutes at most. A test run that names its files
does not wait, and `SPENDR_TURNS=0` runs anything at once.

A green `npm run build` proves nothing on its own: esbuild compiles each
module alone, and five ReferenceErrors have shipped past one. Run `check`.

### Browser checks

`dev/qa` drives a real Chrome against the dev server at phone and computer
sizes, signed in to a local stand-in for Supabase, never the real cloud.
Setup and the list of checks are in [dev/qa/README.md](dev/qa/README.md).
Run the ones near your change, one at a time, on a fresh dev server.

## Commits

One topic per commit. The subject is `Area: sentence`, in sentence case,
saying what is now true:

```text
Sync: one 3,160-line file becomes fourteen modules behind the same door
Toast: it moves only opacity and position, on the ease-out curve
Docs: press and curve rules move from "to settle" to Motion
```

A release commit is `X.Y.Z: short summary`. No attribution lines
(`Co-Authored-By` and the like).

## Branches and pushing

- Work on a branch. Merge to `main` fast-forward.
- **Never push until the owner says so.** A push to `main` deploys, so a
  push is a release. Commit locally; work is batched so people get one
  update, not five in a day.
- Open a pull request with the template filled in: phone and desktop
  screenshots, the checks you ran, and whether a migration or a version bump
  is needed.

## Versions

Semantic versioning, from 1.0.0. The version lives in `package.json` and is
bumped **once per push**, by the biggest change since the last one:

| Bump | When |
|---|---|
| MAJOR | People have to relearn something, a feature goes away, or a migration must run before the app works |
| MINOR | Anything new a person can see or use |
| PATCH | Fixes and polish only |

Each release updates What's New in `src/features/settings/lib/release` and moves the previous
release into `src/features/settings/lib/changelog`. The full steps are in
[docs/releasing.md](docs/releasing.md).

## Database changes

- New tables and columns go in `supabase/migrations/NNN_name.sql`, numbered
  after the last one, and safe to run twice.
- **The owner runs migrations** in the Supabase SQL editor. Don't apply them
  to the live project yourself. Say in the pull request which file needs
  running, and whether it must run before the push.
- **The app must keep working before a migration runs:** new tables sync
  through `optionalSync`, new columns go in `OPTIONAL_COLS`
  (`src/sync/columns`).
- A new synced table needs: a Dexie version (`src/db/db`), `SYNCED_TABLES`,
  `SMALL_TABLES` with row mappers, the pull, `REALTIME_TABLES`, backups
  (`src/features/backup/lib/backup`) and `clearLocalLedger`. `wishes` is a recent example.
  The SQL side is in `supabase/CLAUDE.md`.
- Never drop or rewrite a column that holds people's rows.
