/** The push to Supabase: the ledger, the small tables, balances. Part of sync/sync.ts. */

import db, { getUnsyncedTxs, SYNCED, dbReady } from '@/db/db'
import { renameAccountElsewhere, renameAccountInTransactions, renameTables } from '@/db/renameAccount'

import { upsertWithoutUnknown } from './columns'
import { pushPreferences } from './preferences'
import { pushNotes, pushTrash } from './pushNotes'
import { pushTable, unsentRows } from './pushTable'
import { getSupabase } from './supabase'
import { accountToRow, categoryToRow, debtToRow, recurringToRow, toSupabaseRow } from './toRemote'
import { badgeToRow, challengeToRow, folderToRow, goalToRow, templateToRow, tripToRow, wishToRow } from './toRemoteMore'
import { WATERMARK_KEY, getWatermarks } from './watermarks'

import type { SyncedTable, ToCloudRow } from './pushTable'
import type { Account, NoteRow, Transaction, TrashRow } from '@/types'

// ── Tables that may not exist remotely yet ───────────────────────────────────
//
// `goals` ships with a Supabase migration (supabase/migrations/004_goals.sql).
// Until that is
// applied, every goals query comes back "relation does not exist" - and since
// syncToSupabase awaits each push in sequence and pushTable throws, one missing
// table would abort the whole sync and take transactions, accounts and
// categories down with it.
//
// So goals sync is fault-isolated: a schema error is logged and stepped over,
// anything else is re-thrown. The local database is the source of truth either
// way, so the cost of the table being absent is that goals stay on the device -
// not that the rest of the app stops syncing.
const MISSING_TABLE = /relation .* does not exist|could not find the table|schema cache/i

/** The labels of the optional steps that found their table missing, this session.
 *  unsentTables leaves those out: a push that cannot happen is not worth asking for again. */
const absentRemotely = new Set<string>()

export async function optionalSync(label: string, fn: () => Promise<unknown>) {
  try {
    await fn()
    // It ran: the table is there now (its migration was run while the app was open).
    absentRemotely.delete(label)
  } catch (caught) {
    // Whatever was thrown: an Error, or the client's own error object, both of which carry a message.
    const e = caught as { message?: string } | null | undefined
    if (MISSING_TABLE.test(e?.message ?? '')) {
      absentRemotely.add(label)
      console.warn('[sync] %s skipped - run the Supabase migration:', label, e?.message)
      return
    }
    throw caught
  }
}

// ── Push to Supabase ──────────────────────────────────────────────────────────

/**
 * The ledger, up: queued deletions, then the transactions not yet sent.
 *
 * Its own step because it is the part that is safe to do first. A row here is
 * marked unsent by the device that wrote it, so sending it needs no pull to
 * know what is newer - which is what lets a transaction saved on the phone
 * reach the cloud before the rest of a sync has finished its round trips.
 */
export async function pushLedger(userId: string) {
  if (!userId) return

  // Transactions: only push unsynced (falsy synced field = unsynced)
  const unsyncedTxs = await getUnsyncedTxs()

  // Push tombstoned deletions first
  const deletedMeta = await db.meta.get('deletedTxIds')
  // meta holds every kind of value; this key only ever holds tx_ids.
  const deletedTxIds = (deletedMeta?.value ?? []) as string[]
  if (deletedTxIds.length > 0) {
    /* A hundred at a time: the ids travel in the address of the request, and
       a restore that drops hundreds made one too long to be accepted - on
       every sync after, while the other devices kept the rows. */
    const AT_ONCE = 100
    for (let i = 0; i < deletedTxIds.length; i += AT_ONCE) {
      const batch = deletedTxIds.slice(i, i + AT_ONCE)
      const { error: delErr } = await (
        await getSupabase()
      )
        .from('transactions')
        .delete()
        .eq('user_id', userId)
        .in('tx_id', batch)
      if (delErr) {
        console.error('[sync] transaction deletes failed, kept for next time:', delErr.message)
        break
      }
      /* Off the list: the ones that went. Read again rather than emptied - a
         transaction deleted while this was on its way is not among them, and
         emptying the list lost that delete for good. */
      const sent = new Set(batch)
      await db.transaction('rw', db.meta, async () => {
        const now = ((await db.meta.get('deletedTxIds'))?.value ?? []) as string[]
        await db.meta.put({ key: 'deletedTxIds', value: now.filter(id => !sent.has(id)) })
      })
    }
  }

  if (unsyncedTxs.length > 0) {
    /* In batches, each sent and then marked before the next. A first sign-in
       with years of history went up as one 10 MB request - more than a
       gateway may take - and was then marked row by row, which on a phone
       with 20,000 rows froze it for minutes before the accounts went up at
       all. A batch is a request of a sensible size and one write to mark. */
    const BATCH = 1000
    const opts = { onConflict: 'user_id,tx_id', ignoreDuplicates: false }
    // Only transactions that have a stable tx_id go up.
    const sendable = unsyncedTxs.filter(r => r.txId)
    for (let i = 0; i < sendable.length; i += BATCH) {
      const batch = sendable.slice(i, i + BATCH)
      const rows = batch.map(r => toSupabaseRow(r, userId))
      const { error } = await (await getSupabase()).from('transactions').upsert(rows, opts)
      if (error) {
        /* Transactions do not go through pushTable, so they never had its
           unknown-column net - which meant 009 was the first migration that
           could break transaction sync outright rather than degrade it.
           Same retry, same reasoning: drop what the table does not know
           about and push the rows, so the ledger still syncs on a database
           that is a migration behind. */
        const { error: again } = await upsertWithoutUnknown('transactions', rows, opts, error)
        if (again) throw new Error(`transactions push: ${again.message}`)
      }
      await markTxsSent(batch)
    }
  }
}

