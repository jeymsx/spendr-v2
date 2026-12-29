/** Every other table coming down, the server stamps, and badges. Part of sync/sync.ts. */

import db, { SYNCED } from '@/db/db'

import { getPendingDeletes, isPendingDelete } from './deletes'
import { fetchAllRows } from './pull'
import { accountPatch, pulledMark, sendOpeningsTheCloudLacks, takeMissedBanks, updateIfUnchanged } from './pullTxs'
import { followRename } from './push'
import { getSupabase } from './supabase'

import type { PendingDelete } from './deletes'
import type { LocalSyncedRow, SyncedTable } from './pushTable'
import type { RemoteAccount, RemoteBadge } from '@/types'

/** A row of one of the small tables as the cloud has it: what the pull reads of every one. */
export interface RemoteSyncedRow {
  id?: string
  sync_id?: string | null
  local_id?: number | null
  updated_at?: string
  name?: string | null
}

/** A local row found some other way than by id, or nothing. */
type Found = LocalSyncedRow | null | undefined

// findFn: optional async (row) => existing local record | null
// Used when a simple single-key lookup isn't enough (e.g. categories: name+type).
/**
 * @param nameKey  the one column a row is looked up by when it has no id here; only ever the name
 * @param findFn  when a single-key lookup is not enough (categories match on name AND type)
 * @param opts  `first`: this device's first sync with
 *   an account that already has data. The remote copy wins every match,
 *   whatever the timestamps say, and local_id is not a match at all - it is
 *   this device's own numbering, and the server's local_ids were written by
 *   other devices. See sync/firstSync.ts.
 */
