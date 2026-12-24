import { canTag, isOutside, sameTags, tagFields, tripFor } from '@/features/tags/lib/tags'
import { findInstallmentGroup, isInstallmentRow } from '@/features/transactions/lib/installments'
import { getBaseCurrency } from '@/shared/lib/money/money'
import { cleanTags, normalizeTag } from '@/shared/lib/tagWords'
import { cancelRemoteDelete, queueRemoteDelete } from '@/sync/sync'

import db, { UNSYNCED } from './db'

import type { Transaction, TripRow } from '@/types'

/**
 * Writing tags. What they are, and what a trip is, are
 * features/tags/lib/tags.ts; this is only putting them in the database.
 *
 * Nothing here moves money, so no balance is touched: each row's words change,
 * stamped so the change syncs. Everything that writes says what was there
 * before, for an Undo.
 */

/** A row's tags as they were, for an Undo. */
export interface Tagged {
  id: number
  tags: string[] | null
}

/** Write each row's tags, with the limits answer that follows from them. Call inside a transaction on both tables. */
async function put(rows: Array<{ id: number; tags: unknown }>, trips: TripRow[]) {
  const stamp = new Date().toISOString()
  for (const { id, tags } of rows)
    await db.transactions.update(id, { ...tagFields(tags, trips), updatedAt: stamp, synced: UNSYNCED })
}

/**
 * Put tags on entries, take them off, or both. Transfers are passed over. A
 * month of an installment plan stands for the whole plan, as it does when it
 * is filed under another category, and money back on a purchase goes with it.
 *
 * @returns what the rows that changed had before
 */
export async function changeTags(
  txs: Transaction[],
  { add = [], remove = [] }: { add?: string[]; remove?: string[] },
): Promise<Tagged[]> {
  const plus = cleanTags(add)
  const less = new Set(cleanTags(remove))
  return db.transaction('rw', db.transactions, db.trips, async () => {
    const trips = await db.trips.toArray()
    const all = txs.some(isInstallmentRow) ? await db.transactions.toArray() : []
    const ids = new Set<number>()
    for (const t of txs)
      for (const row of isInstallmentRow(t) ? findInstallmentGroup(t, all) : [t]) if (row.id != null) ids.add(row.id)
    const bought = new Set((await db.transactions.bulkGet([...ids])).map(t => t?.txId).filter(Boolean))
    const back = await db.transactions.filter(t => !!t.refundOf && bought.has(t.refundOf)).toArray()
    for (const t of back) ids.add(t.id!)
    const rows = (await db.transactions.bulkGet([...ids])).filter((t): t is Transaction => canTag(t))
    const before: Tagged[] = []
    const next: Array<{ id: number; tags: string[] }> = []
    for (const row of rows) {
      const tags = cleanTags([...(row.tags ?? []).filter(t => !less.has(t)), ...plus])
      if (sameTags(tags, row.tags)) continue
      before.push({ id: row.id!, tags: row.tags ?? null })
      next.push({ id: row.id!, tags })
    }
    await put(next, trips)
    return before
  })
}

/** Put rows' tags back as changeTags found them. */
export async function restoreTags(before: Tagged[]) {
  await db.transaction('rw', db.transactions, db.trips, async () => put(before, await db.trips.toArray()))
}

/** What to write on a new row for these tags, by the trips there are now. */
export async function fieldsFor(tags: string[]) {
  return tagFields(tags, tags.length ? await db.trips.toArray() : [])
}

/** Every row whose mark disagrees with its trips, put right: after a trip is changed, or two devices changed at once. */
async function settle(only?: string) {
  const trips = await db.trips.toArray()
  const wrong = await db.transactions
    .filter(t => (only ? !!t.tags?.includes(only) : true) && !!t.outsideLimits !== isOutside(t.tags, trips))
    .toArray()
  await put(
    wrong.map(t => ({ id: t.id!, tags: t.tags })),
    trips,
  )
  return wrong.length
}

/** Run once in a while (features/tags/components/TagSync.tsx): a trip changed on one device while another tagged offline. */
export const settleLimits = () => db.transaction('rw', db.transactions, db.trips, () => settle())

export interface TripInput {
  start?: string | null
  end?: string | null
  budget?: number | null
  outside?: boolean
}

