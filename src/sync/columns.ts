/** Reading Supabase's refusals: columns it does not have yet, and id conflicts. Part of sync/sync.ts. */

import { getSupabase } from './supabase'

/**
 * Columns that may not exist remotely yet, per table.
 *
 * `design` arrives with supabase/migrations/005_account_design.sql. The
 * problem is that pushTable sends EVERY account in one upsert and PostgREST
 * rejects the whole request if it names a column the table does not have - so
 * shipping the mapping before the migration ran would not have degraded
 * gracefully, it would have stopped accounts syncing altogether, for real
 * financial data.
 *
 * Rather than make the app depend on migration order, the push drops these
 * columns and retries once when the error says the column is unknown. The
 * result is that design syncs the moment the migration is applied and simply
 * stays on-device until then, with no flag to set and nothing to remember.
 */
/** Columns a table may not have yet, by table name. */
/* 011 adds sync_id to all six of these. It is listed as optional on every one
   because a phone running this build can meet a database that has not had 011
   applied, and losing the stable id must cost nothing more than staying on
   local_id for another sync - which is exactly where we already are. */
/* 023's four are here too. Until it runs, an investment's value updates still
   sync and still move its balance - they are ordinary rows - but another
   device counts them as income until the column arrives (unless they carry
   the description the app gives them, which features/transactions/lib/flows.ts also matches), and a
   salary pulled from the server reads as a bill. */
const OPTIONAL_COLS: Record<string, string[]> = {
  /* 033's opening_balance too. Until it runs, each device keeps the opening
     it worked out for itself (db/balances.ts), and the first push after it
     runs sends it (pullSimpleTable). */
  accounts: [
    'design',
    'custom_color',
    'interest_rate',
    'late_fee',
    'sync_id',
    'kind',
    'invested_start',
    'valued_at',
    'opening_balance',
    // 045. Until it runs, the bank stays on the device it was picked on, and the others read it off the name.
    'bank',
  ],
  /* 032's two. Until it runs, a category's carry-over setting stays on the
     device that made it: the budget page there still works, the others fall
     back to the setting for all categories. */
  /* 040's past_limits. Until it runs, what a limit used to be stays on the
     device that changed it, and another device measures past months against
     today's limit, as every device did before. */
  categories: ['sync_id', 'rollover', 'rollover_from', 'past_limits'],
  goals: ['sync_id'],
  /* created_at is declared in 003_schema.sql, so it should be there - but a
     live table can have drifted from the migrations, and this is the existing
     net for exactly that. If it is missing the push drops the column and
     retries instead of failing template sync outright. */
  templates: ['created_at', 'sync_id'],
  /* 009. Until it is run, a refund still nets correctly on another device -
     the amount is negative and every sum adds - it just loses the link back
     to what it refunded. Degraded, not wrong, which is the right trade for
     not blocking the ledger on a migration. */
  /* 018's three are here for the same reason: until the migration runs, a
     foreign-currency row still syncs and still nets correctly in its own
     account - it just loses the figure that was priced on the day, and the
     reader falls back to today's rate. */
  /* 019's two as well. Until it runs, a cross-currency transfer still syncs
     and still moves both balances correctly - the balances travel on the
     accounts - but another device reading the row sees one number for both
     ends, which is how every transfer read before 019. */
  transactions: [
    'refund_of',
    'split_id',
    'settles',
    'credit_sync_id',
    'recurring_sync_id',
    'recurring_prev_date',
    'currency',
    'base_amount',
    'base_currency',
    'to_amount',
    'to_currency',
    'adjust',
    'tags',
    'outside_limits',
  ],
  /* 041's tags and outside_limits. Until it runs, an entry's tags stay on the
     device that gave them. */
  /* 024's daily_nudge too. Until it runs, the check-in's time stays on the
     device it was set on. */
  user_preferences: [
    'theme',
    'budget_rollover',
    'daily_nudge',
    'forecast_settings',
    'forecast_floor',
    'trend_settings',
    'year_plan',
    'payday_plan',
    // 043. Until it runs, smart reading stays on the device it was turned on.
    'smart_logging',
  ],
  debts: ['source_tx_id', 'source_category', 'sync_id', 'archived_at'],
  /* 010. Until it runs, a shared bill still posts and still charges the
     right amount - it just stops opening the receivables on another
     device. */
  /* 032's due_day too. Until it runs, the day a bill falls on stays on the
     device that set it, and another device rolls it forward from the date
     alone, which is what it did before there was a day to remember. */
  /* 039's to_account and semi_days. Until it runs, a recurring transfer
     still syncs, and where it goes - and the two days of a twice-a-month
     item set to other than the 15th and the last - stay on the device that
     set them. */
  recurring: ['split', 'sync_id', 'type', 'due_day', 'to_account', 'semi_days'],
  /* 028. Until it runs, a note still syncs - its words, its pin, its bin -
     and stays filed and tagged only on the device that did it. */
  notes: ['tags', 'folder_sync_id'],
}

// PostgREST reports an unknown column as PGRST204 with a message naming it,
// and Postgres itself as 42703. Matching the text covers both and does not
// depend on which layer rejected it.
const UNKNOWN_COLUMN = /could not find the '.*' column|does not exist|42703|PGRST204/i

/** What Supabase refuses with, as far as this reads it: the message. */
export interface CloudError {
  message?: string
}

/**
 * The column a push was refused for, when the refusal names one.
 *
 *   PostgREST  "Could not find the 'adjust' column of 'transactions' in the schema cache"
 *   Postgres   'column "adjust" of relation "transactions" does not exist'
 *              'column transactions.adjust does not exist'
 */
