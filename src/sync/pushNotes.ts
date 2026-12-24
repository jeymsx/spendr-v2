/** Notes and trash, which push and pull on their own terms. Part of sync/sync.ts. */

import db, { SYNCED, TRASH_DAYS } from '@/db/db'

import { upsertWithoutUnknown } from './columns'
import { getPendingDeletes, isPendingDelete, queueRemoteDelete } from './deletes'
import { rowToNote, rowToTrash } from './fromRemote'
import { fetchAllRows } from './pull'
import { pullSimpleTable } from './pullSimple'
import { updateIfUnchanged } from './pullTxs'
import { SMALL_TABLES, noteIsUnsent, trashIsUnsent } from './push'
import { getSupabase } from './supabase'
import { noteToRow, trashToRow } from './toRemoteMore'

import type { PendingDelete } from './deletes'
import type { NoteRow, RemoteNote, TrashRow } from '@/types'

/**
 * Every row of the small tables - or of one - put down as not sent.
 *
 * Two uses, one idea: the note on a row that it was sent no longer holds.
 *
 *   a device adding what it has to an account that already has data (the
 *   first sync's "keep both"): its rows may carry a note that they were sent -
 *   to the account this device last synced with, which is not this one. The
 *   pull that follows marks the rows it matches as the account's own; what is
 *   still unmarked after it is what this device alone has, and goes up.
 *
 *   a table that has had a delete land in the cloud (flushPendingDeletes): the
 *   delete may have taken a row this device still has, and what the cloud lacks
 *   has to be sent again whether or not it has changed.
 *
 * @param only  a key of SMALL_TABLES; every one of them when it is left out
 */
export async function forgetSent(only?: string) {
  for (const [name, spec] of Object.entries(SMALL_TABLES)) {
    if (only && name !== only) continue
    await spec
      .table()
      .toCollection()
      .modify(row => {
        delete row.syncedAt
      })
  }
}

/**
 * Notes, up: only the ones changed since they last went.
 *
 * Not pushTable, which sends every row on every sync. A note is a document,
 * and a week of them re-sent each time the app comes to the front would be
 * all cost - so each goes when it has changed, and is marked when it has.
 *
 * Blank notes stay behind. A note is made the moment you tap the pencil, and
 * one opened and left without a word is thrown away (features/notes/lib/notes.ts); until it
 * has something in it, it is nobody's business but this device's.
 *
 * An edit made while the push was on its way keeps its mark: the row is
 * marked sent only if it is still the row that was sent.
 */
export async function pushNotes(userId: string) {
  const rows = (await db.notes.toArray()).filter(noteIsUnsent)
  if (!rows.length) return
  const opts = { onConflict: 'user_id,sync_id', ignoreDuplicates: false }
  const payload = rows.map(r => noteToRow(r, userId))
  const { error } = await (await getSupabase()).from('notes').upsert(payload, opts)
  if (error) {
    const { error: again } = await upsertWithoutUnknown('notes', payload, opts, error)
    if (again) throw new Error(`notes push: ${again.message}`)
  }
  await db.transaction('rw', db.notes, async () => {
    for (const r of rows) {
      const now = await db.notes.get(r.id!)
      if (!now) continue
      await db.notes.update(r.id!, now.updatedAt === r.updatedAt ? { synced: SYNCED, pushed: true } : { pushed: true })
    }
  })
}

/**
 * Notes, down: which ones changed, and then only those, whole.
 *
 * A first request for every note's id and stamp, and a second for the notes
 * that are new here or newer there - so a sync that finds nothing new moves a
 * few bytes a note, not every document. The stamps are the devices' own
 * (no trigger writes them, as for every table but transactions), which is
 * why this is a comparison per note and not a watermark.
 *
 * @param opts  a first sync takes the server's copy of
 *   every note both sides hold, as pullSimpleTable does
 */
export async function pullNotes(userId: string, pending: PendingDelete[], { first = false }: { first?: boolean } = {}) {
  const heads = await fetchAllRows<Pick<RemoteNote, 'id' | 'sync_id' | 'updated_at'>>(
    'notes',
    userId,
    await getSupabase(),
    null,
    'id,sync_id,updated_at',
  )
  if (!heads.length) return
  const local = new Map<string, NoteRow>()
  for (const n of await db.notes.toArray()) if (n.syncId) local.set(n.syncId, n)

  const want = heads
    .filter(h => {
      if (!h.sync_id || isPendingDelete(pending, 'notes', h)) return false
      const mine = local.get(h.sync_id)
      if (!mine || first) return true
      const theirs = h.updated_at ? new Date(h.updated_at).getTime() : 0
      const ours = mine.updatedAt ? new Date(mine.updatedAt).getTime() : 0
      return theirs > ours
    })
    .map(h => h.sync_id!)

  for (let i = 0; i < want.length; i += 100) {
    const { data, error } = await (
      await getSupabase()
    )
      .from('notes')
      .select('*')
      .eq('user_id', userId)
      .in('sync_id', want.slice(i, i + 100))
    if (error) throw new Error(`notes pull: ${error.message}`)
    // Untyped rows, as the table holds them (see fetchAllRows).
    for (const row of (data ?? []) as RemoteNote[]) {
      const mine = local.get(row.sync_id!)
      /* Not over a note that was written to while this was being read: the
         copy looked at above is from before the request, and a note being
         typed in does not wait. The newer words stay, still marked unsent,
         and go up in the push that follows. */
      if (mine?.id != null) await updateIfUnchanged(db.notes, mine, rowToNote(row))
      // Nor one deleted since `pending` was read (see pullSimpleTable).
      else if (!isPendingDelete(await getPendingDeletes(), 'notes', row)) await db.notes.add(rowToNote(row))
    }
  }
}

/**
 * Recently deleted, up: only what has not gone up yet.
 *
 * Not pushTable, which re-sends every row of a table on every sync. A
 * deletion is never edited, and each holds whole copies of the rows it took
 * - sending a month of them again every time would be all cost - so each
 * goes once, and is marked when it has.
 */
export async function pushTrash(userId: string) {
  // db.ts types the trash table loosely; what it holds are TrashRows (db/trash.ts).
  const rows = ((await db.trash.toArray()) as TrashRow[]).filter(trashIsUnsent)
  if (!rows.length) return
  const { error } = await (await getSupabase()).from('trash').upsert(
    rows.map(r => trashToRow(r, userId)),
    { onConflict: 'user_id,sync_id', ignoreDuplicates: false },
  )
  if (error) throw new Error(`trash push: ${error.message}`)
  await db.transaction('rw', db.trash, async () => {
    for (const r of rows) await db.trash.update(r.id!, { synced: SYNCED })
  })
}

/**
 * Recently deleted, down - and what has passed thirty days goes, here and
 * on the server, rather than arriving on a new device only to be purged the
 * first time Recently deleted is opened.
 */
export async function pullTrash(userId: string, pending: PendingDelete[], opts: { first?: boolean } = {}) {
  await pullSimpleTable('trash', db.trash, rowToTrash, null, userId, null, pending, opts)
  const cutoff = new Date(Date.now() - TRASH_DAYS * 86_400_000).toISOString()
  const old = await db.trash.where('deletedAt').below(cutoff).toArray()
  for (const e of old) if (e.syncId) await queueRemoteDelete('trash', { sync_id: e.syncId })
  if (old.length) await db.trash.bulkDelete(old.map(e => e.id!))
}
