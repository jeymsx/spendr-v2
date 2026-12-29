import { describe, it, expect, vi, beforeEach } from 'vitest'

/**
 * A restore, and what the small tables make of the rows it writes.
 *
 * Accounts, categories, debts, bills, templates, goals, badges, challenges and
 * folders send only the rows that have changed since the cloud last held them:
 * a row whose updatedAt is not its syncedAt (sync/sync.ts isUnsent). A backup is
 * a dump of the rows as they sat on the device that made it, syncedAt and all -
 * so a restore that left the note in place would mark every row as already
 * sent, to a cloud that has never seen the restored copy, and nothing would
 * ever go up. Restored rows have to come in without it.
 */

/** A row as the restore wrote it. */
type Row = { [field: string]: unknown; updatedAt?: string; name?: string }

/** What was written, by table: [method, rows]. */
let writes: Record<string, Array<[string, Row[]]>> = {}
/** What this device holds before the restore, by table. */
let held: Record<string, Row[]> = {}
/** Every delete the cloud was asked for. */
let queued: Array<[string, unknown]> = []
/** What was put in meta, by key. */
let metaPuts: Record<string, unknown> = {}

vi.mock('@/db/db', () => {
  const table = (name: string) => ({
    toArray: async (): Promise<Row[]> => held[name] ?? [],
    clear: async () => {},
    bulkAdd: async (rows: Row[]) => {
      ;(writes[name] ??= []).push(['bulkAdd', rows])
      return rows.length
    },
    bulkPut: async (rows: Row[]) => {
      ;(writes[name] ??= []).push(['bulkPut', rows])
      return rows.length
    },
    put: async (row: Row) => {
      if (name === 'meta') metaPuts[row.key as string] = row.value
    },
    get: async (): Promise<Row | undefined> => undefined,
    delete: async () => {},
  })
  // Any table asked for is made on first use, so the stand-in needs no list of them.
  const db = new Proxy<Record<string, unknown>>(
    {
      transaction: async (_mode: unknown, _tables: unknown, fn: () => Promise<unknown>) => fn(),
    },
    { get: (t, k) => (k in t ? t[k as string] : (t[k as string] = table(k as string))) },
  )
  return { default: db, UNSYNCED: 0, SYNCED: 1 }
})
vi.mock('@/sync/sync', () => ({
  queueRemoteDelete: vi.fn(async (table: string, match: unknown) => {
    queued.push([table, match])
  }),
  resetWatermarks: vi.fn(async () => {}),
  resetLedgerWatermark: vi.fn(async () => {}),
}))
vi.mock('@/features/achievements/lib/achievements', () => ({ PRIMED_META: 'achievementsPrimed' }))

const { buildBackupPayload, inspectBackup, restoreBackup } = await import('./backup')

const MARK = '2026-09-01T00:00:00.000Z'

/** A backup whose rows carry the mark of the device that made it. */
const backup = () => ({
  version: 2,
  accounts: [{ id: 1, name: 'Cash', syncId: 'a1', balance: 5, updatedAt: MARK, syncedAt: MARK }],
  categories: [{ id: 1, name: 'Food', type: 'expense', syncId: 'c1', updatedAt: MARK, syncedAt: MARK }],
  debts: [{ id: 1, name: 'Gelo', amount: 5, type: 'i_owe', syncId: 'd1', updatedAt: MARK, syncedAt: MARK }],
  recurring: [{ id: 1, name: 'Rent', syncId: 'r1', updatedAt: MARK, syncedAt: MARK }],
  templates: [{ id: 1, name: 'Lunch', syncId: 't1', updatedAt: MARK, syncedAt: MARK }],
  goals: [{ id: 1, name: 'Trip', target: 5, syncId: 'g1', updatedAt: MARK, syncedAt: MARK }],
  badges: [{ key: 'first-peso', earnedAt: MARK, synced: 1, syncedAt: MARK }],
  challenges: [{ id: 1, key: 'no-spend', syncId: 'ch1', updatedAt: MARK, syncedAt: MARK }],
  note_folders: [{ id: 1, name: 'Work', syncId: 'f1', updatedAt: MARK, syncedAt: MARK }],
  transactions: [{ id: 1, txId: 'tx1', type: 'expense', amount: 5, updatedAt: MARK }],
})

