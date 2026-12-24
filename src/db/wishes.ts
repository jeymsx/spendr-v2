import { cleanLink, coolDaysFor, coolUntilFrom } from '@/features/wishlist/lib/wishes'
import { getBaseCurrency } from '@/shared/lib/money/money'
import { queueRemoteDelete, cancelRemoteDelete } from '@/sync/sync'

import db, { UNSYNCED } from './db'

import type { WishRow, WishStatus } from '@/types'

/**
 * The wishlist's writes. What a wish is, and the rules for how long it waits,
 * are features/wishlist/lib/wishes.ts; this is only putting them in the database.
 */

/**
 * Park a wish.
 *
 * @returns its id
 */
export async function addWish(
  {
    name,
    price,
    link = null,
    note = null,
    coolDays,
    coolUntil = null,
  }: {
    name: string
    price: number
    link?: string | null
    note?: string | null
    coolDays?: number
    coolUntil?: string | null
  },
  now = new Date(),
): Promise<number> {
  const currency = getBaseCurrency()
  const days = coolDays ?? coolDaysFor(price, currency)
  const stamp = now.toISOString()
  return db.wishes.add({
    name: String(name ?? '').trim(),
    price: Number(price) || 0,
    currency,
    link: cleanLink(link),
    note: note ? String(note).trim() || null : null,
    coolUntil: coolUntil ?? coolUntilFrom(days, now),
    status: 'waiting',
    decidedAt: null,
    txId: null,
    goalName: null,
    createdAt: stamp,
    updatedAt: stamp,
    synced: UNSYNCED,
  })
}

/** Change what a wish says, or when it is asked about. */
export async function updateWish(id: number, patch: Partial<WishRow>) {
  const next: Partial<WishRow> = { ...patch, synced: UNSYNCED }
  if ('link' in patch) next.link = cleanLink(patch.link)
  if ('name' in patch) next.name = String(patch.name ?? '').trim()
  await db.wishes.update(id, next)
}

/** Answer "Still want it?". Returns what it was before, for an Undo. */
export async function decideWish(
  id: number,
  status: 'bought' | 'skipped' | 'saving',
  extra: { txId?: string | null; goalName?: string | null } = {},
  now = new Date(),
) {
  const before = await db.wishes.get(id)
  if (!before) return null
  await db.wishes.update(id, {
    status,
    decidedAt: now.toISOString(),
    txId: extra.txId ?? before.txId ?? null,
    goalName: extra.goalName ?? before.goalName ?? null,
    synced: UNSYNCED,
  })
  return {
    status: before.status ?? 'waiting',
    decidedAt: before.decidedAt ?? null,
    txId: before.txId ?? null,
    goalName: before.goalName ?? null,
  }
}

/** Put a decision back as it was (Undo). */
export async function undoDecision(
  id: number,
  before: { status: WishStatus; decidedAt: string | null; txId: string | null; goalName: string | null },
) {
  await db.wishes.update(id, { ...before, synced: UNSYNCED })
}

/**
 * Bought, through Add expense: the wish named by its stable id is marked with
 * the expense that bought it.
 */
export async function markBought(syncId: string, txId: string | null) {
  if (!syncId) return
  const wish = await db.wishes.where('syncId').equals(syncId).first()
  if (wish?.id == null || wish.status === 'bought') return
  await decideWish(wish.id, 'bought', { txId })
}

/** Gone, from this device and the cloud. Returns the row, for an Undo. */
export async function deleteWish(id: number) {
  const row = await db.wishes.get(id)
  if (!row) return null
  // Queued first: a sync that finds the row gone has to find out why, or it puts it back.
  if (row.syncId) await queueRemoteDelete('wishes', { sync_id: row.syncId })
  await db.wishes.delete(id)
  return row
}

/**
 * Back as it was (Undo of a delete). Unsent, so it goes up again whether or
 * not the delete had reached the cloud.
 */
export async function restoreWish(row: WishRow) {
  if (!row) return
  if (row.syncId) await cancelRemoteDelete('wishes', { sync_id: row.syncId })
  const { syncedAt: _sent, ...rest } = row
  await db.wishes.put({ ...rest, synced: UNSYNCED, updatedAt: new Date().toISOString() })
}
