/** The pull from Supabase: whole tables, and the changes since the watermark. Part of sync/sync.ts. */

import { reconcileBalances } from '@/db/balances'
import { settlePaidBills } from '@/db/bills'
import db, { dbReady, UNSYNCED } from '@/db/db'
import { SYSTEM_CATS } from '@/features/categories/lib/phCategories'

import { getPendingDeletes } from './deletes'
import {
  hasTxId,
  rowToAccount,
  rowToCategory,
  rowToChallenge,
  rowToDebt,
  rowToFolder,
  rowToGoal,
  rowToRecurring,
  rowToTemplate,
  rowToTrip,
  rowToWish,
  toDexieRecord,
} from './fromRemote'
import { pullPreferences } from './preferences'
import { pullBadges, pullSimpleTable } from './pullSimple'
import { pullTxs } from './pullTxs'
import { optionalSync } from './push'
import { pullNotes, pullTrash } from './pushNotes'
import { getSupabase } from './supabase'
import { asRemoteWrites } from './syncSignal'
import { PAGE, pullDeletions } from './watermarks'

import type { Supabase } from './supabase'
import type { RemoteTransaction, Transaction } from '@/types'

/** The cloud's client, or a stand-in for it in a test. */
export type CloudClient = Supabase

/**
 * What a pull is asked to do. `first`: see pullSimpleTable. `onAdded` is
 * called the moment the ledger has come in, with what is new, rather than
 * when the last table has: the rest takes seconds, and a transaction another
 * device just added should not wait for the notes. `only`: the tables to
 * read, by their names in the cloud (preferences are `user_preferences`);
 * null reads them all.
 */
export interface PullOptions {
  first?: boolean
  onAdded?: (added: Transaction[]) => void
  only?: Set<string> | null
}

/**
 * Every row of a table, however many there are.
 *
 * ── The bug this is the fix for ──
 *
 * The pulls used to be a bare `.select('*').eq('user_id', …)`, which reads as
 * "all of them" and is not. PostgREST caps what one response may contain -
 * Supabase ships that cap at 1,000 - and it does not fail when it truncates.
 * It returns 1,000 rows and a 200.
 *
 * So the pull worked perfectly for a year and then quietly stopped bringing
 * back the newest transactions, on the day the table reached 1,001. Signing
 * in on a fresh device restored everything up to early September and silently
 * dropped the 36 rows past the cap. Nothing errored, nothing was logged, and
 * the only symptom was recent history missing.
 *
 * ── Why it advances by what arrived ──
 *
 * Not by PAGE. If the server's cap is lower than PAGE - a project can be
 * configured to 100 - then every page comes back short, and a loop that
 * stopped on `length < PAGE` would stop after the first one and call it
 * complete. Stepping by the number of rows actually received is correct
 * whatever the cap turns out to be, and the loop ends on an empty page.
 *
 * ── Why it orders ──
 *
 * A range over an unordered query is not a stable window: Postgres may return
 * rows in a different order between requests, so pages could overlap and miss.
 * `id` is the primary key, so it is unique and total.
 *
 * Exported, and `client` injectable, because the loop is the whole risk and
 * it cannot be exercised against a real Supabase in a unit test - the same
 * reason deleteRecurringRemote takes its queue.
 *
 * `R` is the table's row as the cloud holds it (types/remote.ts), named by
 * the caller: the client has no schema, so nothing else can say.
 *
 * @param since  only rows changed after this timestamp - see the watermark
 *   note on pullTxs
 * @param columns  must include `id`, which the pages are ordered by
 */
export async function fetchAllRows<R>(
  tableName: string,
  userId: string,
  client?: CloudClient,
  since: { column: string; after: string } | null = null,
  columns = '*',
): Promise<R[]> {
  const cloud = client ?? (await getSupabase())
  const out: R[] = []
  let from = 0

  /* A page counter, not a row counter: the exit is the empty page, and this
     only exists so a server that somehow always returns rows cannot spin
     forever. 1,000 pages is a million rows. */
  for (let guard = 0; guard < 1000; guard++) {
    let q = cloud.from(tableName).select(columns).eq('user_id', userId)
    if (since) q = q.gt(since.column, since.after)

    const { data, error } = await q.order('id', { ascending: true }).range(from, from + PAGE - 1)

    if (error) throw new Error(`${tableName} pull: ${error.message}`)
    if (!data?.length) break

    // Untyped rows, as the table holds them: the shape is the caller's to name (see above).
    out.push(...(data as unknown as R[]))
    from += data.length
  }

  return out
}

async function ensureSystemCategories() {
  for (const cat of SYSTEM_CATS) {
    const exists = await db.categories
      .where('name')
      .equals(cat.name)
      .and(c => c.type === cat.type)
      .first()
    if (!exists) await db.categories.add({ ...cat, budget: 0 })
  }
}