beforeEach(() => {
  writes = {}
  held = {}
  queued = []
  metaPuts = {}
})

describe('restoreBackup', () => {
  it("writes every small table's rows without the note of what the cloud last had, so each goes up once", async () => {
    await restoreBackup(backup())
    for (const t of [
      'accounts',
      'categories',
      'debts',
      'recurring',
      'templates',
      'goals',
      'challenges',
      'note_folders',
    ]) {
      const rows = writes[t].flatMap(([, r]) => r)
      expect(rows, t).toHaveLength(1)
      expect(rows[0], t).not.toHaveProperty('syncedAt')
    }
    // A badge is merged rather than replaced, and is marked the same way.
    expect(writes.badges[0][1][0]).not.toHaveProperty('syncedAt')
  })

  it('stamps them as changed now, which is the other half of being sent: updatedAt is no longer anything the cloud held', async () => {
    const before = Date.now()
    await restoreBackup(backup())
    const [account] = writes.accounts[0][1]
    expect(Date.parse(account.updatedAt!)).toBeGreaterThanOrEqual(before - 1000)
    expect(account.updatedAt).not.toBe(MARK)
  })

  it('keeps everything else about a row', async () => {
    await restoreBackup(backup())
    expect(writes.accounts[0][1][0]).toMatchObject({ id: 1, name: 'Cash', syncId: 'a1', balance: 5, synced: 0 })
    expect(writes.badges[0][1][0]).toMatchObject({ key: 'first-peso', earnedAt: MARK, synced: 0 })
  })

  /** The bank is kept apart from the name (045); a file from before that has none to give. */
  it('brings back the bank of each account, and reads a file that has none', async () => {
    const now = backup()
    Object.assign(now.accounts[0], { name: 'Travel Fund', bank: 'GoTyme' })
    await restoreBackup(now)
    expect(writes.accounts[0][1][0]).toMatchObject({ name: 'Travel Fund', bank: 'GoTyme' })
    writes = {}
    await restoreBackup(backup())
    expect(writes.accounts[0][1][0]).not.toHaveProperty('bank')
  })

  it('reads a backup from before the mark existed as it always did', async () => {
    const old = backup()
    for (const rows of [old.accounts, old.categories])
      for (const r of rows as Array<{ syncedAt?: string }>) delete r.syncedAt
    await restoreBackup(old)
    expect(writes.accounts[0][1][0]).not.toHaveProperty('syncedAt')
    expect(writes.accounts[0][1][0].name).toBe('Cash')
  })

  it('leaves alone a row that was only renamed since: deleting its new name in the cloud deletes the one just restored', async () => {
    held = {
      accounts: [{ id: 1, name: 'Wallet', syncId: 'a1' }],
      categories: [{ id: 1, name: 'Groceries', type: 'expense', syncId: 'c1' }],
      templates: [{ id: 1, name: 'Dinner', syncId: 't1' }],
      goals: [{ id: 1, name: 'Japan', syncId: 'g1' }],
    }
    const result = await restoreBackup(backup())
    expect(queued).toEqual([])
    expect(result).toMatchObject({ removedAccounts: 0, removedCategories: 0, removedGoals: 0 })
  })

  it('deletes what was made after the backup by its own id, and by name only without one', async () => {
    held = {
      accounts: [
        { id: 2, name: 'GCash', syncId: 'a2' },
        { id: 3, name: 'Old tin' },
      ],
      goals: [{ id: 2, name: 'Laptop', syncId: 'g2' }],
    }
    await restoreBackup(backup())
    expect(queued).toEqual([
      ['accounts', { sync_id: 'a2' }],
      ['accounts', { name: 'Old tin' }],
      ['goals', { sync_id: 'g2' }],
    ])
  })

  it('takes a section the file lacks as nothing said, not as everything deleted', async () => {
    held = {
      transactions: [{ id: 1, txId: 'mine' }],
      accounts: [{ id: 1, name: 'GCash', syncId: 'a2' }],
      categories: [{ id: 1, name: 'Pets', type: 'expense', syncId: 'c2' }],
      templates: [{ id: 1, name: 'Dinner', syncId: 't2' }],
    }
    const { debts } = backup()
    const result = await restoreBackup({ version: 2, debts })
    expect(queued).toEqual([])
    expect(metaPuts).not.toHaveProperty('deletedTxIds')
    expect(result.droppedTransactions).toBe(0)
  })
})

