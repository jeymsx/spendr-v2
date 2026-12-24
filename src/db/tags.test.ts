import { beforeEach, describe, expect, it, vi } from 'vitest'

import { isLimitSpend } from '@/features/transactions/lib/flows'

import type { Transaction, TripRow } from '@/types'

/** Tagging, and what a trip does to the limits, on a stand-in for the database. */

/** One table: the calls db/tags.ts makes, on a map. Rows go in and come out as copies, as Dexie's do. */
class FakeTable<R extends { id?: number }> {
  rows = new Map<number, R>()
  next = 1
  constructor(private stamp: (r: R) => R = r => r) {}
  async add(row: R) {
    const id = row.id ?? this.next++
    this.rows.set(id, this.stamp({ ...row, id }))
    return id
  }
  async put(row: R) {
    return this.add(row)
  }
  async update(id: number, patch: Partial<R>) {
    const row = this.rows.get(id)
    if (row) this.rows.set(id, { ...row, ...patch })
    return row ? 1 : 0
  }
  async get(id: number) {
    return this.rows.get(id)
  }
  async bulkGet(ids: number[]) {
    return ids.map(id => this.rows.get(id))
  }
  async bulkDelete(ids: number[]) {
    for (const id of ids) this.rows.delete(id)
  }
  async toArray() {
    return [...this.rows.values()]
  }
  async count() {
    return this.rows.size
  }
  filter(test: (r: R) => boolean) {
    return { toArray: async () => [...this.rows.values()].filter(test) }
  }
  clear() {
    this.rows.clear()
  }
}

const db = {
  transactions: new FakeTable<Transaction>(),
  // The real one gives every synced row a stable id as it is made (db/db.ts).
  trips: new FakeTable<TripRow>(r => ({ syncId: crypto.randomUUID(), ...r })),
  transaction: async (...args: unknown[]) => (args[args.length - 1] as () => Promise<unknown>)(),
}
vi.mock('./db', () => ({ default: db, UNSYNCED: 0 }))

const queued = { deletes: [] as unknown[], cancelled: [] as unknown[] }
vi.mock('@/sync/sync', () => ({
  queueRemoteDelete: async (table: string, match: object) => void queued.deletes.push([table, match]),
  cancelRemoteDelete: async (table: string, match: object) => void queued.cancelled.push([table, match]),
}))

const { changeTags, deleteTag, dropTrip, renameTag, restoreTag, restoreTags, restoreTrip, saveTrip, settleLimits } =
  await import('./tags')

const base: Transaction = {
  type: 'expense',
  amount: 100,
  date: '2026-07-04T04:00:00.000Z',
  category: 'Food',
  account: 'Cash',
  synced: 1,
  updatedAt: '2026-07-04T04:00:00.000Z',
}
const add = async (over: Partial<Transaction> = {}) => {
  const id = await db.transactions.add({ ...base, ...over })
  return (await db.transactions.get(id as number))!
}
const get = (t: Transaction) => db.transactions.get(t.id!)

beforeEach(() => {
  db.transactions.clear()
  db.trips.clear()
  queued.deletes = []
  queued.cancelled = []
})

describe('tagging entries', () => {
  it('adds and takes off, stamps the change so it syncs, and undoes', async () => {
    const a = await add()
    const b = await add({ tags: ['work'] })
    const before = await changeTags([a, b], { add: ['#Baguio Trip'] })
    expect((await get(a))?.tags).toEqual(['baguio-trip'])
    expect((await get(b))?.tags).toEqual(['work', 'baguio-trip'])
    expect((await get(a))?.synced).toBe(0)
    expect((await get(a))!.updatedAt! > base.updatedAt!).toBe(true)
    await restoreTags(before)
    expect((await get(a))?.tags).toBeNull()
    expect((await get(b))?.tags).toEqual(['work'])
  })
  it('leaves alone what already has it, and transfers', async () => {
    const a = await add({ tags: ['baguio'] })
    const t = await add({ type: 'transfer', fromAccount: 'Cash', toAccount: 'Bank', account: null })
    expect(await changeTags([a, t], { add: ['baguio'] })).toEqual([])
    expect((await get(a))?.synced).toBe(1)
    expect((await get(t))?.tags).toBeUndefined()
  })
  it('takes the money back on a purchase with it', async () => {
    const a = await add({ txId: 'hotel', amount: 1800 })
    const back = await add({ txId: 'back', amount: -300, refundOf: 'hotel' })
    await changeTags([a], { add: ['baguio'] })
    expect((await get(back))?.tags).toEqual(['baguio'])
    // On its own it can still be taken out.
    await changeTags([back], { remove: ['baguio'] })
    expect((await get(back))?.tags).toBeNull()
    expect((await get(a))?.tags).toEqual(['baguio'])
  })
  it('tags the whole of an installment plan', async () => {
    const months = []
    for (const n of [1, 2, 3])
      months.push(
        await add({ installmentId: 'p1', description: `Tent (${n}/3)`, date: `2026-0${6 + n}-04T04:00:00.000Z` }),
      )
    expect(await changeTags([months[1]], { add: ['camping'] })).toHaveLength(3)
    for (const m of months) expect((await get(m))?.tags).toEqual(['camping'])
  })
})

