import { beforeEach, describe, expect, it, vi } from 'vitest'

import { alreadyLogged } from './already'
import { categoryOf, isSettled, missing } from './entry'
import { mergeLine } from './merge'
import { overdrawnBy, rowsFor, saveRows } from './save'

import type { ToLog } from './entry'
import type { SentEntry } from '@/features/logging/lib/smart/types'
import type { Category, Transaction } from '@/types'

const wrote = vi.hoisted(() => ({ rows: [] as unknown[], moved: [] as unknown[], categories: [] as unknown[] }))
vi.mock('@/db/db', () => ({
  UNSYNCED: 0,
  default: {
    transaction: (_mode: string, _tables: unknown, fn: () => Promise<void>) => fn(),
    transactions: { bulkAdd: async (r: unknown[]) => void wrote.rows.push(...r) },
    categories: {
      where: () => ({ equals: () => ({ first: async () => undefined }) }),
      add: async (c: unknown) => void wrote.categories.push(c),
    },
  },
}))
vi.mock('@/db/balances', () => ({ applyBalanceEffects: async (r: unknown[]) => void wrote.moved.push(...r) }))
vi.mock('@/db/txHelpers', () => ({ deleteTxGroup: async () => 0 }))

const entry = (over: Partial<ToLog> = {}): ToLog => ({
  key: '1.0',
  line: 1,
  said: 'jeep 26 cash',
  type: 'expense',
  what: 'Jeep',
  amount: 26,
  category: 'Transpo',
  account: 'Cash',
  toAccount: null,
  day: null,
  fee: null,
  ...over,
})
const categories = [
  { name: 'Transpo', type: 'expense' },
  { name: 'Others', type: 'expense' },
  { name: 'Income', type: 'inflow' },
] as Category[]
const now = new Date(2026, 11, 18, 10, 0, 0)

beforeEach(() => {
  wrote.rows = []
  wrote.moved = []
  wrote.categories = []
})

describe('what an entry still needs', () => {
  it('is the amount first, then the account, then where a transfer goes', () => {
    expect(missing(entry())).toBeNull()
    expect(missing(entry({ amount: null, account: null }))).toBe('amount')
    expect(missing(entry({ account: null }))).toBe('account')
    expect(missing(entry({ type: 'transfer' }))).toBe('toAccount')
    expect(missing(entry({ type: 'transfer', toAccount: 'Cash' }))).toBe('toAccount')
    expect(missing(entry({ type: 'transfer', toAccount: 'GCash' }))).toBeNull()
  })

  it('asks for help only about what the phone could not read', () => {
    expect(isSettled(entry({ amount: null, account: null }))).toBe(true)
    expect(isSettled(entry({ category: null }))).toBe(false)
    expect(isSettled(entry({ unknownAccount: 'bpi cred' }))).toBe(false)
    expect(isSettled(entry({ amounts: [500, 600] }))).toBe(false)
  })

  it('falls to Others, and to the first of its kind without one', () => {
    expect(categoryOf(entry({ category: null }), categories)).toBe('Others')
    expect(categoryOf(entry({ category: null, type: 'inflow' }), categories)).toBe('Income')
    // Renamed or gone since.
    expect(categoryOf(entry({ category: 'Gifts' }), categories)).toBe('Others')
  })
})

describe('logging the list', () => {
  it('writes what the add forms write, and leaves out what is skipped or not ready', () => {
    const rows = rowsFor(
      [
        entry(),
        entry({ key: '2.0', what: 'LRT', amount: null }),
        entry({ key: '3.0', what: 'Taho', skip: true }),
        entry({ key: '4.0', what: 'Hotel', amount: 2450, account: 'BPI', category: null, day: '2026-12-16' }),
      ],
      { day: '2026-12-17', categories, now },
    )
    expect(rows).toMatchObject([
      { type: 'expense', amount: 26, description: 'Jeep', category: 'Transpo', account: 'Cash', synced: 0 },
      { type: 'expense', amount: 2450, description: 'Hotel', category: 'Others', account: 'BPI' },
    ])
    expect(rows.map(r => new Date(r.date!).getDate())).toEqual([17, 16])
    expect(new Set(rows.map(r => r.txId)).size).toBe(2)
  })

  it('writes a transfer and its fee, and the category for the fee', async () => {
    const rows = rowsFor([entry({ type: 'transfer', what: '', toAccount: 'GCash', amount: 1000, fee: 15 })], {
      day: '2026-12-17',
      categories,
      now,
    })
    expect(rows).toMatchObject([
      { type: 'transfer', amount: 1000, fromAccount: 'Cash', toAccount: 'GCash' },
      { type: 'expense', amount: 15, category: 'Transfer Fee', account: 'Cash' },
    ])
    await saveRows(rows)
    expect(wrote.rows).toEqual(rows)
    expect(wrote.moved).toEqual(rows)
    expect(wrote.categories).toMatchObject([{ name: 'Transfer Fee' }])
  })

  it('writes nothing for nothing', async () => {
    await saveRows([])
    expect(wrote.rows).toEqual([])
  })

  it('says when it would take an account below zero, all of it together', () => {
    const rows = rowsFor([entry({ amount: 300 }), entry({ key: '2.0', amount: 250 })], {
      day: '2026-12-17',
      categories,
      now,
    })
    expect(overdrawnBy(rows, [{ name: 'Cash', type: 'cash', balance: 500 }])).toEqual({
      name: 'Cash',
      balance: 500,
      amount: 550,
    })
    expect(overdrawnBy(rows, [{ name: 'Cash', type: 'cash', balance: 550 }])).toBeNull()
    expect(overdrawnBy(rows, [{ name: 'Cash', type: 'credit', balance: 0 }])).toBeNull()
  })
})