/**
 * What an account opened with, through a file and back. All figures are made up.
 *
 * A card in a file from before 1.10.4 can carry a balance its transactions do
 * not explain (features/accounts/lib/balance.ts openingOf). Restoring used to
 * work an opening out from it, and send it to every device as the newest word.
 */
describe('balances, through a backup and back', () => {
  const day = '2026-06-10T04:00:00.000Z'
  const txs = [
    { id: 1, txId: 'c1', type: 'expense', account: 'Test Card', amount: 900, date: day },
    { id: 2, txId: 'p1', type: 'transfer', fromAccount: 'Bank', toAccount: 'Test Card', amount: 800, date: day },
  ]
  const bank = { id: 1, name: 'Bank', type: 'bank', currency: 'PHP', syncId: 'b', opening: 5000, balance: 4200 }
  const good = { id: 2, name: 'Test Card', type: 'credit', currency: 'PHP', syncId: 'c', opening: 0, balance: -100 }
  const bad = { ...good, opening: -1600, balance: -1700 }
  const file = (...accounts: object[]) => ({ version: 2, accounts, transactions: txs })
  const restored = (name: string) => writes.accounts[0][1].find(a => a.name === name)!
  const added = () => writes.transactions.flatMap(([, rows]) => rows)

  it('keeps an account exactly as the file has it', async () => {
    await restoreBackup(file(bank, good))
    expect(restored('Bank')).toMatchObject({ opening: 5000, balance: 4200 })
    expect(restored('Test Card')).toMatchObject({ opening: 0, balance: -100 })
    expect(added()).toHaveLength(2)
  })

  it("takes the file's opening rather than working one out from its balance", async () => {
    await restoreBackup(file({ ...bank, balance: 9999 }))
    expect(restored('Bank')).toMatchObject({ opening: 5000, balance: 4200 })
  })

  it('works one out only for a file from before there were any', async () => {
    const { opening: _none, ...old } = bank
    await restoreBackup(file(old))
    expect(restored('Bank')).toMatchObject({ opening: 5000, balance: 4200 })
  })

  it('names a card that does not add up, and no other', () => {
    expect(inspectBackup(file(bank, good)).oddCards).toEqual([])
    const odd = [{ name: 'Test Card', currency: 'PHP', fileOwes: 1700, ledgerOwes: 100 }]
    expect(inspectBackup(file(bank, bad)).oddCards).toEqual(odd)
    const { opening: _none, ...old } = bad
    expect(inspectBackup(file(bank, old)).oddCards).toEqual(odd)
    // With no transactions in the file there is nothing to hold it against.
    expect(inspectBackup({ version: 2, accounts: [bad] }).oddCards).toEqual([])
  })

  it('never brings the wrong figure back by itself', async () => {
    await restoreBackup(file(bank, bad))
    expect(restored('Test Card')).toMatchObject({ opening: 0, balance: -100 })
  })

  it("keeps the file's figure when that is the answer, with a row that explains it", async () => {
    await restoreBackup(file(bank, bad), { keepOwed: ['Test Card'] })
    expect(restored('Test Card')).toMatchObject({ opening: 0, balance: -1700 })
    expect(added()).toHaveLength(3)
    expect(added()[2]).toMatchObject({ type: 'expense', account: 'Test Card', amount: 1600, adjust: 'correction' })
  })

  it('writes a file that adds up, even from a row that does not, and restores it as it was', async () => {
    held = { accounts: [bank, bad], transactions: txs }
    const payload = await buildBackupPayload()
    expect(payload.accounts.find(a => a.name === 'Test Card')).toMatchObject({ opening: 0, balance: -100 })
    expect(inspectBackup(JSON.stringify(payload)).oddCards).toEqual([])
    await restoreBackup(JSON.stringify(payload))
    expect(restored('Bank')).toMatchObject({ opening: 5000, balance: 4200 })
    expect(restored('Test Card')).toMatchObject({ opening: 0, balance: -100 })
  })
})
