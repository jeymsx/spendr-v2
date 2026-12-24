import Dexie, { type Table } from 'dexie'

import { stampTxCurrency } from '@/shared/lib/money/fxContext'

import { changedKeys } from './changedKeys'

import type {
  Account,
  BadgeRow,
  BalanceRow,
  Category,
  ChallengeRow,
  Debt,
  Goal,
  MetaRow,
  NoteFolderRow,
  NoteRow,
  NotificationRow,
  Recurring,
  Template,
  Transaction,
  TrashRow,
  TripRow,
  WishRow,
} from '@/types'

/**
 * Dexie builds its table properties at runtime from the schema strings below,
 * so a bare `new Dexie()` has none of them as far as a checker is concerned -
 * `db.transactions` reads as a typo for `db.transaction`. This declares what
 * `.stores()` is about to attach.
 *
 * It is a type and nothing more: no wrapper, no subclass, no runtime cost.
 * The record shapes come from src/types/rows.ts.
 */
export type SpendrDB = Dexie & {
  transactions: Table<Transaction, number>
  balances: Table<BalanceRow, string>
  accounts: Table<Account, number>
  categories: Table<Category, number>
  debts: Table<Debt, number>
  recurring: Table<Recurring, number>
  templates: Table<Template, number>
  goals: Table<Goal, number>
  badges: Table<BadgeRow, string>
  meta: Table<MetaRow, string>
  notifications: Table<NotificationRow, string>
  challenges: Table<ChallengeRow, number>
  trash: Table<TrashRow, number>
  notes: Table<NoteRow, number>
  note_folders: Table<NoteFolderRow, number>
  wishes: Table<WishRow, number>
  trips: Table<TripRow, number>
}

// The one cast the typing needs: Dexie cannot know the tables until .stores() runs.
const db = new Dexie('SpendrDB') as SpendrDB

db.version(1).stores({
  transactions:
    '++id, txId, type, date, description, category, payment, account, fromAccount, toAccount, amount, synced, updatedAt',
  balances: 'account',
  accounts:
    '++id, name, type, role, balance, currency, creditLimit, statementDate, dueDate, cutoffDate, minimumPayment, color',
  categories: '++id, name, icon, color, type, budget',
  debts: '++id, name, contact, amount, amountPaid, dueDate, type, notes, createdAt',
  recurring: '++id, name, amount, category, account, frequency, nextDate, active',
  meta: 'key',
})

db.version(2).stores({
  templates: '++id, name, type, amount, description, category, account, fromAccount, toAccount, createdAt',
})

db.version(3).stores({
  accounts:
    '++id, name, type, role, balance, currency, creditLimit, statementDate, dueDate, cutoffDate, minimumPayment, color',
})

db.version(4).stores({
  categories: '++id, name, icon, color, type, budget, sort_order',
})

db.version(5).stores({
  accounts:
    '++id, name, type, role, balance, currency, creditLimit, statementDate, dueDate, cutoffDate, minimumPayment, color',
})

db.version(6).stores({
  accounts:
    '++id, name, type, role, balance, currency, creditLimit, statementDate, dueDate, cutoffDate, minimumPayment, color, parentName',
})

db.version(7).stores({
  accounts:
    '++id, name, type, role, balance, currency, creditLimit, statementDate, dueDate, cutoffDate, minimumPayment, color, parentName, sort_order',
})

// v8 — drop transaction indexes nothing queries. `description`, `payment`,
// `amount` and `updatedAt` never appear in a where() or orderBy(), so every
// write was maintaining four extra B-trees for nothing, and `description` is
// the worst of them: a long free-text string indexed on every insert.
//
// Removing an index does not touch stored data — the properties stay on every
// record, only the ability to query by them goes, and nothing does. `type` is
// kept despite also being unqueried: it's the one plausible future filter
// (the Transactions page filters by it in JS today).
//
// Only `transactions` is listed, so every other table carries its v7 schema
// forward unchanged.
db.version(8).stores({
  transactions: '++id, txId, type, date, category, account, fromAccount, toAccount, synced',
})