describe('trips', () => {
  it('takes its spending out of the limits, and puts it back when told to', async () => {
    const a = await add({ tags: ['baguio'] })
    expect(isLimitSpend(await get(a))).toBe(true)
    expect(await saveTrip('Baguio', { start: '2026-07-05', end: '2026-07-03', budget: 6000 })).toBeNull()
    const [trip] = await db.trips.toArray()
    expect(trip).toMatchObject({ tag: 'baguio', start: '2026-07-03', end: '2026-07-05', budget: 6000, outside: true })
    expect(isLimitSpend(await get(a))).toBe(false)
    // One tagged after it is out too, and one untagged is back in.
    const b = await add()
    await changeTags([b], { add: ['baguio'] })
    expect(isLimitSpend(await get(b))).toBe(false)
    await changeTags([b], { remove: ['baguio'] })
    expect(isLimitSpend(await get(b))).toBe(true)

    await saveTrip('baguio', { start: '2026-07-03', end: '2026-07-05', budget: 6000, outside: false })
    expect(await db.trips.count()).toBe(1)
    expect(isLimitSpend(await get(a))).toBe(true)
  })
  it('one day is a trip, and no dates and no budget is a plain tag', async () => {
    await saveTrip('dentist', { start: '2026-07-03' })
    expect((await db.trips.toArray())[0]).toMatchObject({ start: '2026-07-03', end: '2026-07-03', budget: null })
    await saveTrip('dentist', {})
    expect(await db.trips.count()).toBe(0)
    expect(queued.deletes).toHaveLength(1)
  })
  it('dropped, its entries keep the tag, and Undo brings it back', async () => {
    const a = await add({ tags: ['baguio'] })
    await saveTrip('baguio', { budget: 6000 })
    const was = await dropTrip('baguio')
    expect((await get(a))?.tags).toEqual(['baguio'])
    expect(isLimitSpend(await get(a))).toBe(true)
    await restoreTrip('baguio', was)
    expect(isLimitSpend(await get(a))).toBe(false)
    expect((await db.trips.toArray())[0].syncId).toBe(was!.syncId)
    expect(queued.cancelled).toHaveLength(1)
  })
  it('puts right a row another device tagged before it knew of the trip', async () => {
    const a = await add({ tags: ['baguio'] })
    await db.trips.add({ tag: 'baguio', budget: 6000, outside: true })
    expect(await settleLimits()).toBe(1)
    expect(isLimitSpend(await get(a))).toBe(false)
    expect(await settleLimits()).toBe(0)
  })
})

describe('a tag as a whole', () => {
  it('is renamed everywhere, its trip with it', async () => {
    const a = await add({ tags: ['work', 'baguio'] })
    await saveTrip('baguio', { budget: 6000 })
    expect(await renameTag('baguio', 'Baguio 2026')).toBe('baguio-2026')
    expect((await get(a))?.tags).toEqual(['work', 'baguio-2026'])
    expect((await db.trips.toArray())[0].tag).toBe('baguio-2026')
    expect(isLimitSpend(await get(a))).toBe(false)
  })
  it('renamed to one that exists, the two become one', async () => {
    const a = await add({ tags: ['bagiuo', 'baguio'] })
    await saveTrip('baguio', { budget: 6000 })
    await saveTrip('bagiuo', { budget: 1 })
    await renameTag('bagiuo', 'baguio')
    expect((await get(a))?.tags).toEqual(['baguio'])
    expect((await db.trips.toArray()).map(t => t.budget)).toEqual([6000])
    expect(queued.deletes).toHaveLength(1)
  })
  it('deleted, no entry goes with it, and Undo puts it all back', async () => {
    const a = await add({ tags: ['work', 'baguio'] })
    await saveTrip('baguio', { budget: 6000 })
    const was = await deleteTag('baguio')
    expect((await get(a))?.tags).toEqual(['work'])
    expect(await db.transactions.count()).toBe(1)
    expect(await db.trips.count()).toBe(0)
    expect(isLimitSpend(await get(a))).toBe(true)
    await restoreTag('baguio', was)
    expect((await get(a))?.tags).toEqual(['work', 'baguio'])
    expect(isLimitSpend(await get(a))).toBe(false)
  })
})