/**
 * Transactions that went up, marked as sent: each still as it was sent, and
 * only those. One edited while the push was on its way is newer than what went,
 * and marking it sent hid the edit for good - the cloud and every other device
 * kept the old figure. It stays unsent and goes next time.
 *
 * Read and written whole, in one transaction: one write, so the lists showing
 * these rows refresh once rather than once per row.
 *
 * @param sent  the rows as they were read before sending
 */
async function markTxsSent(sent: Transaction[]) {
  const withIds = sent.filter(r => r.id != null)
  if (!withIds.length) return
  await db.transaction('rw', db.transactions, async () => {
    const now = await db.transactions.bulkGet(withIds.map(r => r.id!))
    const still: Transaction[] = []
    for (let k = 0; k < withIds.length; k++) {
      const row = now[k]
      if (row && sameRowKey(row) === sameRowKey(withIds[k])) still.push({ ...row, synced: SYNCED })
    }
    if (still.length) await db.transactions.bulkPut(still)
  })
}

/**
 * An account renamed on another device, followed here: this device's own
 * transactions that still name it by the old name move to the new one, and so
 * does everything else that does (db/renameAccount.ts).
 *
 * The device that renamed it moved every transaction it had, and those arrive
 * renamed. What it could not move is what it did not have - an expense this
 * device added to the account while offline, before it heard of the rename.
 * Left on the old name, that expense belonged to an account that no longer
 * existed: counted as spending, in no balance, and found by nothing. Stamped
 * as changed, so the move goes up too. A bill, a goal, a template or a
 * sub-account added offline was left behind the same way.
 */
export async function followRename(from: string, to: string) {
  await db.transaction('rw', [db.transactions, ...renameTables()], async () => {
    await renameAccountInTransactions(from, to)
    await renameAccountElsewhere(from, to, { followed: true })
  })
}

/**
 * Read the whole ledger again, once, on every device.
 *
 * Until 035 the cloud stamped a transaction's updated_at only when it was
 * changed, not when it was added - so a row saved offline went up with the
 * time it was saved, earlier than what another device had already read up to,
 * and that device's pulls (only rows newer than the newest seen) never asked
 * for it. Its balance was then short by the row for good. Forgetting how far
 * the ledger has been read makes the next pull read all of it, which brings
 * any row missed that way; the rest are already here and are left alone.
 */
export async function recheckLedgerOnce() {
  const KEY = 'ledgerRecheck035'
  if ((await db.meta.get(KEY))?.value) return
  const marks = await getWatermarks()
  if (marks.transactions) {
    const { transactions: _drop, ...rest } = marks
    await db.meta.put({ key: WATERMARK_KEY, value: rest })
  }
  await db.meta.put({ key: KEY, value: true })
}

/**
 * A transaction's content, for "is it still the row that was sent": everything
 * but whether it has been sent.
 */
function sameRowKey(row: Transaction) {
  const { synced: _drop, ...rest } = row
  return JSON.stringify(rest)
}