// v9 — savings goals.
//
// A goal names its funding accounts inline, as `accounts: ['Maya Savings']`,
// rather than through a join table. The relational shape would buy nothing
// here: no query needs a link on its own, there are a handful of goals rather
// than thousands, and a join table brings orphan rows, a second table to sync,
// and two cascades to keep in step on every rename and delete instead of one
// array to map over.
//
// `*accounts` is a MULTI-ENTRY index: Dexie indexes each name in the array
// separately, so `where('accounts').equals('Maya Savings')` answers "which
// goals does this account fund?" straight from the index. That is what the
// account detail page asks, and it is the reason the array is indexed at all.
//
// Accounts are referenced by NAME because the rest of the schema already does
// — transactions, balances and parentName all key on it, and Accounts.tsx has
// a rename cascade that goals join. Referencing by id here would make goals
// the only table with a different convention.
//
// `target` is the only figure stored. There is no `saved` column on purpose:
// progress is derived from real balances (see features/goals/lib/goals.ts), so there is
// nothing to top up and nothing that can drift.
db.version(9).stores({
  goals: '++id, name, priority, *accounts, archivedAt',
})

// v10 - badges.
//
// One row per EARNED badge, keyed by the definition's own string key
// ('first-peso', 'green-month'). Not '++id': there is no such thing as two
// First Pesos, and a natural primary key makes awarding an idempotent put
// rather than a read-then-insert that two tabs can race.
//
// Nothing about the badge itself is stored - no name, no description, no
// artwork path. Those live in features/achievements/lib/badges.ts, which means copy can be reworded
// and art replaced without a migration, and a key that no longer exists in
// the table of definitions simply stops rendering instead of becoming a row
// nobody can explain. What IS stored is the one fact the code cannot
// recompute: WHEN it was earned. Re-deriving that from the ledger is not
// possible for most of them, and for the rest it would move every time the
// data behind it changed.
db.version(10).stores({
  badges: 'key, earnedAt',
})

/**
 * v11 - a stable identity for every row that syncs.
 *
 * ── The bug this closes, twice over ──
 *
 * Five tables identified themselves to Supabase by something that moves.
 *
 *   accounts, categories, goals   by NAME
 *   debts, recurring, templates   by local_id
 *
 * A name changes when you rename. A local_id changes whenever the database is
 * cleared and re-filled, because Dexie's auto-increment does not reset - and a
 * JSON restore does exactly that. Both have already bitten:
 *
 *   renaming an account made the push an INSERT carrying a local_id the
 *   remote row already had, which the unique constraint rejected, and every
 *   table after it stopped syncing. Patched by 008 dropping the constraint.
 *
 *   editing a bill's amount made the pull stop recognising it, so the remote
 *   copy came back as a second bill - and it could not be deleted, because
 *   the delete was aimed at a local_id the remote row no longer had. Patched
 *   by matching on name and deleting by both.
 *
 * Two patches, one cause, and a third instance waiting. `transactions` has
 * never had either problem, and the reason is that it carries `txId`: a UUID
 * minted once at creation that survives a rename, a restore and a round trip.
 * This gives every other synced table the same thing.
 *
 * ── Why the index ──
 *
 * v8's note is right that an index nothing queries is a B-tree maintained for
 * nothing. This one IS queried: the pull looks a row up by syncId before it
 * falls back to the old heuristics, and that lookup runs per remote row on
 * every sync.
 *
 * `badges` is left out. Its key IS its identity and always was.
 */
db.version(11)
  .stores({
    accounts:
      '++id, name, type, role, balance, currency, creditLimit, statementDate, dueDate, cutoffDate, minimumPayment, color, parentName, sort_order, syncId',
    categories: '++id, name, icon, color, type, budget, sort_order, syncId',
    debts: '++id, name, contact, amount, amountPaid, dueDate, type, notes, createdAt, syncId',
    recurring: '++id, name, amount, category, account, frequency, nextDate, active, syncId',
    templates: '++id, name, type, amount, description, category, account, fromAccount, toAccount, createdAt, syncId',
    goals: '++id, name, priority, *accounts, archivedAt, syncId',
  })
  .upgrade(async tx => {
    /* Backfill, once. Every row that already exists gets an identity now rather
     than the first time it happens to be written - a row that is never edited
     again would otherwise never get one, and those are exactly the rows that
     have been syncing the longest. */
    /* The six tables that existed at v11, named here rather than read from
     SYNCED_TABLES: that list grows, and an upgrade that runs for someone on
     v10 must not reach for a table v11 did not have yet. */
    for (const name of ['accounts', 'categories', 'debts', 'recurring', 'templates', 'goals']) {
      await tx
        .table(name)
        .toCollection()
        .modify(row => {
          if (!row.syncId) row.syncId = crypto.randomUUID()
        })
    }
  })

