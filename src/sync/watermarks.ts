/** Where the last pull got to, and deletions pulled since. Part of sync/sync.ts. */

import { reconcileBalances } from '@/db/balances'
import db, { UNSYNCED, SYNCED_TABLES } from '@/db/db'

import { fetchAllRows } from './pull'
import { getSupabase } from './supabase'

import type { RemoteDeletion } from '@/types'

/** How far each stream has been read, as the newest updated_at (or deleted_at) seen. */
export type Watermarks = Record<string, string>

// ── Pull from Supabase ────────────────────────────────────────────────────────

/** How many rows to ask for at a time. */
export const PAGE = 1000

/**
 * How far the last sync got, per stream, as an ISO timestamp.
 *
 * ── Why the high-water mark is the MAX ROW SEEN, not "now" ──
 *
 * The obvious version stamps the clock when a sync finishes. That loses a row
 * written between the query returning and the clock being read, and it is
 * wrong by however far the phone's clock is from the server's - which on a
 * phone is a real quantity, not a rounding error.
 *
 * Taking the largest updated_at actually received has neither problem. It is
 * a value the SERVER produced, so it is in the server's own time; and
 * anything newer than the newest row seen is, by definition, still to come.
 * The worst case is re-reading a row, which is idempotent.
 *
 * ── Which streams may use one ──
 *
 * transactions and deletions, and nothing else. Both have their timestamp
 * written by Postgres - transactions by the set_updated_at trigger, deletions
 * by the tombstone's own default. The other six tables carry whatever the
 * client wrote, so a watermark over them would skip every row written by a
 * device whose clock runs slow. They are a few dozen rows; they get pulled in
 * full, for ever, and that is the right trade.
 */
export const WATERMARK_KEY = 'syncWatermark'

export async function getWatermarks() {
  const row = await db.meta.get(WATERMARK_KEY)
  // meta holds every kind of value; this key only ever holds the marks.
  return (row?.value ?? {}) as Watermarks
}

/** Only ever forward. An out-of-order write must not rewind the stream. */
export async function advanceWatermark(name: string, iso: string | null) {
  if (!iso) return
  const marks = await getWatermarks()
  if (marks[name] && marks[name] >= iso) return
  await db.meta.put({ key: WATERMARK_KEY, value: { ...marks, [name]: iso } })
}

/** Back to a full pull next time. Anything that rewrites the local database
 *  behind sync's back has to call this, or the delta will step over rows the
 *  new copy never had. */
export async function resetWatermarks() {
  await db.meta.delete(WATERMARK_KEY)
}

/**
 * Read the whole ledger again next time, but not the deletions.
 *
 * For a restore: the restored rows include ones deleted after the backup was
 * made, which are what the restore is for. Reading every deletion from the
 * start again re-applied those old deletions to them on the very next sync -
 * on this device, while another device that had heard of them live kept them,
 * and the two disagreed for good. Deletions this device has already applied
 * stay applied; only the ledger is read in full.
 */
export async function resetLedgerWatermark() {
  const marks = await getWatermarks()
  if (!marks.transactions) return
  const { transactions: _drop, ...rest } = marks
  await db.meta.put({ key: WATERMARK_KEY, value: rest })
}

/** The newest timestamp in a batch, for the watermark. Exported for the test:
 *  it is what decides how far the stream advances, so it is worth pinning. */
export function newest<K extends string>(
  rows: Array<Partial<Record<K, string | null>> | null | undefined>,
  column: K,
): string | null {
  let max: string | null = null
  for (const r of rows) {
    const v = r?.[column]
    if (v && (!max || v > max)) max = v
  }
  return max
}

/**
 * Rows deleted elsewhere, removed from here.
 *
 * A pull cannot tell "deleted" from "you already have it" by absence, so a
 * deletion has to arrive as its own row. Migration 014 writes one from an
 * AFTER DELETE trigger, which is why nothing in the client has to remember to
 * record them.
 *
 * The balances follow from what is left (db/balances.ts reconcileBalances),
 * not from reversing each row here. Reversing is what used to happen, and it
 * took the row off a balance that, as often as not, had already had it taken
 * off - by the deleting device, whose account row had arrived first. Nothing
 * is cascaded here either - each row the other device removed produced a
 * tombstone of its own, so the same set arrives, and cascading would double
 * up.
 */
export async function pullDeletions(userId: string) {
  const marks = await getWatermarks()
  const rows = await fetchAllRows<RemoteDeletion>(
    'deletions',
    userId,
    await getSupabase(),
    marks.deletions ? { column: 'deleted_at', after: marks.deletions } : null,
  )
  if (!rows.length) return

  let ledger = false
  for (const t of rows) {
    const key = t.row_key
    if (!key) continue

    if (t.table_name === 'transactions') {
      const tx = await db.transactions.where('txId').equals(key).first()
      if (!tx) continue
      /* Not a row this device has changed since and not yet sent - put back
         from Recently deleted a second after the delete went, say. Its
         tombstone can arrive after the Undo, and deleting it then undid the
         Undo. The row goes up next and the cloud has it again, the same rule
         a pull keeps for an unsent edit (pullTxs). */
      if (tx.synced === UNSYNCED) continue
      await db.transactions.delete(tx.id!)

      ledger = true
      continue
    }

    if (!SYNCED_TABLES.includes(t.table_name)) continue
    const table = db.table(t.table_name)
    const row = await table.where('syncId').equals(key).first()
    if (row) await table.delete(row.id)
  }

  if (ledger) await reconcileBalances()
  await advanceWatermark('deletions', newest(rows, 'deleted_at'))
}
