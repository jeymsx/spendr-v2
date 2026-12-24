import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Transaction } from '@/types'

/** Putting names and categories right in one go, and the way back, on a stand-in for the database. */

const rows = new Map<number, Transaction>()
const table = {
  bulkGet: async (ids: number[]) => ids.map(id => rows.get(id)),
  update: async (id: number, patch: Partial<Transaction>) => {
    const row = rows.get(id)
    if (row) rows.set(id, { ...row, ...patch })
    return row ? 1 : 0
  },
  filter: (test: (t: Transaction) => boolean) => ({ toArray: async () => [...rows.values()].filter(test) }),
}
const db = {
  transactions: table,
  transaction: async (...args: unknown[]) => (args[args.length - 1] as () => Promise<unknown>)(),
}
vi.mock('../db', () => ({ default: db, UNSYNCED: 0, SYNCED: 1 }))
vi.mock('@/db/db', () => ({ default: db, UNSYNCED: 0, SYNCED: 1 }))

const { amendEntries, unamend } = await import('./edits')

const OLD = '2026-07-04T04:00:00.000Z'
const put = (id: number, over: Partial<Transaction> = {}) =>
  rows.set(id, {
    id,
    txId: `t${id}`,
    type: 'expense',
    amount: 180,
    description: 'Jollibee',
    category: 'Others',
    account: 'Cash',
    date: OLD,
    updatedAt: OLD,
    synced: 1,
    ...over,
  })
/** An entry without the two marks every write leaves. */
const plain = (id: number) => {
  const { updatedAt: _at, synced: _synced, ...rest } = rows.get(id)!
  return rest
}

beforeEach(() => rows.clear())

describe('amendEntries', () => {
  it('changes only the name and the category, and marks the entry to sync', async () => {
    put(1, { description: 'Jolibee' })
    const was = plain(1)
    await amendEntries([{ id: 1, category: 'Food', description: 'Jollibee' }])
    expect(plain(1)).toEqual({ ...was, category: 'Food', description: 'Jollibee' })
    expect(rows.get(1)!.synced).toBe(0)
    expect(rows.get(1)!.updatedAt! > OLD).toBe(true)
  })

  it('writes nothing for an entry that is right already', async () => {
    put(1, { category: 'Food' })
    expect(await amendEntries([{ id: 1, category: 'Food' }])).toEqual([])
    expect(rows.get(1)!.updatedAt).toBe(OLD)
  })

  it('passes over an entry deleted in the meantime', async () => {
    put(2)
    expect(
      await amendEntries([
        { id: 1, category: 'Food' },
        { id: 2, category: 'Food' },
      ]),
    ).toHaveLength(1)
    expect(rows.has(1)).toBe(false)
  })

  it('takes money back with its purchase, and leaves one filed elsewhere', async () => {
    put(1)
    put(2, { type: 'inflow', refundOf: 't1' })
    put(3, { type: 'inflow', refundOf: 't1', category: 'Gifts' })
    put(4, { type: 'inflow', refundOf: 't9' })
    await amendEntries([{ id: 1, category: 'Food' }])
    expect([1, 2, 3, 4].map(id => rows.get(id)!.category)).toEqual(['Food', 'Food', 'Gifts', 'Others'])
  })
})

describe('unamend', () => {
  it('puts back exactly what was there, no category included', async () => {
    put(1, { description: 'Jolibee', category: undefined })
    put(2)
    put(3, { type: 'inflow', refundOf: 't2' })
    const was = [1, 2, 3].map(plain)
    const before = await amendEntries([
      { id: 1, category: 'Food', description: 'Jollibee' },
      { id: 2, category: 'Food' },
    ])
    await unamend(before)
    expect([1, 2, 3].map(plain)).toEqual(was)
    expect(rows.get(1)!.synced).toBe(0)
  })

  it('leaves what was edited since, and what was deleted since', async () => {
    put(1, { description: 'Jolibee' })
    put(2)
    const before = await amendEntries([
      { id: 1, category: 'Food', description: 'Jollibee' },
      { id: 2, category: 'Food' },
    ])
    rows.set(1, { ...rows.get(1)!, category: 'Gifts' })
    rows.delete(2)
    await unamend(before)
    expect(rows.get(1)).toMatchObject({ category: 'Gifts', description: 'Jolibee' })
    expect(rows.has(2)).toBe(false)
  })
})