/* v12 - notifications.
 *
 * One row per event the notifications list has shown: a card falling due, a
 * budget reaching 80%, a badge, the monthly recap. Keyed by the event's own
 * id ('budget:<category>:2026-09:80'), so recording it is an idempotent put
 * and the same event can never appear twice. `read` is 0 or 1, not a
 * boolean, for the reason `synced` is: IndexedDB will not index a boolean.
 *
 * Local only. It is derived from data that already syncs, so each device
 * works it out for itself and nothing about it needs a Supabase table. */
db.version(12).stores({
  notifications: 'id, at, read',
})

/* v13 - challenges.
 *
 * One row per attempt at a challenge (features/achievements/lib/challenges.ts): which one, its
 * window as two local days, any settings it was started with, and how it
 * ended. Never deleted - giving up is a status, not a removal - so the
 * history of every attempt is kept and nothing has to sync a deletion.
 *
 * Synced, through 021_challenges.sql, and identified by syncId like the
 * other synced tables. */
db.version(13).stores({
  challenges: '++id, key, status, startDay, endDay, syncId',
})

/* v14 - Recently deleted.
 *
 * One row per deletion - a transaction, or everything that went with it: an
 * installment plan's months, a split purchase's legs, its refunds - holding
 * a copy of each row as it was and what the deletion did to debts, so all of
 * it can be put back together (db/trash.ts). */
db.version(14).stores({
  trash: '++id, deletedAt',
})

/* v15 - and synced (022_trash.sql), so it carries a syncId like every other
 * synced table: a deletion put back or deleted for good on one device is
 * then found and dropped on the others. In backups too. */
db.version(15).stores({
  trash: '++id, deletedAt, syncId',
})

/* v16 - Notes (features/notes/components/Notes.tsx, features/notes/lib/notes.ts).
 *
 * One row per note: its body as the editor's own document (ProseMirror
 * JSON), with the title and plain text worked out from it on every save - the
 * list shows those and search reads them, so neither walks a document for
 * every row. `editedAt` is when its words last changed, which is the date the
 * list shows and sorts by: pinning a note is not writing in it, so it is not
 * `updatedAt`, which moves for either. `deletedAt` puts it in the notes'
 * Recently deleted, for thirty days.
 *
 * Synced, through 027_notes.sql, and identified by syncId like the other
 * synced tables. In backups too. */
db.version(16).stores({
  notes: '++id, syncId, editedAt, deletedAt',
})

/* v17 - Folders for notes (features/notes/lib/notes.ts).
 *
 * One row per folder: its name, and the syncId a note names it by. A note
 * holds `folder` (that syncId, or null) and `tags` (a list of words) as plain
 * properties - neither is looked up by index, since the list reads every note
 * anyway - so the notes table itself is not touched.
 *
 * Named as it is on the server (note_folders, 028_note_folders.sql) because
 * the sync's deletion log names a table, and finds the row's copy here by
 * that name. Synced, and in backups too. */
db.version(17).stores({
  note_folders: '++id, syncId',
})

/* v18 - The wishlist (features/wishlist/lib/wishes.ts).
 *
 * One row per wish: a name, a price, the day to ask again, and what was
 * decided. Indexed by syncId like every synced table, and by status, since the
 * Home badge and the bell only ever want the ones still waiting. Named as on
 * the server (037_wishes.sql) so the deletion log finds it. Synced, and in
 * backups too. */
db.version(18).stores({
  wishes: '++id, syncId, status',
})

/* v19 - What a tag was given beyond its word (features/tags/lib/tags.ts).
 *
 * A tag itself needs no table: transactions hold `tags`, a list of words, as
 * a plain property, and the whole ledger is in hand anyway (db/held.ts). A
 * tag given dates or a budget - a trip - has a row here. Named as on the
 * server (041_tags.sql) so the deletion log finds it. Synced, and in backups
 * too. */
db.version(19).stores({
  trips: '++id, syncId, tag',
})

/** How long Recently deleted keeps a deletion, in days. */
export const TRASH_DAYS = 30

/** The tables that carry a syncId. Exported so sync and backup agree. */
export const SYNCED_TABLES: string[] = [
  'accounts',
  'categories',
  'debts',
  'recurring',
  'templates',
  'goals',
  'challenges',
  'trash',
  'notes',
  'note_folders',
  'wishes',
  'trips',
]