/** @param opts  see PullOptions */
export async function syncFromSupabase(
  userId: string,
  { onAdded, only = null, ...opts }: PullOptions = {},
): Promise<{ added: Transaction[] }> {
  if (!userId) return { added: [] }
  const wants = (table: string) => !only || only.has(table)

  // Rows we're still trying to delete must not be re-added by this pull.
  const pending = await getPendingDeletes()

  if (wants('user_preferences')) await pullPreferences(userId, opts)
  const added: Transaction[] = wants('transactions') ? await pullTxs(userId, opts) : []
  if (added.length) onAdded?.(added)
  if (wants('accounts'))
    await pullSimpleTable('accounts', db.accounts, rowToAccount, 'name', userId, null, pending, opts)
  /* Every balance, from its opening and the ledger as it now stands (see
     reconcileBalances) - here, as soon as both are in, and not at the end: a
     later table failing (the notes, on a connection just coming back) used to
     end the pull before it got this far, and the balances stayed wrong until
     something else changed. Not on a first sync: fullSync does it once the
     choice it was made with has been carried out, which can still move a
     balance. */
  if (!opts.first && (wants('transactions') || wants('accounts'))) await reconcileBalances()
  // Categories: match on name+type to avoid confusing same-named categories of different types
  if (wants('categories'))
    await pullSimpleTable(
      'categories',
      db.categories,
      rowToCategory,
      null,
      userId,
      row =>
        db.categories
          .where('name')
          .equals(row.name)
          .and(c => c.type === row.type)
          .first(),
      pending,
      opts,
    )
  if (wants('debts'))
    await pullSimpleTable(
      'debts',
      db.debts,
      rowToDebt,
      null,
      userId,
      row => {
        if (row.contact) {
          return db.debts
            .where('contact')
            .equals(row.contact)
            .and(d => d.type === row.type && d.amount === row.amount)
            .first()
        }
        if (row.name) {
          return db.debts
            .where('name')
            .equals(row.name)
            .and(d => d.type === row.type)
            .first()
        }
        return null
      },
      pending,
      opts,
    )
  /* Matched on NAME alone. It used to require the amount to match too, and
     that is what duplicated a bill every time one was edited:

       remote iCloud 599, local iCloud edited to 699
       -> local_id does not resolve (ids shift after a JSON restore)
       -> falls back here, 599 !== 699, no match
       -> the remote row is added as a SECOND bill

     and the copy could not be deleted, because the remote delete is queued by
     local_id and the remote row's id is the stale one. Every refresh brought
     it back.

     Amount is the field most likely to change on a bill and the worst
     possible thing to identify one by. Two bills sharing a name is far rarer,
     and merging those is recoverable in a way that a resurrecting duplicate
     is not. */
  if (wants('recurring'))
    await pullSimpleTable(
      'recurring',
      db.recurring,
      rowToRecurring,
      null,
      userId,
      row => (row.name ? db.recurring.where('name').equals(row.name).first() : null),
      pending,
      opts,
    )
  /* And a bill sent back by another device's older copy to a due date already
     paid moves on again (db/bills.ts). */
  if (!opts.first && (wants('transactions') || wants('recurring'))) await settlePaidBills()
  if (wants('templates'))
    await pullSimpleTable('templates', db.templates, rowToTemplate, 'name', userId, null, pending, opts)
  if (wants('goals'))
    await optionalSync('goals pull', () =>
      pullSimpleTable('goals', db.goals, rowToGoal, 'name', userId, null, pending, opts),
    )
  if (wants('badges')) await optionalSync('badges pull', () => pullBadges(userId))
  if (wants('challenges'))
    await optionalSync('challenges pull', () =>
      pullSimpleTable('challenges', db.challenges, rowToChallenge, null, userId, null, pending, opts),
    )
  if (wants('trash')) await optionalSync('trash pull', () => pullTrash(userId, pending, opts))
  /* Found by name, ignoring case - the rule a folder's name is unique by
     (features/notes/lib/noteFolders.ts) - but not with `where('name')`: the table indexes
     only syncId, and asking for an index it has does not return nothing, it
     throws. That took the whole sync down on any device meeting a folder it
     had not got, which is the first thing a second device does. */
  if (wants('note_folders'))
    await optionalSync('note folders pull', () =>
      pullSimpleTable(
        'note_folders',
        db.note_folders,
        rowToFolder,
        null,
        userId,
        async row =>
          row.name
            ? (await db.note_folders.toArray()).find(
                f => String(f.name).localeCompare(String(row.name), undefined, { sensitivity: 'accent' }) === 0,
              )
            : null,
        pending,
        opts,
      ),
    )
  if (wants('notes')) await optionalSync('notes pull', () => pullNotes(userId, pending, opts))
  // Known by the stable id alone: no name to match by, and no local_id is sent (wishToRow).
  if (wants('wishes'))
    await optionalSync('wishes pull', () =>
      pullSimpleTable('wishes', db.wishes, rowToWish, null, userId, null, pending, opts),
    )

  if (wants('trips'))
    await optionalSync('trips pull', () =>
      pullSimpleTable('trips', db.trips, rowToTrip, null, userId, null, pending, opts),
    )

  // Guarantee system categories exist locally even if never pushed to Supabase
  if (wants('categories')) await ensureSystemCategories()
  return { added }
}

