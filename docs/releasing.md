# Versions and releases

Spendr uses semantic versioning, `MAJOR.MINOR.PATCH`, starting at **1.0.0**
for the public launch. Everything before that (0.x) was the beta.

The version lives in one place, `package.json`. The app reads it from there
(`src/features/settings/lib/release.ts`), so What's New, the changelog, the Settings footer,
bug reports and crash logs all agree.

## Which number goes up

Pick by the biggest change since the last push:

| Bump | When | Example |
|---|---|---|
| **MAJOR** (2.0.0) | People have to relearn something, a feature goes away, or a migration must run before the app works | A redesign of Home and navigation |
| **MINOR** (1.1.0) | Anything new a person can see or use | The wishlist, a new chart, a new setting |
| **PATCH** (1.0.1) | Fixes and polish only, nothing new | A wrong total, a layout glitch, clearer wording |

A MINOR resets PATCH to 0 (1.2.3 to 1.3.0), and a MAJOR resets both
(1.4.2 to 2.0.0).

## One version per push

Spendr deploys from `main` on every push, so a push is a release.

- **Don't push until the owner says so.** Work is committed locally and
  batched, so people get one update, not five in a day.
- **Bump once, at push time.** Commits between pushes share one version. If
  the batch has a feature, it's a MINOR; if it's only fixes, a PATCH.
- **Run migrations first.** If the batch adds a file to
  `supabase/migrations/`, the owner runs it in the Supabase SQL editor before
  the push.

## Release steps

1. `npm version X.Y.Z --no-git-tag-version` (updates `package.json` and the
   lockfile).
2. In `src/features/settings/lib/release.ts`, set `RELEASE_DATE` and write `RELEASE_NOTES`,
   following the copy rules below. Every release has at least one note, a
   PATCH included.
3. In `src/features/settings/lib/changelog.ts`, add the previous release's notes as a static
   entry under the current one (`release.test.ts` checks the order and the lengths).
4. If anything looks different, `npm run gallery` with a dev server running:
   it takes the design system's pictures again. Look at the ones that changed.
5. Check: `npm run check`, `npm test`, `npm run lint`, `npm run build`, and look
   at anything visual in a browser.
6. Commit as `X.Y.Z: short summary`, then push, and tag it:
   `git tag vX.Y.Z && git push origin main --tags`.

## Copy rules for release notes

- Only what a person would notice or use. Everything else is one last line,
  `SMALL_FIXES` ("Bug fixes and small improvements").
- Say what you can do or see now, not how it works or why it broke.
- A plain title that names the feature, five words at most: "Smoother
  charts", not "Charts that glide".
- One sentence, about 12 words and never over 16.
- A `kind` for each: `new`, `improved` or `fixed`.
- Four notes at most, plus the small fixes line.
- Sentence case, no em dashes (`npm run check` enforces the dashes).
- Notes stay out of What's New for now.
