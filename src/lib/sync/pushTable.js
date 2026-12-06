/** Sending one table's unsent rows. Part of lib/sync.js. */

import db from '../../db/db'
import { supabase } from '../supabase'
import { isLocalIdConflict, isSyncIdConflict, upsertWithoutUnknown, versionOf } from './columns'

/**
 * Whether a row of the small tables has changed since the cloud and this
 * device last agreed on it - the only kind a push sends.
 *
 * ── Why a mark on the row ──
 *
 * These tables used to be sent whole, every row of the table on every push,
 * with the device's own timestamps. A device that had not looked at the cloud
 * for a while then wrote its stale copies of rows another device had changed
 * in the meantime, and its (older) timestamps did nothing to stop it: the
 * upsert replaces whatever is there. Last write won, whoever had last edited.
 *
 * Now a row carries `syncedAt`, the updatedAt it had when the cloud and this
 * device last held the same row - set by a pull for a row it brought in, and
 * by a push for a row it sent. Every edit moves updatedAt (the hook in
 * db/db.js), so a row whose updatedAt is not its syncedAt has been written
 * since, and is the only one worth sending. A row with no syncedAt has never
 * been seen by the cloud in this form - a new row, or one from before this
 * existed, which is sent once and marked.
 *
 * A row with no updatedAt at all (a badge's has only the day it was earned)
 * is unsent until it has been marked once, and not again.
 *
 * @param {Record<string, any>} row
 */
export function isUnsent(row) {
  if (!row.syncedAt) return true
  return row.updatedAt != null && row.updatedAt !== row.syncedAt
}

/**
 * What a push of one of the small tables would send, row by row: each local
 * record beside the cloud's row for it.
 *
 * The same selection is made by the push and by the look at what is left
 * (unsentTables), so what that look reports is exactly what a push would send
 * and nothing it would turn away.
 *
 * ── Two rows that are one ──
 *
 * Rows that share a conflict key (two accounts called Cash) are one row to the
 * cloud, and the first of them is the one it has always been sent as. That is
 * decided among ALL the rows, before the unsent ones are picked out: picking
 * first would let a duplicate that happened to be the only unsent one go up in
 * place of the row the cloud holds.
 *
 * @param {string} tableName
 * @param {import("dexie").Table<any, any>} dexieTable
 * @param {(r: any, userId: string) => Record<string, any>} toRow
 * @param {string} userId
 * @param {string} conflictCols
 * @returns {Promise<{pending: Array<{record: Record<string, any>, row: Record<string, any>}>, unstamped: number}>}  `unstamped`: unsent rows left behind for having no stable id to resolve on
 */