export async function pullSimpleTable<R extends RemoteSyncedRow>(
  tableName: string,
  dexieTable: SyncedTable,
  fromRow: (row: R) => LocalSyncedRow,
  nameKey: 'name' | null,
  userId: string,
  findFn?: ((row: R) => Promise<Found> | Found) | null,
  pending: PendingDelete[] = [],
  { first = false }: { first?: boolean } = {},
) {
  const data = await fetchAllRows<R>(tableName, userId)
  if (!data.length) return

  // Every stable id the server knows about, for the collision test below.
  const remoteSyncIds = new Set(data.map(r => r.sync_id).filter(Boolean))

  /* Rows that have a stable id first, so a row without one meets them already
     on this device - which is how a stale twin is told apart (below). */
  data.sort((a, b) => (a.sync_id ? 0 : 1) - (b.sync_id ? 0 : 1))

  /* Remote rows that have no stable id, paired with the local row that turns
     out to be them. See the note by the push below: this is what stops the
     first sync after an upgrade duplicating the entire table. */
  const toStamp: Array<{ id: string; sync_id: string }> = []

  for (const row of data) {
    if (isPendingDelete(pending, tableName, row)) continue

    /* Identity first. A stamped row is found by its stamp and nothing else,
       because being findable is the entire job of having one. */
    const bySync = row.sync_id ? await dexieTable.where('syncId').equals(row.sync_id).first() : null

    /* A number is only this device's own count, and two devices offline both
       count to the same one: a debt added on each took the other's place, and
       one of the two was gone. So a row that has a stable id is matched on
       its number only when the name agrees as well. */
    const localId = first || bySync ? null : row.local_id
    const numbered = localId ? await dexieTable.get(localId) : null
    const existing = numbered && (!row.sync_id || (!!row.name && numbered.name === row.name)) ? numbered : null

    // Prefer a custom finder (compound key), fall back to single nameKey
    const byName =
      bySync || existing
        ? null
        : findFn
          ? await findFn(row)
          : nameKey && row.name
            ? await dexieTable.where(nameKey).equals(row.name).first()
            : null

    /* A weaker key matched a row that already carries a DIFFERENT stable id.
       Whether that is a collision turns on one question: is the local row's
       own id present on the server?

         it is      - this local row is already represented remotely, so the
                      row we are holding is a second one and local_id agreeing
                      is the coincidence. Refuse, and let it arrive as itself.

         it is not  - nobody has ever seen this local row's id, which is what
                      the v11 upgrade looks like from the other side: both
                      devices minted an id for a row that predates stamping
                      and neither knows about the other's. Adopt, and the two
                      converge on the server's.

       Refusing in that second case is what would turn every pre-existing row
       into a duplicate the first time a second device syncs - the exact
       failure this whole change exists to prevent. */
    const weak = existing ?? byName
    const collides = !!(row.sync_id && weak?.syncId && weak.syncId !== row.sync_id && remoteSyncIds.has(weak.syncId))

    /* The same question for a remote row with no stable id at all. If what it
       matched is in the cloud already under its own id, this row is a stale
       twin - a copy from before rows were stamped, found only by its name or
       number - and not that row. Stamping it fails on every sync (the id is
       taken), and on a first sync, where the cloud's copy wins whatever its
       age, it would put the old twin over the real one: a bill's price and
       due date from months ago. Passed over, not deleted: whether anything
       else still reads it is not this device's to know. */
    if (!row.sync_id && weak?.syncId && remoteSyncIds.has(weak.syncId)) continue

    const target = bySync ?? (collides ? null : weak)
    const remotets = row.updated_at ? new Date(row.updated_at).getTime() : 0
    const localts = target?.updatedAt ? new Date(target.updatedAt).getTime() : 0

    if (!target) {
      /* Or deleted here while this pull was on its way. `pending` was read
         before the first request went out, so a goal added and taken back a
         moment later was not on it, looked new, and came back. The queue is
         asked again, now that the row is known to be missing. */
      if (isPendingDelete(await getPendingDeletes(), tableName, row)) continue
      /* New to this device. If the remote row carries no stable id, the row
         we are about to create mints one - and the server would then have no
         way to recognise its own copy, so the next push would insert a
         second. Hand our id straight back. */
      const newId = await dexieTable.add({ ...fromRow(row), ...pulledMark(tableName, row) })
      const stamp = needsStamping(row, await dexieTable.get(newId))
      if (stamp) toStamp.push(stamp)
    } else {
      /* Adopt the remote identity even when the remote CONTENT is older.
         Identity is not content. Both devices minted their own syncId in the
         v11 upgrade, so for any row that predates this they hold two ids for
         one thing and have to converge on one - and the one already on the
         server is the one every other device will meet. Gate this behind the
         timestamp and the device holding the newer copy never yields, so the
         two never agree and every sync re-inserts. */
      /* The other direction, and the one that matters on a first sync.
       *
       * The push resolves conflicts on sync_id for the tables that moved to
       * it. A remote row with NO sync_id cannot satisfy that target, so it
       * can never be updated - the push inserts instead, and every row in the
       * table duplicates itself.
       *
       * That is the state every device is in the first time it runs after
       * 011: its rows are stamped locally and the server's copies are not.
       * So when this pull recognises an unstamped remote row as one we
       * already hold, it writes our id onto it - and the push a moment later
       * finds its twin exactly where it expects.
       *
       * Cheap, because it only ever fires for rows that have not been
       * stamped yet, and after the first successful sync there are none. */
      const stamp = needsStamping(row, target)
      if (stamp) toStamp.push(stamp)

      if (row.sync_id && target.syncId !== row.sync_id) {
        /* syncId alone, and that matters: db/db.ts treats a bookkeeping-only
           change as not an edit and leaves updatedAt where it is. Bumping it
           here would leave the row permanently newer than the copy it just
           synced from, so the real content could never arrive.

           And no syncedAt: taking the cloud's identity is not taking its
           content. Where the content is the cloud's too, the write below
           marks it; where this device's is newer it is still waiting to go,
           and marking it here would hide that. */
        await dexieTable.update(target.id!, { syncId: row.sync_id })
      }
      if (first || remotets > localts) {
        /* Marked as the cloud's own on the way in (see isUnsent), so a row
           that arrives is not sent straight back. And only if the row is
           still as it was when it was read: a pull takes a while, and a
           person saving in the meantime has a newer row than the one decided
           about here. That edit stays, and stays unsent. */
        const patch = { ...fromRow(row), ...pulledMark(tableName, row) }
        // The table's name says whose row this is.
        const wrote = await updateIfUnchanged(
          dexieTable,
          target,
          tableName === 'accounts' ? accountPatch(patch, target, row as unknown as RemoteAccount, first) : patch,
        )
        if (wrote && tableName === 'accounts' && target.name && row.name && target.name !== row.name) {
          await followRename(target.name, row.name)
        }
      }
    }
  }

  if (tableName === 'accounts') {
    await takeMissedBanks(data as unknown as RemoteAccount[])
    await sendOpeningsTheCloudLacks(data as unknown as RemoteAccount[])
  }

  await stampRemote(tableName, toStamp)
}

