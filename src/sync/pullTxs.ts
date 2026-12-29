/** Transactions and accounts coming down. Part of sync/sync.ts. */

import db, { UNSYNCED } from '@/db/db'

import { versionOf } from './columns'
import { hasTxId, toDexieRecord } from './fromRemote'
import { fetchAllRows } from './pull'
import { SMALL_TABLES } from './push'
import { isUnsent } from './pushTable'
import { getSupabase } from './supabase'
import { advanceWatermark, getWatermarks, newest } from './watermarks'

import type { LocalSyncedRow, LooseTable } from './pushTable'
import type { RemoteAccount, RemoteTransaction, Transaction } from '@/types'
import type { UpdateSpec } from 'dexie'

/**
 * @param opts  see pullSimpleTable
 * @returns  the transactions this pull put on the device that it did not have
 */
export async function pullTxs(userId: string, { first = false }: { first?: boolean } = {}): Promise<Transaction[]> {
  /* Only what has changed since last time.
   *
   * The ledger is the one table that grows without limit, and the only one
   * whose updated_at is written by Postgres rather than by whichever phone
   * happened to save the row - see the note on WATERMARK_KEY for why that
   * distinction decides which streams may use a watermark at all.
   *
   * With no watermark this is a full pull, paged. That is the first sync on a
   * device, and it is also what a restore falls back to, because
   * restoreBackup clears the mark. */
  const marks = await getWatermarks()
  const data = await fetchAllRows<RemoteTransaction>(
    'transactions',
    userId,
    await getSupabase(),
    marks.transactions ? { column: 'updated_at', after: marks.transactions } : null,
  )
  if (!data.length) return []

  const deletedMeta = await db.meta.get('deletedTxIds')
  // meta holds every kind of value; this key only ever holds tx_ids.
  const deletedSet = new Set((deletedMeta?.value ?? []) as string[])

  // Read local rows once and index them by txId. The previous version ran one
  // awaited indexed lookup per remote row, so a year of history meant thousands
  // of sequential IndexedDB round-trips on every sync.
  const byTxId = new Map<string, Transaction>()
  for (const t of await db.transactions.toArray()) {
    if (t.txId) byTxId.set(t.txId, t)
  }

  const toAdd: Transaction[] = []
  const toPut: Transaction[] = []
  const seen = new Set<string>() // guards against duplicate tx_ids inside one payload

  for (const row of data) {
    if (!hasTxId(row)) continue // skip rows without a stable key
    if (deletedSet.has(row.tx_id)) continue // skip locally-deleted transactions
    if (seen.has(row.tx_id)) continue
    seen.add(row.tx_id)

    const existing = byTxId.get(row.tx_id)
    const remotets = row.updated_at ? new Date(row.updated_at).getTime() : 0
    const localts = existing?.updatedAt ? new Date(existing.updatedAt).getTime() : 0

    if (!existing) {
      toAdd.push({ ...toDexieRecord(row) })
    } else if (first || (remotets > localts && existing.synced !== UNSYNCED)) {
      /* Never over a row this device has changed and not yet sent: that
         change goes up next and becomes the newest, wherever the clocks
         stand. Comparing stamps alone let a device whose clock ran ahead keep
         its own old copy over a correction made elsewhere, and let a pull
         land on top of an edit made while it was on its way. */
      // Spread `existing` first to mirror Dexie's partial .update(): fields the
      // remote row doesn't carry (recurringId, recurringPrevDate, …) survive.
      toPut.push({ ...existing, ...toDexieRecord(row) })
    }
  }

  // Two bulk writes instead of N single writes. Besides the IndexedDB savings,
  // this collapses N liveQuery notifications into 2, so the UI stops re-running
  // every transactions query once per synced row.
  /* A transaction can reach this ledger by another road while the pull is in
     flight: the other device tells this one of it directly
     (applyRemoteTransaction), and does not wait for a sync to end. So what is
     to be added is checked again at the moment it is written, in the same
     transaction - one that is there by then is not added twice, and is not
     counted as new either, or it would be announced twice. */
  let fresh: Transaction[] = []
  if (toAdd.length) {
    await db.transaction('rw', db.transactions, async () => {
      // Every row to add came from a cloud row with a tx_id (hasTxId), so each has one.
      const have = new Set(
        (
          await db.transactions
            .where('txId')
            .anyOf(toAdd.map(t => t.txId as string))
            .toArray()
        ).map(t => t.txId),
      )
      fresh = toAdd.filter(t => !have.has(t.txId))
      if (fresh.length) await db.transactions.bulkAdd(fresh)
    })
  }
  if (toPut.length) await db.transactions.bulkPut(toPut)

  /* After the write, never before. A watermark moved ahead of rows that were
     not stored is a gap nothing will ever go back for. */
  await advanceWatermark('transactions', newest(data, 'updated_at'))
  // What is new on this device, for whoever wants to say so (remoteToast.ts).
  return fresh
}