export async function unsentRows(tableName, dexieTable, toRow, userId, conflictCols) {
  const records = await dexieTable.toArray()
  // The usual answer, before a single row is mapped.
  if (!records.some(isUnsent)) return { pending: [], unstamped: 0 }

  let all = records.map(record => ({ record, row: toRow(record, userId) }))

  /* A row with no stable id cannot be upserted on one.
   *
   * The index behind `user_id,sync_id` is PARTIAL - `where sync_id is not
   * null` - so a null simply does not participate: it can never conflict,
   * and every push would insert another copy. One unstamped row would
   * duplicate itself on every sync, for ever.
   *
   * db.js v11 backfills every row and its creating hook stamps every new
   * one, so this should find nothing. It is here because the failure mode is
   * unbounded growth rather than an error. */
  let unstamped = 0
  if (conflictCols.includes('sync_id')) {
    unstamped = all.filter(p => !p.row.sync_id && isUnsent(p.record)).length
    all = all.filter(p => p.row.sync_id)
  }

  // Deduplicate rows by conflict key so Postgres never sees two rows with the
  // same conflict target in one batch ("cannot affect row a second time").
  const keys = conflictCols.split(',').filter(k => k !== 'user_id')
  if (keys.length > 0) {
    const seen = new Set()
    all = all.filter(({ row }) => {
      const key = keys.map(k => row[k]).join('|')
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }

  return { pending: all.filter(p => isUnsent(p.record)), unstamped }
}

/**
 * Note that rows went up: each one's syncedAt becomes the stamp it was sent
 * with, so it is not sent again until it is next changed.
 *
 * ── Only if it is still the row that was sent ──
 *
 * The push took its rows, then waited for the cloud. A row edited in that gap
 * has a newer updatedAt than the one that went, and marking it as sent would
 * make the edit look as though it had - for good, since nothing else would
 * ever move its stamp. So each row is read again, and marked only if its
 * version is still the one that was sent; an edited one keeps its old mark
 * and goes in the next push. The same rule pushNotes has for its `synced`.
 *
 * @param {string} tableName
 * @param {import("dexie").Table<any, any>} dexieTable
 * @param {Array<{record: Record<string, any>, row: Record<string, any>}>} sent
 */
async function markSent(tableName, dexieTable, sent) {
  // Badges are keyed by what they are; every other table by a number.
  const pk = tableName === 'badges' ? 'key' : 'id'
  await db.transaction('rw', dexieTable, async () => {
    for (const { record, row } of sent) {
      const at = record[pk]
      if (at == null) continue
      const now = await dexieTable.get(at)
      if (!now || versionOf(now) !== versionOf(record)) continue
      await dexieTable.update(at, { syncedAt: row.updated_at })
    }
  })
}

// conflictCols: the Supabase UNIQUE constraint columns to resolve on.
// Accounts and categories use their name-based constraints because the
// IndexedDB auto-increment counter does NOT reset on table.clear(), so
// local_ids can shift after a reset while names remain stable.
//
// And a rename is the price of that, which the retry below pays: the name on
// the row is then new to the cloud, and the stable id is what finds it.
/**
 * One of the small tables, up: the rows that have changed since they last
 * went (isUnsent), and for each that went, a note of it (markSent).
 *
 * @param {string} tableName
 * @param {import("dexie").Table<any, any>} dexieTable
 * @param {(r: any, userId: string) => Record<string, any>} toRow
 * @param {string} userId
 * @param {string} [conflictCols]
 */
export async function pushTable(tableName, dexieTable, toRow, userId, conflictCols = 'user_id,local_id') {
  /* Only the rows that have changed since they last went - see isUnsent. A
     table nothing was written to is no request at all. */
  const { pending, unstamped } = await unsentRows(tableName, dexieTable, toRow, userId, conflictCols)
  if (unstamped) {
    console.warn('[sync] %s: %d row(s) have no syncId and were not pushed', tableName, unstamped)
  }
  if (!pending.length) return

  const rows = pending.map(p => p.row)
  const opts = { onConflict: conflictCols, ignoreDuplicates: false }
  const { error } = await supabase.from(tableName).upsert(rows, opts)
  if (!error) { await markSent(tableName, dexieTable, pending); return }

  /** What the next attempt sends, and why the last one failed. @type {Array<Record<string, any>>} */
  let sending = rows
  /** @type {any} */
  let failure = error

  /* Retry without local_id. It is a convenience, not an identity: the pull
     looks a row up by local_id first and falls straight back to its name, so
     a row that arrives with none still reconciles. Losing it costs a lookup;
     letting the push throw costs every table after this one. */
  if (isLocalIdConflict(failure.message) && !conflictCols.includes('local_id')) {
    const withoutLocalId = sending.map(({ local_id: _drop, ...rest }) => rest)
    const retry = await supabase.from(tableName).upsert(withoutLocalId, opts)
    if (!retry.error) {
      console.warn(
        '[sync] %s: a renamed row collided on local_id, so it was pushed without one.'
        + ' Run 008_rename_safe_sync.sql to stop this recurring: %s',
        tableName, failure.message,
      )
      await markSent(tableName, dexieTable, pending)
      return
    }
    // Whatever it ran into next - on a database that has not had 008, that is
    // the stable id's index, a rename having tripped both.
    sending = withoutLocalId
    failure = retry.error
  }

  /* A column the table does not have yet, left out and tried again. This runs
     before the stable-id retry below on purpose: Postgres checks the columns
     before it looks at a single row, so a row can only meet the id's index
     once the unknown columns are gone - the refusal that matters may be the
     second one. */
  const net = await upsertWithoutUnknown(tableName, sending, opts, failure)
  if (!net.error) { await markSent(tableName, dexieTable, pending); return }
  sending = net.rows
  failure = net.error

  /* A renamed account or category, or goal: resolve on the stable id instead.
     See isSyncIdConflict - the name the upsert resolves on matches nothing
     after a rename, so Postgres INSERTs a row carrying a sync_id that is
     already there, and no push on the name can succeed. On (user_id, sync_id)
     the same row is found and its name is what changes.

     Only the rows that have one: on this conflict target a row with none can
     never match, and would insert a copy of itself on every push. They stay
     marked as unsent and go with the next push, once the rename has landed
     and the name resolves again. */
  if (failure && isSyncIdConflict(failure.message) && !conflictCols.includes('sync_id')) {
    /** @type {Set<string>} */
    const seen = new Set()
    const unique = sending.filter(r => {
      if (!r.sync_id || seen.has(r.sync_id)) return false
      seen.add(r.sync_id)
      return true
    })
    if (unique.length) {
      const byId = await supabase.from(tableName).upsert(unique, { ...opts, onConflict: 'user_id,sync_id' })
      if (!byId.error) {
        console.warn('[sync] %s: a renamed row was pushed on its syncId, its name having matched nothing.', tableName)
        await markSent(tableName, dexieTable, pending.filter(p => p.row.sync_id))
        return
      }
      failure = byId.error
    }
  }

  throw new Error(`${tableName} push: ${failure.message}`)
}
