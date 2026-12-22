/** Deletes the server still has to hear about, and the delete helpers callers use beside db.delete. Part of sync/sync.ts. */

import db from '@/db/db'

import { forgetSent } from './pushNotes'
import { getSupabase } from './supabase'

// ── Pending remote deletes ────────────────────────────────────────────────────
// Deleting a row locally has to delete it remotely too, or the next pull re-adds
// it — pullSimpleTable inserts any remote row it can't match locally. Doing that
// delete inline fails silently when offline, which on a phone is most of the
// time, so deletions are queued and retried until they land. Transactions
// already worked this way via deletedTxIds; this generalises it.

export const PENDING_KEY = 'pendingDeletes'

/** A delete the server has still to hear about: the table, and the columns that find the row. */
export interface PendingDelete {
  table: string
  match?: Record<string, unknown>
}

/**
 * Record that a row must be deleted from Supabase.
 * @param table  Supabase table name.
 * @param match  Column/value pairs identifying the row, e.g. { name }.
 */
export async function queueRemoteDelete(table: string, match: Record<string, unknown>) {
  // Read and written as one step: two tabs deleting at once each lost the other's entry.
  await db.transaction('rw', db.meta, async () => {
    const meta = await db.meta.get(PENDING_KEY)
    // meta holds every kind of value; this key only ever holds the queue.
    const list = (meta?.value ?? []) as PendingDelete[]
    await db.meta.put({ key: PENDING_KEY, value: [...list, { table, match }] })
  })
}

/**
 * Take back a remote delete that has not gone out yet - for a row that has
 * been put back (Recently deleted). Matched on every column the queued
 * delete names, so only a delete aimed at this row is dropped.
 *
 * @param row  column/value pairs the row can be known by
 */
export async function cancelRemoteDelete(table: string, row: Record<string, unknown>) {
  await db.transaction('rw', db.meta, async () => {
    const list = await getPendingDeletes()
    const kept = list.filter(
      p =>
        !(
          p.table === table &&
          Object.entries(p.match ?? {}).length > 0 &&
          Object.entries(p.match ?? {}).every(([k, v]) => row[k] !== undefined && row[k] === v)
        ),
    )
    if (kept.length !== list.length) await db.meta.put({ key: PENDING_KEY, value: kept })
  })
}

export async function getPendingDeletes() {
  const meta = await db.meta.get(PENDING_KEY)
  return (meta?.value ?? []) as PendingDelete[]
}

/** True when a pulled row is one we're still trying to delete.
 *
 * @param row  a row as Supabase returned it
 */
export function isPendingDelete(pending: PendingDelete[], table: string, row: object) {
  return pending.some(
    p =>
      p.table === table &&
      // Read by whatever columns the queued delete names, so any of the cloud's rows will do.
      Object.entries(p.match ?? {}).every(([k, v]) => (row as Record<string, unknown>)[k] === v),
  )
}

// Runs before the pull so a queued delete can't be undone by this very sync.
// Entries that fail stay queued; over-deleting is safe because the push that
// follows re-uploads every surviving local row - which is why a table that
// had a delete land is put back to wholly unsent below: a push now sends only
// the rows that have changed, and a survivor of an over-broad delete (two goals
// with one name) has not.
export async function flushPendingDeletes(userId: string) {
  const list = await getPendingDeletes()
  if (!list.length) return

  const landed = new Set<string>()
  /** The entries that went, by what they say. */
  const done = new Set<string>()
  for (const entry of list) {
    let q = (await getSupabase()).from(entry.table).delete().eq('user_id', userId)
    for (const [col, val] of Object.entries(entry.match ?? {})) q = q.eq(col, val)
    const { error } = await q
    if (error) {
      console.error('[sync] delete %s failed:', entry.table, error.message)
    } else {
      landed.add(entry.table)
      done.add(JSON.stringify(entry))
    }
  }
  /* Off the queue: what went, and nothing else. The queue is read again here,
     not overwritten with the list read before the deletes went out - a delete
     queued while they were on their way (a second category deleted a moment
     after the first) was lost that way, and the row came back. */
  await db.transaction('rw', db.meta, async () => {
    const now = await getPendingDeletes()
    await db.meta.put({ key: PENDING_KEY, value: now.filter(e => !done.has(JSON.stringify(e))) })
  })
  for (const table of landed) await forgetSent(table)
}

// ── Deletion helpers (call these alongside the local db.delete) ───────────────