/**
 * The small tables, each pushed a row at a time by pushTable: how to read one,
 * how to turn a row of it into the cloud's, and what the upsert resolves on.
 *
 * Kept in one place because two things have to agree on it - the push, and the
 * look at what is left to push (unsentTables) - and a list that is written out
 * twice is how the second one comes to miss a table.
 *
 * `label` is the name of the optionalSync step for a table that may not exist
 * in the cloud yet (its migration not run); null for one that has to.
 */
export interface SmallTable extends ToCloudRow {
  table: () => SyncedTable
  on: string
  label: string | null
}

export const SMALL_TABLES: Record<string, SmallTable> = {
  accounts: { table: () => db.accounts, toRow: accountToRow, on: 'user_id,name', label: null },
  categories: { table: () => db.categories, toRow: categoryToRow, on: 'user_id,name,type', label: null },
  /* Resolved on the STABLE id, not on local_id. See 011 - and the failure
     that finally forced it, which was not the slow duplication the migration
     was written for but a hard stop:

       local debt at id 5 carries syncId X
       the remote row carrying X sits at local_id 21, because the ids moved
       upsert on (user_id, local_id=5) matches nothing, so it INSERTs
       the insert carries syncId X, which the partial unique index rejects

     and the push throws, taking every table after it down with it. Once the
     ids on the two sides stop lining up, local_id is not merely a weak key,
     it is one that cannot succeed. */
  debts: { table: () => db.debts, toRow: debtToRow, on: 'user_id,sync_id', label: null },
  recurring: { table: () => db.recurring, toRow: recurringToRow, on: 'user_id,sync_id', label: null },
  templates: { table: () => db.templates, toRow: templateToRow, on: 'user_id,sync_id', label: null },
  goals: { table: () => db.goals, toRow: goalToRow, on: 'user_id,name', label: 'goals push' },
  badges: { table: () => db.badges, toRow: badgeToRow, on: 'user_id,key', label: 'badges push' },
  challenges: { table: () => db.challenges, toRow: challengeToRow, on: 'user_id,sync_id', label: 'challenges push' },
  note_folders: { table: () => db.note_folders, toRow: folderToRow, on: 'user_id,sync_id', label: 'note folders push' },
  wishes: { table: () => db.wishes, toRow: wishToRow, on: 'user_id,sync_id', label: 'wishes push' },
  trips: { table: () => db.trips, toRow: tripToRow, on: 'user_id,sync_id', label: 'trips push' },
}

/** The steps for the two tables that keep their own marks, by their optionalSync names. */
const TRASH_STEP = 'trash push'
const NOTES_STEP = 'notes push'

/**
 * One of the small tables, up: the rows changed since they last went.
 *
 * @param name  a key of SMALL_TABLES
 */
function pushSmall(name: string, userId: string) {
  const spec = SMALL_TABLES[name]
  return pushTable(name, spec.table(), spec.toRow, userId, spec.on)
}

/**
 * The same, for a table that may not be in the cloud yet: fault-isolated,
 * see optionalSync above.
 *
 * @param name  a key of SMALL_TABLES that has a label
 */
function pushOptional(name: string, userId: string) {
  return optionalSync(SMALL_TABLES[name].label!, () => pushSmall(name, userId))
}

/**
 * @param opts  `only`: the tables this device has changed since it last pushed, when that is all that has to go. A table nothing was written to is not sent again: the cloud streams every row of an upsert to every device whether or not it changed. Null sends everything - which is every row that has changed, of every table, since a table sends only those either way
 */
export async function syncToSupabase(userId: string, { only = null }: { only?: Set<string> | null } = {}) {
  if (!userId) return
  const wants = (table: string) => !only || only.has(table)

  await pushLedger(userId)

  /* Other tables: a row at a time, and only the rows that have changed since
     they last went (see isUnsent) - and only the tables in `only` when it is
     given. Trash and notes keep their own marks, so they always run and send
     what is unsent. */
  if (wants('accounts')) await pushSmall('accounts', userId)
  // Every push: a balance moves with the ledger, not with an edit to the account (see pushBalances).
  await pushBalances(userId)
  if (wants('categories')) await pushSmall('categories', userId)
  if (wants('debts')) await pushSmall('debts', userId)
  if (wants('recurring')) await pushSmall('recurring', userId)
  if (wants('templates')) await pushSmall('templates', userId)
  // Last, and fault-isolated: see optionalSync above.
  if (wants('goals')) await pushOptional('goals', userId)
  if (wants('badges')) await pushOptional('badges', userId)
  if (wants('challenges')) await pushOptional('challenges', userId)
  await optionalSync(TRASH_STEP, () => pushTrash(userId))
  if (wants('note_folders')) await pushOptional('note_folders', userId)
  if (wants('wishes')) await pushOptional('wishes', userId)
  if (wants('trips')) await pushOptional('trips', userId)
  await optionalSync(NOTES_STEP, () => pushNotes(userId))
  if (wants('meta')) await pushPreferences(userId)
}