/**
 * Everything the cloud has that this device does not, and nothing sent back.
 *
 * What the live stream (sync/realtime.ts) calls when another device has
 * changed something. A pull and no push, on purpose: a full sync pushes every
 * row of the small tables, the cloud streams every one of those writes to every
 * device, and each device would answer with a sync of its own - two devices
 * passing the same rows back and forth for ever. A pull writes nothing to the
 * cloud, so it ends the chain.
 *
 * It does not merge in the other direction either. A pull compares each row's
 * stamp and keeps the newer, so this device's own unsent edits are left alone;
 * they go up with the next push, which they have already asked for
 * (localChanges.ts) - or, for an edit made while the pull itself was writing,
 * which that cannot hear, which SyncManager asks for when the pull ends and
 * finds a row still unsent (unsentTables).
 *
 * For a device that has already had its first sync - the question a new
 * device is asked (sync/firstSync.ts) is fullSync's to put.
 *
 * @param opts  see syncFromSupabase; `deletions` among the tables is the tombstones
 * @returns  the transactions it brought
 */
export async function pullChanges(
  userId: string,
  { onAdded, only = null }: Pick<PullOptions, 'onAdded' | 'only'> = {},
): Promise<{ added: Transaction[] }> {
  if (!userId) throw new Error('Not authenticated')
  await dbReady
  return asRemoteWrites(async () => {
    if (!only || only.has('deletions')) await optionalSync('deletions pull', () => pullDeletions(userId))
    return syncFromSupabase(userId, { onAdded, only })
  })
}

/**
 * One transaction another device just saved, put in this ledger the moment
 * the stream announces it - from the announcement itself, with no round trip
 * back to the cloud to ask for what it already said.
 *
 * What pullTxs does for a row it meets, for the one row: new here, it is added
 * (and returned, for the toast); already here, it is replaced only by a newer
 * stamp; one this device deleted stays deleted. The watermark is left alone, so
 * the next pull reads the row again and finds nothing to do.
 *
 * `handled` is false when the event is not a whole row, which a pull then
 * has to settle.
 *
 * @param row  the event's new row, as the table has it
 * @param opts  `reconcile: false` leaves the balances
 *   to the caller, which applies a batch of rows and works them out once
 *   (settleBalances) - every balance from the whole ledger, once per row, froze
 *   a phone with a long history for seconds at a time
 */
export async function applyRemoteTransaction(
  row: RemoteTransaction | null | undefined,
  { reconcile = true }: { reconcile?: boolean } = {},
): Promise<{ handled: boolean; added: Transaction | null; changed?: boolean }> {
  if (!row || !hasTxId(row) || !row.type || !row.transaction_date) return { handled: false, added: null }
  await dbReady
  return asRemoteWrites(async () => {
    // meta holds every kind of value; this key only ever holds tx_ids.
    const deleted = new Set(((await db.meta.get('deletedTxIds'))?.value ?? []) as string[])
    const none: { handled: boolean; added: Transaction | null } = { handled: true, added: null }
    if (deleted.has(row.tx_id)) return none
    let wrote = false
    const result = await db.transaction(
      'rw',
      db.transactions,
      async (): Promise<{ handled: boolean; added: Transaction | null }> => {
        const existing = await db.transactions.where('txId').equals(row.tx_id).first()
        const record = toDexieRecord(row)
        if (!existing) {
          await db.transactions.add(record)
          wrote = true
          return { handled: true, added: record }
        }
        const remotets = row.updated_at ? new Date(row.updated_at).getTime() : 0
        const localts = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0
        // Not over an edit of this device's still on its way up: see pullTxs.
        if (remotets > localts && existing.synced !== UNSYNCED) {
          await db.transactions.put({ ...existing, ...record })
          wrote = true
        }
        return { handled: true, added: null }
      },
    )
    // The balances it moves, at once, rather than when the account's row comes: see reconcileBalances.
    if (wrote && reconcile) await reconcileBalances()
    return { ...result, changed: wrote }
  })
}

/** Every balance worked out again, as the cloud's write it follows (see applyRemoteTransaction). */
export function settleBalances() {
  return asRemoteWrites(() => reconcileBalances())
}

/**
 * The tables a change pushes have to be read first, to merge before they
 * overwrite: the cloud's names for them. The ledger is not among them - what
 * it sends is only what this device wrote.
 *
 * @param only  the tables written to, by their names here (`meta` is the preferences)
 */
export function pullScope(only: Set<string>): Set<string> {
  const scope = new Set<string>()

  for (const table of only) {
    if (table === 'transactions') continue
    scope.add(table === 'meta' ? 'user_preferences' : table)
  }
  return scope
}
