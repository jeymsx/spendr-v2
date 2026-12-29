import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * An account's new name reaching everything that finds it by name.
 *
 * `db` is a small in-memory stand-in for the Dexie calls this module makes.
 */

type Row = Record<string, unknown> & { id: number }
const store: Record<string, Row[]> = {}

vi.mock('./db', () => {
  const table = (name: string) => {
    const read = (keep: (r: Row) => boolean) => ({ toArray: async () => store[name].filter(keep).map(r => ({ ...r })) })
    return {
      ...read(() => true),
      filter: read,
      where: (field: string) => ({
        // A goal's accounts are indexed one by one.
        equals: (v: unknown) =>
          read(r => (Array.isArray(r[field]) ? (r[field] as unknown[]).includes(v) : r[field] === v)),
      }),
      update: async (id: number, patch: Partial<Row>) => {
        Object.assign(store[name].find(r => r.id === id)!, patch)
      },
    }
  }
  const names = ['accounts', 'transactions', 'goals', 'recurring', 'templates', 'trash']
  return { default: Object.fromEntries(names.map(n => [n, table(n)])), UNSYNCED: 0 }
})

const { renameAccountElsewhere, renameAccountInTransactions } = await import('./renameAccount')

const OLD = '2026-10-01T00:00:00.000Z'

beforeEach(() => {
  Object.assign(store, { accounts: [], transactions: [], goals: [], recurring: [], templates: [], trash: [] })
})

/**
 * Transactions have no updating hook, so a rename that only changed the name
 * left the rows marked as already synced: no other device ever heard of it.
 */
describe('renameAccountInTransactions', () => {
  it('renames every place a transaction names the account, and marks each row to sync', async () => {
    const at = '2026-10-08T01:00:00.000Z'
    store.transactions = [
      { id: 1, account: 'BPI', synced: 1, updatedAt: OLD },
      { id: 2, fromAccount: 'BPI', toAccount: 'Cash', synced: 1, updatedAt: OLD },
      { id: 3, fromAccount: 'Cash', toAccount: 'BPI', synced: 1, updatedAt: OLD },
      { id: 4, account: 'Cash', synced: 1, updatedAt: OLD },
    ]
    await renameAccountInTransactions('BPI', 'BPI Payroll', at)
    expect(store.transactions).toEqual([
      { id: 1, account: 'BPI Payroll', synced: 0, updatedAt: at },
      { id: 2, fromAccount: 'BPI Payroll', toAccount: 'Cash', synced: 0, updatedAt: at },
      { id: 3, fromAccount: 'Cash', toAccount: 'BPI Payroll', synced: 0, updatedAt: at },
      // Untouched: nothing to push.
      { id: 4, account: 'Cash', synced: 1, updatedAt: OLD },
    ])
  })

  it('renames what a charge says it was paid with, and leaves another word there alone', async () => {
    store.transactions = [
      { id: 1, account: 'BPI', payment: 'BPI' },
      { id: 2, account: 'BPI', payment: 'QR' },
    ]
    await renameAccountInTransactions('BPI', 'BPI Payroll')
    expect(store.transactions.map(t => t.payment)).toEqual(['BPI Payroll', 'QR'])
  })
})

describe('renameAccountElsewhere', () => {
  const fill = () => {
    store.accounts = [
      { id: 1, name: 'Travel Fund', parentName: 'GoTyme', updatedAt: OLD },
      { id: 2, name: 'Rent', parentName: 'BPI', updatedAt: OLD },
    ]
    store.goals = [{ id: 1, accounts: ['Cash', 'GoTyme'], updatedAt: OLD }]
    store.recurring = [{ id: 1, account: 'GoTyme', toAccount: 'Cash', updatedAt: OLD }]
    store.templates = [{ id: 1, fromAccount: 'Cash', toAccount: 'GoTyme', updatedAt: OLD }]
    store.trash = [
      { id: 1, synced: 1, deletedAt: OLD, txs: [{ account: 'GoTyme' }, { account: 'Cash' }] },
      { id: 2, synced: 1, deletedAt: OLD, txs: [{ account: 'Cash' }] },
    ]
  }

  it('moves every sub-account, goal, bill, template and deleted entry that names it', async () => {
    fill()
    await renameAccountElsewhere('GoTyme', 'Everyday')
    expect(store.accounts.map(a => a.parentName)).toEqual(['Everyday', 'BPI'])
    expect(store.goals[0].accounts).toEqual(['Cash', 'Everyday'])
    expect(store.recurring[0]).toMatchObject({ account: 'Everyday', toAccount: 'Cash' })
    expect(store.templates[0]).toMatchObject({ fromAccount: 'Cash', toAccount: 'Everyday' })
    expect(store.trash[0]).toMatchObject({ synced: 0, txs: [{ account: 'Everyday' }, { account: 'Cash' }] })
    expect(store.trash[1]).toEqual({ id: 2, synced: 1, deletedAt: OLD, txs: [{ account: 'Cash' }] })
    expect(store.accounts[1].updatedAt).toBe(OLD)
    expect(Date.parse(store.accounts[0].updatedAt as string)).toBeGreaterThan(Date.parse(OLD) + 1000)
  })

  it('is only just newer than it was when the rename came from another device', async () => {
    fill()
    await renameAccountElsewhere('GoTyme', 'Everyday', { followed: true })
    const soon = '2026-10-01T00:00:00.001Z'
    for (const t of ['accounts', 'goals', 'recurring', 'templates', 'trash']) expect(store[t][0].updatedAt, t).toBe(soon)
  })
})