/**
 * Does this remote row need our stable id written onto it?
 *
 * One rule, reached from two directions - a remote row we recognised as one
 * we already hold, and one we had never seen and just added. Both come down
 * to the same three conditions, so it is one function rather than two
 * conditions that have to be kept in step:
 *
 *   the remote row has NO stable id, so a push resolving on sync_id can
 *   never address it and would insert a duplicate instead
 *
 *   the local row HAS one, so there is something to give
 *
 *   the remote row has a primary key to update by, which is how it is
 *   addressed - not by the id we are in the middle of giving it
 *
 * Exported for the test. It runs once per device per table and then never
 * again, which is exactly the kind of code nobody gets to observe twice.
 *
 * @param remote  a row as Supabase returned it
 * @param local  the local row it turned out to be
 */
export function needsStamping(
  remote: Pick<RemoteSyncedRow, 'id' | 'sync_id' | 'name'> | null | undefined,
  local?: { id?: number; syncId?: string | null } | null,
): { id: string; sync_id: string } | null {
  if (!remote || remote.sync_id) return null
  if (!remote.id || !local?.syncId) return null
  return { id: remote.id, sync_id: local.syncId }
}

/**
 * Write our stable ids onto remote rows that have none.
 *
 * An UPDATE by primary key, one row at a time - not an upsert. An upsert here
 * would be circular: the whole reason these rows need stamping is that they
 * cannot be addressed by the id we are trying to give them.
 *
 * Failures are logged and swallowed. This is a repair, not the sync: if it
 * does not land, the push behaves exactly as it did before it existed, and
 * the next pull tries again.
 */
async function stampRemote(tableName: string, rows: Array<{ id: string; sync_id: string }>) {
  if (!rows.length) return
  let done = 0
  for (const r of rows) {
    const { error } = await (
      await getSupabase()
    )
      .from(tableName)
      .update({ sync_id: r.sync_id })
      .eq('id', r.id)
      .is('sync_id', null) // never overwrite an id somebody else set
    if (error) {
      console.warn('[sync] %s: could not stamp a row:', tableName, error.message)
      return
    }
    done++
  }
  console.info('[sync] %s: stamped %d row(s) that predated syncId', tableName, done)
}

/**
 * Badges, merged rather than reconciled.
 *
 * pullSimpleTable cannot serve this table: it matches rows by `local_id` and
 * writes with `dexieTable.update(target.id, …)`, and badges have neither - the
 * badge's key is its primary key (see db/db.ts v10).
 *
 * The merge rule is also different, and simpler than last-write-wins: a badge
 * is earned or it is not, so the union is what both sides want, and where the
 * two disagree about WHEN, the earlier date is the true one. You did the thing
 * on the day you did it; syncing a second device later must not re-date it.
 *
 * Nothing is ever deleted here. A badge missing remotely is one this device
 * earned offline and has not pushed yet, not one that was taken away.
 */
export async function pullBadges(userId: string) {
  const data = await fetchAllRows<RemoteBadge>('badges', userId)
  if (!data.length) return

  for (const row of data) {
    if (!row.key) continue
    const local = await db.badges.get(row.key)
    const remoteAt = row.earned_at ?? null

    /* Quiet: it was celebrated, and announced, on the device that earned
       it. Here it is news only in the sense of arriving. */
    if (!local) {
      await db.badges.put({
        key: row.key,
        earnedAt: remoteAt,
        synced: SYNCED,
        silent: true,
        ...pulledMark('badges', row),
      })
      continue
    }

    // Earlier wins. A missing date on either side loses to a real one.
    const localAt = local.earnedAt ?? null
    const earliest = !localAt
      ? remoteAt
      : !remoteAt
        ? localAt
        : new Date(remoteAt) < new Date(localAt)
          ? remoteAt
          : localAt

    if (earliest !== localAt) {
      await db.badges.put({ ...local, earnedAt: earliest, synced: SYNCED, ...pulledMark('badges', row) })
    } else if (localAt && remoteAt && new Date(localAt).getTime() < new Date(remoteAt).getTime()) {
      /* This device's date is the earlier, so the cloud's is the wrong one and
         has to be corrected - by sending this one. A badge is only ever sent
         while it is unsent (see isUnsent), so it is put back to that: the
         whole-table push this used to be did it without being asked.
         Compared as instants, not as text: the cloud writes the same moment
         in another format, and that must not read as a difference. */
      await db.badges
        .where('key')
        .equals(row.key)
        .modify(b => {
          delete b.syncedAt
        })
    }
  }
}