/** How a row is FILED, as opposed to what it says. Changing only these is not
 *  an edit, so it must not move updatedAt. See the updating hook below.
 *  `balance` and `opening`: an account's balance is worked out on every device
 *  from its opening and its transactions (db/balances.ts), so a balance moving
 *  is not news to send. It was, once: every expense stamped its account as
 *  edited, and the stale copy that stamp made newest overwrote a rename or a
 *  colour made a moment before on another device, and took the account's whole
 *  history away with the name. An opening travels when the account is new, or
 *  is sent on purpose (sync/sync.ts sendOpeningsTheCloudLacks). The balance
 *  still reaches the cloud, as a column of its own (sync/sync.ts pushBalances),
 *  marked by `balanceSent`.
 *  `pushed`: a note that has been on the server at least once (features/notes/lib/notes.ts).
 *  `syncedAt`: the updatedAt this row had the last time the cloud and this
 *  device agreed on it - written by a pull for a row it brought in, and by a
 *  push for a row it sent (sync/sync.ts isUnsent). A row whose updatedAt is not
 *  its syncedAt has been changed since, and is the only kind a push sends.
 *  Stamping it as an edit would move updatedAt, which is the very thing it is
 *  compared with: every push would make the row look changed again. */
export const BOOKKEEPING = new Set(['syncId', 'synced', 'pushed', 'syncedAt', 'balance', 'opening', 'balanceSent'])

// What a write really changes (db/changedKeys.ts), re-exported for the hooks' readers.
export { changedKeys } from './changedKeys'

/* Stamped on the way IN, for every writer at once.
 *
 * A hook rather than a line in each of the dozen places that insert a row:
 * the whole point is that nothing can be created without one, and a
 * convention every writer has to remember is how five tables ended up
 * identified by a name in the first place. */
for (const name of SYNCED_TABLES) {
  db.table(name).hook('creating', (_key, row: { syncId?: string; updatedAt?: string } | undefined) => {
    if (!row) return
    if (!row.syncId) row.syncId = crypto.randomUUID()

    /* And a timestamp, for the same reason and a bug that shipped.
     *
     * The pull takes a remote row only when it is strictly NEWER, and a row
     * created without an updatedAt reads as infinitely old - so the next sync
     * overwrote it with whatever remote row happened to share its local_id.
     * saveTemplate never set one: you saved an expense as a template, it
     * appeared, and after a reload it had been replaced by a stranger with
     * the same id.
     *
     * A row being written NOW is not older than anything. Explicit wins, so
     * the restore keeps the backup's timestamps and the pull keeps the
     * remote's. */
    if (!row.updatedAt) row.updatedAt = new Date().toISOString()
  })

  /* And stamped on the way OUT, for the same reason and a worse bug.
   *
   * A pull only takes the remote row when it is strictly NEWER than the local
   * one, so an edit that changes the data without moving updatedAt is an edit
   * that can never travel. It pushes fine - the server stores the new value -
   * and then every other device compares two equal timestamps, declines, and
   * keeps the old number forever. Nothing errors. The two devices simply
   * disagree, and the one you are not looking at is wrong.
   *
   * That is not hypothetical either: 18 of the 31 write sites across these
   * tables did not stamp, including the budget editor and the recurring
   * editor - which is exactly why a bill edited from 599 to 699 on the phone
   * still reads 2026-05-21 on the server and never reached the laptop.
   *
   * Two things are deliberately NOT edits:
   *
   *   an explicit updatedAt - the caller means it, and the sync pull passes
   *   the REMOTE timestamp; stamping now() over that would make every pulled
   *   row instantly look newer than the source it just came from.
   *
   *   a change to nothing but bookkeeping - syncId, synced and syncedAt are
   *   how the row is filed, not what it says. The v11 backfill and the pull's id adoption
   *   both write syncId across rows they are not otherwise touching, and
   *   stamping those would silently mark the entire table as newer than the
   *   server and block real data from ever arriving again. */
  db.table(name).hook('updating', (mods: object, _key, obj: Record<string, unknown> | undefined) => {
    if (!mods || typeof mods !== 'object') return
    if ('updatedAt' in mods) return
    // Only what really changed: see changedKeys.
    const keys = changedKeys(mods as Record<string, unknown>, obj)
    if (!keys.length || keys.every(k => BOOKKEEPING.has(k))) return
    return { updatedAt: new Date().toISOString() }
  })
}

/* And the one hook that is NOT about the six synced tables.
 *
 * A transaction records what currency its amount is in and what that was
 * worth in the ledger's currency on the day - see 018 and shared/lib/money/fxContext.ts
 * for why that is stored rather than derived.
 *
 * A hook, for exactly the reason the two above are hooks: seventeen places in
 * this app insert a transaction, and the last convention seventeen writers
 * had to remember was `updatedAt`, which 18 of 31 sites forgot.
 *
 * Transactions are not in SYNCED_TABLES - they are identified by txId rather
 * than syncId and have never wanted the other two stamps - so this is its own
 * loop of one rather than a branch inside that one. */