export function unknownColumnOf(message: string | undefined | null): string | null {
  const m = String(message ?? '')
  const hit =
    /could not find the '([^']+)' column/i.exec(m) ??
    /column "([^"]+)"/i.exec(m) ??
    /column (?:\w+\.)?(\w+) does not exist/i.exec(m)
  return hit ? hit[1] : null
}

/**
 * What to leave out of the next attempt, after a push was refused for an
 * unknown column.
 *
 * ── Only the one it named ──
 *
 * The first version of this net dropped EVERY optional column at once. That
 * was harmless while the list only held columns the live database had long
 * since gained - but the moment one new column is added ahead of its
 * migration, one refusal took refund links, split ids, currencies and
 * sync_id down with it, on every row pushed until the migration ran. So:
 * the column the refusal names, if it is optional; the whole optional list
 * only when the message names nothing (the old net, for a message this
 * cannot read); and never a column the upsert matches on, because a push
 * without its conflict target is an INSERT that collides with the row it
 * meant to update.
 *
 * @param optional     the table's OPTIONAL_COLS
 * @param dropped      already left out on an earlier attempt
 * @param keep         the conflict target
 */
export function columnsToDrop(
  message: string,
  optional: string[],
  dropped: string[] = [],
  keep: string[] = [],
): string[] {
  const candidates = optional.filter(c => !dropped.includes(c) && !keep.includes(c))
  const named = unknownColumnOf(message)
  if (named) return candidates.includes(named) ? [named] : []
  return candidates
}

/**
 * Retry an upsert that was refused for an unknown column, leaving out one
 * missing column at a time until it goes through or there is nothing left
 * that may be dropped. Returns the last error, or null.
 *
 * @returns  `rows` is what the last attempt sent, without the columns it left out
 */
export async function upsertWithoutUnknown<R extends object>(
  table: string,
  rows: R[],
  opts: { onConflict: string; ignoreDuplicates?: boolean },
  firstError: CloudError,
): Promise<{ error: CloudError | null; dropped: string[]; rows: R[] }> {
  const optional = OPTIONAL_COLS[table] ?? []
  const keep = String(opts.onConflict ?? '')
    .split(',')
    .map(s => s.trim())
  let error: CloudError | null = firstError
  let current = rows
  const dropped: string[] = []
  for (let i = 0; i <= optional.length && error; i++) {
    if (!UNKNOWN_COLUMN.test(error.message ?? '')) break
    const drop = columnsToDrop(error.message ?? '', optional, dropped, keep)
    if (!drop.length) break
    dropped.push(...drop)
    current = current.map(row => {
      const copy = { ...row }
      // Every column it drops is an optional one, so the row is still an R without it.
      for (const col of drop) delete (copy as Record<string, unknown>)[col]
      return copy
    })
    ;({ error } = await (await getSupabase()).from(table).upsert(current, opts))
  }
  if (!error && dropped.length) {
    console.warn('[sync] %s: pushed without %s. Run the migration that adds them.', table, dropped.join(', '))
  }
  return { error, dropped, rows: current }
}

/**
 * A push rejected by a unique constraint on local_id, which is never the
 * conflict target for the tables that hit this.
 *
 * Renaming an account makes the push an INSERT - no remote row carries the
 * new name - and that INSERT repeats the local_id the renamed row already
 * has remotely. `accounts_user_id_local_id_key` rejects it, and because the
 * violated constraint is not the one the upsert is resolving on, no upsert
 * can get past it. syncToSupabase awaits each push in turn, so one rename
 * stopped every table after it from syncing at all.
 *
 * 008_rename_safe_sync.sql drops those two constraints, which is the actual
 * fix and explains itself at length. This is what keeps sync working on a
 * database where that has not been run yet - including, unavoidably, every
 * device that syncs before its owner gets round to it.
 */
/**
 * Exported for the test, because the regex is the whole risk here.
 *
 * A first draft alternated on the bare SQLSTATE `23505`, which is EVERY
 * unique violation. Paired with the caller's guard - any table whose conflict
 * target is not local_id - that would have quietly retried a genuine
 * duplicate-name or duplicate-tx_id rejection with a column stripped out.
 * Matching the constraint by name is the precise signal and costs nothing.
 */
export function isLocalIdConflict(message?: string | null) {
  return /duplicate key value.*_user_id_local_id_key/is.test(String(message ?? ''))
}

/**
 * A push rejected by the unique index on (user_id, sync_id), for a table the
 * upsert is resolving on something else.
 *
 * Accounts and categories (and goals) are upserted on their NAME, and 016 put
 * a plain unique index on (user_id, sync_id) beside it. Rename a row and the
 * name matches nothing, so Postgres takes the INSERT branch - carrying the
 * sync_id the renamed row already has remotely, which that index rejects.
 * Same shape as isLocalIdConflict, and a worse ending: no retry without a
 * column gets past it, because the row's identity is the very thing that
 * collides. What does is resolving on the identity - `user_id,sync_id` - which
 * finds the row the rename was meant to update and changes its name.
 *
 * Matched by the index's name, for the reason isLocalIdConflict is: the bare
 * SQLSTATE is every unique violation there is, and a duplicate NAME is a real
 * refusal that has to reach the person rather than be quietly retried.
 */
export function isSyncIdConflict(message?: string | null) {
  return /duplicate key value.*_user_sync_id_key/is.test(String(message ?? ''))
}

/**
 * The value that says which version of a row this is, for "is it still the
 * one that was sent": a row's own stamp, or for a badge, which has none, the
 * day it was earned.
 */
export const versionOf = (row: { updatedAt?: string | null; earnedAt?: string | null } | null | undefined) =>
  row?.updatedAt ?? row?.earnedAt ?? null