// These queue rather than delete inline, so a deletion made offline still lands
// on the next successful sync instead of being quietly reverted by the pull.

/**
 * A debt, by its own id when it has one, and by nothing else then. It used to
 * go out by local_id as well, as a harmless extra - but the cloud's local_id
 * is the numbering of whichever device sent the row last, so deleting debt 5
 * here took somebody else's debt 5 with it, on every device.
 *
 * @param _userId  unused; callers hand in whatever user they hold, often none
 * @param syncId  the row's stable id, when it has one
 */
export async function deleteDebtRemote(
  _userId: string | null | undefined,
  debtId: number,
  syncId: string | null = null,
  queue: typeof queueRemoteDelete = queueRemoteDelete,
) {
  await queue('debts', syncId ? { sync_id: syncId } : { local_id: debtId })
}

/**
 * A goal, by its own id when it has one. Without this the next pull finds the
 * cloud's copy, sees a goal this device lacks, and puts it back.
 */
export async function deleteGoalRemote(name: string, syncId: string | null = null) {
  if (syncId) await queueRemoteDelete('goals', { sync_id: syncId })
  else if (name) await queueRemoteDelete('goals', { name })
}

/**
 * A bill, deleted remotely by the id that identifies it.
 *
 * ── The name is gone, and it cost a bill to learn why ──
 *
 * This used to queue a delete by NAME as well as by local_id, because
 * local_id shifts whenever the database is cleared and re-filled and a delete
 * aimed at a stale one matched nothing. The name always matched.
 *
 * It matched too much. A delete by name removes EVERY row with that name, and
 * the justification for that - "deleting one row too many is repaired by the
 * push that follows, which re-uploads every surviving local bill" - holds
 * only while a survivor exists locally. Delete the last local copy of a bill
 * that has duplicates on the server, and the name sweeps all of them: three
 * Spotify rows for one gesture, with nothing left to re-upload.
 *
 * sync_id is why the name is no longer needed. It is minted once, survives a
 * restore, and names exactly one row - which is the whole reason 011 exists.
 * local_id stays as a fallback for a row that predates stamping, and it can
 * only ever be wrong about ONE row.
 *
 * `queue` is injectable so this can be tested without a database - the calls
 * it makes ARE the behaviour, and they are what went wrong.
 *
 * @param _name  no longer used; kept so call sites read unchanged
 */
export async function deleteRecurringRemote(
  localId: number | null,
  _name?: string,
  syncId: string | null = null,
  queue: (table: string, match: Record<string, unknown>) => unknown = queueRemoteDelete,
) {
  if (syncId) {
    await queue('recurring', { sync_id: syncId })
    return
  }
  if (localId != null) await queue('recurring', { local_id: localId })
}

/**
 * An account, by its own id when it has one: renamed offline and then deleted,
 * its new name matches nothing in the cloud, and it came back under the old one.
 * The name is the fallback for a row from before stable ids.
 */
export async function deleteAccountRemote(name: string, syncId: string | null = null) {
  if (syncId) await queueRemoteDelete('accounts', { sync_id: syncId })
  else if (name) await queueRemoteDelete('accounts', { name })
}

/**
 * A category, by its own id when it has one.
 *
 * Categories are unique in the cloud on (user_id, name, type), so a second
 * "Food" made on a device was never a second row there - its push landed on
 * the first one's. Deleted by name, that copy took the real Food with it, on
 * every device, budget and all. By the stable id it matches only itself, and a
 * copy that never reached the cloud matches nothing, which is right. The name
 * is the fallback for a row from before stable ids.
 */
export async function deleteCategoryRemote(name: string, type: string, syncId: string | null = null) {
  if (syncId) {
    await queueRemoteDelete('categories', { sync_id: syncId })
    return
  }
  if (name) await queueRemoteDelete('categories', { name, type })
}

/**
 * A template, by its own id. Same change and same reason as
 * deleteRecurringRemote above: a delete by name removes every row that shares
 * one, and "the push re-uploads the survivors" is only true while a survivor
 * is left to re-upload.
 *
 * @param _name  no longer used; kept so call sites read unchanged
 */
export async function deleteTemplateRemote(
  localId: number,
  _name?: string,
  syncId: string | null = null,
  queue: (table: string, match: Record<string, unknown>) => unknown = queueRemoteDelete,
) {
  if (syncId) {
    await queue('templates', { sync_id: syncId })
    return
  }
  if (localId != null) await queue('templates', { local_id: localId })
}