/**
 * Give a tag its dates, its budget, or both. Neither is a plain tag again.
 *
 * @returns the row as it was, or null when it had none, for an Undo
 */
export async function saveTrip(rawTag: string, input: TripInput): Promise<TripRow | null> {
  const tag = normalizeTag(rawTag)
  if (!tag) throw new Error('A tag needs a name.')
  // A range typed back to front is still that range.
  const [start, end] = [input.start || null, input.end || input.start || null].sort((a, b) =>
    a && b ? a.localeCompare(b) : 0,
  )
  const budget = Number(input.budget) > 0 ? Number(input.budget) : null
  if (!start && !budget) return dropTrip(tag)
  const stamp = new Date().toISOString()
  return db.transaction('rw', db.transactions, db.trips, async () => {
    const was = tripFor(await db.trips.toArray(), tag)
    const next = {
      start: start || end ? (start ?? end) : null,
      end: start || end ? (end ?? start) : null,
      budget,
      currency: getBaseCurrency(),
      outside: input.outside ?? was?.outside ?? true,
      synced: UNSYNCED,
      updatedAt: stamp,
    }
    if (was?.id != null) await db.trips.update(was.id, next)
    else await db.trips.add({ tag, createdAt: stamp, ...next })
    await settle(tag)
    return was
  })
}

/** Take a tag's dates and budget off. Its entries keep the tag. Returns the row as it was. */
export async function dropTrip(tag: string): Promise<TripRow | null> {
  const { was, all } = await db.transaction('rw', db.transactions, db.trips, async () => {
    const rows = (await db.trips.toArray()).filter(t => t.tag === tag)
    await db.trips.bulkDelete(rows.map(t => t.id!))
    await settle(tag)
    return { was: tripFor(rows, tag), all: rows }
  })
  for (const row of all) if (row.syncId) await queueRemoteDelete('trips', { sync_id: row.syncId })
  return was
}

/** Put a trip back as it was (Undo): the row dropTrip or saveTrip returned. */
export async function restoreTrip(tag: string, was: TripRow | null) {
  if (!was) {
    await dropTrip(tag)
    return
  }
  if (was.syncId) await cancelRemoteDelete('trips', { sync_id: was.syncId })
  const { syncedAt: _sent, ...rest } = was
  await db.transaction('rw', db.transactions, db.trips, async () => {
    await db.trips.put({ ...rest, synced: UNSYNCED, updatedAt: new Date().toISOString() })
    await settle(was.tag)
  })
}

/**
 * Call a tag something else, everywhere. Renamed to one that exists, the two
 * become one; the dates and budget of the one already there are kept.
 *
 * @returns the name it ended up with
 */
export async function renameTag(from: string, to: string): Promise<string> {
  const next = normalizeTag(to)
  if (!next) throw new Error('A tag needs a name.')
  if (next === from) return from
  const gone = await db.transaction('rw', db.transactions, db.trips, async () => {
    const trips = await db.trips.toArray()
    const mine = trips.filter(t => t.tag === from)
    const taken = tripFor(trips, next)
    const stamp = new Date().toISOString()
    if (taken) await db.trips.bulkDelete(mine.map(t => t.id!))
    else for (const t of mine) await db.trips.update(t.id!, { tag: next, updatedAt: stamp, synced: UNSYNCED })
    const rows = await db.transactions.filter(t => !!t.tags?.includes(from)).toArray()
    await put(
      rows.map(t => ({ id: t.id!, tags: t.tags!.map(w => (w === from ? next : w)) })),
      await db.trips.toArray(),
    )
    return taken ? mine : []
  })
  for (const row of gone) if (row.syncId) await queueRemoteDelete('trips', { sync_id: row.syncId })
  return next
}

/** A tag taken off everything, with its dates and budget. No entry is deleted. */
export async function deleteTag(tag: string): Promise<{ rows: Tagged[]; trip: TripRow | null }> {
  const rows = await changeTags(await db.transactions.filter(t => !!t.tags?.includes(tag)).toArray(), {
    remove: [tag],
  })
  return { rows, trip: await dropTrip(tag) }
}

/** The tag back on everything it was on (Undo of deleteTag). */
export async function restoreTag(tag: string, { rows, trip }: { rows: Tagged[]; trip: TripRow | null }) {
  if (trip) await restoreTrip(tag, trip)
  await restoreTags(rows)
}