describe('logged already', () => {
  const tx = (over: Partial<Transaction>) =>
    ({
      txId: 'a',
      type: 'expense',
      amount: 26,
      account: 'Cash',
      description: 'Jeep to work',
      category: 'Transpo',
      date: new Date(2026, 11, 17, 8).toISOString(),
      ...over,
    }) as Transaction
  const look = (e: ToLog[], txs: Transaction[]) => [...alreadyLogged(e, { day: '2026-12-17', txs }).keys()]

  it('is the same amount, account and day, called the same', () => {
    expect(look([entry()], [tx({})])).toEqual(['1.0'])
    expect(look([entry()], [tx({ amount: 27 })])).toEqual([])
    expect(look([entry()], [tx({ account: 'GCash' })])).toEqual([])
    expect(look([entry()], [tx({ date: new Date(2026, 11, 16, 8).toISOString() })])).toEqual([])
    expect(look([entry()], [tx({ description: 'Taho' })])).toEqual([])
    expect(look([entry()], [tx({ description: '' })])).toEqual(['1.0'])
    expect(look([entry({ day: '2026-12-16' })], [tx({})])).toEqual([])
  })

  it('looks past an account nobody gave', () => {
    expect(look([entry({ account: null })], [tx({})])).toEqual(['1.0'])
  })

  it('lets one row answer for one entry', () => {
    const twice = [entry(), entry({ key: '2.0' })]
    expect(look(twice, [tx({})])).toEqual(['1.0'])
    expect(look(twice, [tx({}), tx({ txId: 'b' })])).toEqual(['1.0', '2.0'])
  })
})

describe('what smart reading adds', () => {
  const sent = (over: Partial<SentEntry> = {}): SentEntry => ({
    line: 1,
    type: 'expense',
    what: 'jeep',
    amount: 26,
    category: 'Transpo',
    account: null,
    to: null,
    date: null,
    unsure: null,
    ...over,
  })

  it('fills what was empty and nothing else', () => {
    const [e] = mergeLine([entry({ category: null, what: 'Dyip papunta' })], [sent({ what: 'dyip', account: 'GCash' })])
    expect(e).toMatchObject({ category: 'Transpo', what: 'Dyip papunta', account: 'Cash' })
  })

  it('settles which of two amounts it was, unless it is not sure either', () => {
    const two = entry({ amount: null, amounts: [500, 600], category: 'Food' })
    expect(mergeLine([two], [sent({ amount: 600 })])[0]).toMatchObject({ amount: 600 })
    expect(mergeLine([two], [sent({ amount: 600 })])[0]).not.toHaveProperty('amounts')
    expect(mergeLine([two], [sent({ amount: 600, unsure: 'two amounts' })])[0].amount).toBeNull()
  })

  it('says a line is two things, when the phone could not tell', () => {
    const two = entry({ said: 'dinner 500 dessert 600', amount: null, amounts: [500, 600] })
    const out = mergeLine(
      [two],
      [sent({ what: 'dinner', amount: 500, category: 'Food' }), sent({ what: 'dessert', amount: 600 })],
    )
    expect(out.map(e => [e.key, e.what, e.amount, e.account])).toEqual([
      ['1.0', 'dinner', 500, 'Cash'],
      ['1.1', 'dessert', 600, 'Cash'],
    ])
    // Not over a line that was read.
    expect(mergeLine([entry()], [sent(), sent({ amount: 5 })])).toEqual([entry()])
  })

  it('leaves out what is not an expense, without dropping it', () => {
    expect(mergeLine([entry({ category: null })], [sent({ unsure: 'not an expense' })])).toMatchObject([{ skip: true }])
  })

  it('keeps what the phone had when nothing came back', () => {
    expect(mergeLine([entry()], [])).toEqual([entry()])
  })
})
