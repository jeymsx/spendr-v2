// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Account, Transaction } from '@/types'

/*
 * The tables are read once and shared (db/held.ts). What matters is that a
 * component has them on its first render, hears about every write, and still
 * works when they are not kept. Dexie is stood in for: each live query is
 * held here, to be answered by hand.
 */
type Query = { read: () => Promise<unknown[]>; next: (rows: unknown[]) => void; error: (e: unknown) => void }
const queries: Query[] = []
const store: Record<string, unknown[]> = {}
let wrote: (parts: Record<string, unknown>) => void = () => {}

vi.mock('dexie', () => ({
  default: { on: (_event: string, fn: typeof wrote) => (wrote = fn) },
  liveQuery: (read: Query['read']) => ({
    subscribe: (to: { next: Query['next']; error: Query['error'] }) => {
      queries.push({ read, next: to.next, error: to.error })
      Promise.resolve(read()).then(to.next, to.error)
      return { unsubscribe: () => {} }
    },
  }),
}))
vi.mock('@/db/db', () => ({
  default: new Proxy(
    {},
    {
      get: (_t, name: string) => ({
        toArray: async () => store[name] ?? [],
        get: async (id: unknown) => (store[name] ?? []).find(r => (r as { id: unknown }).id === id),
      }),
    },
  ),
}))

const { dropHeld, heldRow, holdTables } = await import('@/db/held')
const { newestFirst, useMeta, useRow, useTable, useTables } = await import('./useTable')

const cash = { id: 1, name: 'Cash' } as Account
const bank = { id: 2, name: 'Bank' } as Account

/** Writes a table and answers whoever is listening, as Dexie does. */
async function write(name: string, rows: unknown[]) {
  store[name] = rows
  wrote({ [`idb://SpendrDB/${name}/`]: {} })
  await act(async () => {
    for (const q of queries) q.next(await q.read())
  })
}

afterEach(() => {
  cleanup()
  dropHeld()
  queries.length = 0
  for (const k of Object.keys(store)) delete store[k]
})

describe('a table in hand', () => {
  it('is there on the first render, and follows every write', async () => {
    store.accounts = [cash]
    await holdTables()
    const seen: Array<number | undefined> = []
    const { result } = renderHook(() => {
      const rows = useTable('accounts')
      seen.push(rows?.length)
      return rows
    })
    expect(seen[0]).toBe(1)
    await write('accounts', [cash, bank])
    expect(result.current).toEqual([cash, bank])
  })

  it('gives everyone the same rows, which nobody may change in place', async () => {
    store.accounts = [bank, cash]
    await holdTables()
    const a = renderHook(() => useTable('accounts'))
    const b = renderHook(() => useTable('accounts'))
    expect(a.result.current).toBe(b.result.current)
    expect(() => a.result.current!.sort()).toThrow()
  })

  it('is asked for by the component itself when it is not kept', async () => {
    store.accounts = [cash]
    const { result } = renderHook(() => useTable('accounts', []))
    expect(result.current).toEqual([])
    await waitFor(() => expect(result.current).toEqual([cash]))
  })
})

describe('useTables', () => {
  it('is worked out at once from what is in hand, and again when a table or a dependency changes', async () => {
    store.accounts = [cash, bank]
    store.debts = [{ id: 1 }]
    await holdTables()
    const { result, rerender } = renderHook(
      ({ name }) =>
        useTables(['accounts', 'debts'], (accs, debts) => accs.filter(a => a.name === name).length + debts.length, [
          name,
        ]),
      { initialProps: { name: 'Cash' } },
    )
    expect(result.current).toBe(2)
    rerender({ name: 'Nobody' })
    expect(result.current).toBe(1)
    await write('debts', [])
    expect(result.current).toBe(0)
  })
})

describe('useRow', () => {
  it('starts from what is in hand, and says null for one that is gone', async () => {
    store.accounts = [cash]
    await holdTables()
    expect(renderHook(() => useRow('accounts', 1)).result.current).toBe(cash)
    expect(renderHook(() => useRow('accounts', 9)).result.current).toBeNull()
  })

  it('never starts from a copy older than the last write', async () => {
    store.accounts = [cash]
    await holdTables()
    wrote({ 'idb://SpendrDB/accounts/': {} })
    expect(heldRow('accounts', 1)).toBeUndefined()
    expect(renderHook(() => useRow('accounts', 1)).result.current).toBeUndefined()
  })

  it('is null for an address with no number in it', async () => {
    await holdTables()
    const { result } = renderHook(() => useRow('accounts', NaN))
    await waitFor(() => expect(result.current).toBeNull())
  })
})

describe('useMeta', () => {
  it('tells a setting never set from one not read yet', async () => {
    store.meta = [{ key: 'displayName', value: 'Ana' }]
    const before = renderHook(() => useMeta('displayName'))
    expect(before.result.current).toBeUndefined()
    before.unmount()
    await holdTables()
    expect(renderHook(() => useMeta('displayName')).result.current).toBe('Ana')
    expect(renderHook(() => useMeta('other')).result.current).toBeNull()
  })
})

describe('newestFirst', () => {
  const tx = (id: number, date?: string) => ({ id, date }) as Transaction
  it('orders as the database does: by the field, then the id, without rows that have none', () => {
    const rows = [tx(1, '2026-01-01'), tx(2, '2026-02-01'), tx(3, '2026-01-01'), tx(4)]
    expect(newestFirst(rows, 'date').map(t => t.id)).toEqual([2, 3, 1])
    expect(rows.map(t => t.id)).toEqual([1, 2, 3, 4])
  })
  it('is worked out once for the same rows', () => {
    const rows = [tx(1, '2026-01-01')]
    expect(newestFirst(rows, 'date')).toBe(newestFirst(rows, 'date'))
  })
})