/**
 * A note that is waiting to go: it has an id to be known by, it has changed
 * since it last went, and it has something in it.
 */
export const noteIsUnsent = (n: NoteRow) => !!(n.syncId && n.synced !== SYNCED && (n.text ?? '').trim())

/** @param r  a deletion in Recently deleted */
export const trashIsUnsent = (r: Pick<TrashRow, 'syncId' | 'synced'>) => !!(r.syncId && r.synced !== SYNCED)

/**
 * The tables that have something to send, by their names here.
 *
 * What a sync - or a pull - that has just ended looks at. A pull writes into
 * the very tables a person is using, and the watcher of local changes
 * (localChanges.ts) is deliberately told nothing of what happens while it
 * does, or a pull would start a push and the push's echo a pull. That also
 * silences a person's own save made in the same moment: the row is changed,
 * marked as changed, and nobody asked for it to be sent. This is how it gets
 * asked for. Cheap by design: the small tables are a few dozen rows, and the
 * two with documents in them are only looked at as far as their first unsent
 * one.
 *
 * Without the tables whose migration has not run (they could never be sent,
 * and asking again would only repeat the refusal).
 */
export async function unsentTables(userId: string): Promise<Set<string>> {
  const out = new Set<string>()
  await Promise.all(
    Object.entries(SMALL_TABLES).map(async ([name, spec]) => {
      if (spec.label && absentRemotely.has(spec.label)) return
      const { pending } = await unsentRows(name, spec.table(), spec.toRow, userId, spec.on)
      if (pending.length) out.add(name)
    }),
  )
  if (!absentRemotely.has(TRASH_STEP) && (await db.trash.filter(trashIsUnsent).first())) out.add('trash')
  if (!absentRemotely.has(NOTES_STEP) && (await db.notes.filter(noteIsUnsent).first())) out.add('notes')
  // A balance worked out again by a pull, and not yet sent (pushBalances).
  if (await db.accounts.filter(balanceIsUnsent).first()) out.add('accounts')
  return out
}

/** @param a  an account whose balance the cloud has not been sent */
const balanceIsUnsent = (a: Account) => !!a.syncId && typeof a.balance === 'number' && a.balance !== a.balanceSent

/** Whether a balance here has moved since it was last sent (pushBalances). */
export async function balancesToSend() {
  await dbReady
  return !!(await db.accounts.filter(balanceIsUnsent).first())
}

/**
 * Each account's balance, sent on its own when it has moved since it was last
 * sent: an update of that one column, found by the account's stable id.
 *
 * A balance is worked out on every device (db/balances.ts) and is not an edit
 * to its account, so it no longer rides along with the account's row - doing
 * that is what once let a stale copy of a row overwrite a rename made on
 * another device. But the cloud's copy is still read, by Latr (the sibling app
 * that reads this account's figures) and by a first sync before 033, so it is
 * kept current this way: one column, which cannot carry an old name or colour
 * back with it, and which leaves the row's stamp alone, so 032's guard and
 * every device's newest-wins comparison are untouched.
 *
 * `balanceSent` is bookkeeping (db/db.ts), so marking it is not an edit.
 */
async function pushBalances(userId: string) {
  const due = await db.accounts.filter(balanceIsUnsent).toArray()
  for (const a of due) {
    const { error } = await (
      await getSupabase()
    )
      .from('accounts')
      .update({ balance: a.balance })
      .eq('user_id', userId)
      .eq('sync_id', a.syncId)
    if (error) throw new Error(`accounts balance push: ${error.message}`)
    await db.transaction('rw', db.accounts, async () => {
      const now = await db.accounts.get(a.id!)
      // Only if it is still the figure that went: one that moved again goes next time.
      if (now && now.balance === a.balance) await db.accounts.update(a.id!, { balanceSent: a.balance })
    })
  }
}