/**
 * What a row written from the cloud's has to carry to be taken for the cloud's
 * own: its syncedAt, the stamp the cloud has for it (see isUnsent). Nothing
 * for the tables that keep their own marks, nor for a row the cloud has no
 * stamp for - that one is unsent until it goes up with one.
 *
 * @param row  a row as Supabase returned it
 */
export function pulledMark(tableName: string, row: { updated_at?: string }): { syncedAt?: string } {
  return SMALL_TABLES[tableName] && row.updated_at ? { syncedAt: row.updated_at } : {}
}

/**
 * Write the cloud's copy of a row over this device's - unless this device's
 * has been written to since the pull looked at it.
 *
 * A pull reads a table, fetches, decides row by row, and writes; a person
 * saving is not made to wait for it. Without this the write lands over the
 * newer row with the older stamp, the save is gone, and nothing marks that it
 * ever happened. With it the newer row stays where it is, still unsent, and
 * the push that follows a pull (SyncManager, unsentTables) carries it up.
 *
 * Read and written in one transaction, so nothing can slip in between.
 *
 * @param before  the row as the pull read it
 * @returns whether it was written
 */
export async function updateIfUnchanged<L extends { updatedAt?: string | null; earnedAt?: string | null }>(
  dexieTable: LooseTable<L>,
  before: { id?: number; updatedAt?: string | null; earnedAt?: string | null },
  patch: Partial<L>,
): Promise<boolean> {
  return db.transaction('rw', dexieTable, async () => {
    const now = await dexieTable.get(before.id!)
    if (!now || versionOf(now) !== versionOf(before)) return false
    /* A patch of whole fields is an UpdateSpec. Dexie spells that type as
       key paths, which a whole row with nested values does not match field by
       field, so the patch is taken as what it is and handed over as one. */
    await dexieTable.update(before.id!, patch as UpdateSpec<L>)
    return true
  })
}

/**
 * An account's row from the cloud, as it is written over this device's copy:
 * everything but the balance, which this device works out for itself from the
 * opening and its own ledger (db/balances.ts reconcileBalances). The balance on
 * the row is the sending device's view, made before this one had heard of every
 * transaction it counts - or after it had heard of one this device has not.
 *
 * The opening comes from the cloud when it has one (033). When it has none:
 * on a first sync it is worked out again here, from the account's balance,
 * once the choice has been carried out; otherwise this device keeps its own.
 * The cloud's balance is taken only by a device that has no opening yet, as
 * the one figure it has to work one out from.
 *
 * @param patch  rowToAccount, and the pull's mark
 * @param local  this device's copy
 * @param row    as the cloud has it
 */
export function accountPatch(
  patch: LocalSyncedRow,
  local: { opening?: number | null } | null | undefined,
  row: Pick<RemoteAccount, 'opening_balance'>,
  first = false,
): LocalSyncedRow {
  const out = { ...patch }
  if (row.opening_balance != null && typeof out.opening === 'number') {
    delete out.balance
    return out
  }
  if (first) return { ...out, opening: null }
  if (typeof local?.opening === 'number') delete out.balance
  return out
}

/**
 * The bank of each account this device has never heard one for, taken from the
 * cloud whatever the stamps say.
 *
 * A device still on a version from before 045 reads an account without its bank
 * and calls itself up to date, so once it updates the pull has nothing newer to
 * bring. Left like that it would show the account without its bank, and could
 * send the row back with none. Not an edit: the row keeps its stamps.
 *
 * @param rows  the cloud's accounts
 */
export async function takeMissedBanks(rows: RemoteAccount[]) {
  const said = new Map(rows.filter(r => r.bank && r.sync_id).map(r => [r.sync_id!, r.bank!]))
  if (!said.size) return
  await db.transaction('rw', db.accounts, async () => {
    for (const a of await db.accounts.toArray()) {
      const bank = a.syncId ? said.get(a.syncId) : undefined
      if (!bank || a.bank !== undefined) continue
      await db.accounts.update(a.id!, { bank })
      // The write above was stamped as an edit (db/db.ts); this puts back the stamp it had.
      await db.accounts.update(a.id!, { updatedAt: a.updatedAt })
    }
  })
}

/**
 * Accounts whose opening this device knows and the cloud does not - every one,
 * the first time a device meets the cloud after 033 has run - put down to be
 * sent, so each device works from the same one. Stamped as an edit, because it
 * is the newest word on the row: a push carrying an older stamp than the
 * cloud's would be turned away (032).
 *
 * A database without the column says nothing here, and nothing is sent.
 *
 * @param rows  the cloud's accounts
 */
export async function sendOpeningsTheCloudLacks(rows: RemoteAccount[]) {
  for (const row of rows) {
    if (!('opening_balance' in row) || row.opening_balance != null || !row.sync_id) continue
    const local = await db.accounts.where('syncId').equals(row.sync_id).first()
    if (!local || typeof local.opening !== 'number' || isUnsent(local)) continue
    await db.accounts.update(local.id!, { updatedAt: new Date().toISOString() })
  }
}