db.transactions.hook('creating', (_key, row) => {
  stampTxCurrency(row)
})

// ── Seed data ─────────────────────────────────────────────────────────────────

// A new database has no transactions, so nothing explains any of a balance: it opens with all of it (db/balances.ts).
const DEFAULT_ACCOUNTS = [{ name: 'Cash', type: 'cash', balance: 0, opening: 0, currency: 'PHP', color: '#10b981' }]

async function seed() {
  const already = await db.meta.get('seeded')
  if (already) {
    /* Migration: someone who used Spendr before setup existed has a ledger
       and no 'onboarded' flag, and skips setup. Someone partway through setup
       has no flag either - but no ledger, only the Cash seeded below - and a
       reload, or Google's sign-in redirect, must land them back in setup
       where they left it (the draft in onboarding/flow.ts). This used to mark
       them set up on any second load, which sent a refresh straight home. */
    const onboarded = await db.meta.get('onboarded')
    if (!onboarded) {
      const [txs, accounts] = await Promise.all([db.transactions.count(), db.accounts.count()])
      if (txs > 0 || accounts > 1) await db.meta.put({ key: 'onboarded', value: true })
    }
    return
  }

  await db.transaction('rw', [db.accounts, db.balances, db.meta], async () => {
    await db.accounts.bulkAdd(DEFAULT_ACCOUNTS)

    await db.balances.bulkPut(DEFAULT_ACCOUNTS.map(a => ({ account: a.name, balance: 0 })))

    await db.meta.put({ key: 'seeded', value: true, seededAt: new Date().toISOString() })
  })
}

// ── Sync flag ─────────────────────────────────────────────────────────────────
// IndexedDB rejects booleans as keys, so records written with `synced: false`
// were absent from the `synced` index entirely and every push had to full-scan
// the table. Storing 0/1 makes the existing index usable — no schema change,
// since `synced` is already declared above.

export const UNSYNCED = 0
export const SYNCED = 1

// Rewrites pre-existing boolean flags. Guarded by a meta key and only marked
// done once it completes, so a failure part-way through is simply retried on
// the next launch. Until it succeeds, getUnsyncedTxs() keeps using the scan.
async function normalizeSyncedFlags() {
  const done = await db.meta.get('syncedNormalized')
  if (done?.value) return

  const stale = await db.transactions.filter(t => typeof t.synced !== 'number').toArray()

  if (stale.length) {
    // `synced ? 1 : 0` preserves the old `!t.synced` semantics exactly,
    // including records predating the field, which counted as unsynced.
    // updatedAt is left alone so this doesn't look like a real edit.
    await db.transactions.bulkPut(stale.map(t => ({ ...t, synced: t.synced ? SYNCED : UNSYNCED })))
  }

  await db.meta.put({ key: 'syncedNormalized', value: true })
}

/** Transactions still needing a push. Uses the index once normalised. */
export async function getUnsyncedTxs() {
  const done = await db.meta.get('syncedNormalized')
  if (done?.value) {
    return db.transactions.where('synced').equals(UNSYNCED).toArray()
  }
  // Booleans aren't in the index, so an indexed query would silently miss them.
  return db.transactions.filter(t => !t.synced).toArray()
}

/**
 * Why this browser will not keep Spendr's data, when it will not: no
 * IndexedDB at all, or one that refuses to open (a private window, "Don't
 * allow sites to save data", storage full). Null when the database opened.
 *
 * Read by the shell, which says so instead of the endless spinner every
 * screen showed before: each one waits for its first read, and a read from a
 * database that never opened neither answers nor throws.
 */
export let storageProblem: Error | null = null

const STORAGE_ERRORS =
  /MissingAPIError|OpenFailedError|InvalidStateError|QuotaExceededError|UnknownError|DatabaseClosedError|SecurityError|NotAllowedError/

export const dbReady = seed()
  .then(normalizeSyncedFlags)
  .catch(err => {
    console.error('[SpendrDB] init failed:', err)
    if (STORAGE_ERRORS.test(`${err?.name ?? ''} ${err?.inner?.name ?? ''}`) || typeof indexedDB === 'undefined') {
      storageProblem = err instanceof Error ? err : new Error(String(err))
    }
  })

export default db
