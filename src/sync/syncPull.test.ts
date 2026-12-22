import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import type { RemoteTransaction } from '@/types'

/**
 * What another device's change does on this one.
 *
 * pullChanges is what the live stream calls. Three things matter about it and
 * each was a way to get it wrong:
 *
 *   it brings down what is new, and says which transactions those were - the
 *   toast is made from that, so a device never announces its own work
 *
 *   it writes nothing to the cloud: a full sync pushes every row of the small
 *   tables, the stream sends each of those writes to every device, and a
 *   device that answered each with a push of its own would start two devices
 *   passing the same rows back and forth for ever
 *
 *   what it writes to this device is marked as the cloud's, so the watcher of
 *   local changes does not take a pull for something you did, and push it
 */

/** A row of any table, local or remote, as these fakes hold it. */
type Row = Record<string, unknown>
/** A stand-in method: whatever it is called with, it answers. */
type Method = (...args: never[]) => unknown
/** An answer from the cloud, as the query builder hands it to `then`. */
type Answer = { data: unknown; error: unknown }

/** What the fake server holds, by table. */
let server: Record<string, Row[]> = {}
/** Every call that would change the server. */
let serverWrites: string[] = []
/** Every table the code asked the cloud about, in order. */
let asked: string[] = []
/** Whether the cloud's writes were open when a row went into the ledger. */
let remoteWhileWriting: boolean[] = []
const metaStore = new Map<string, Row>()
let localTxs: Row[] = []
/** Run once, just after the pull has read the ledger: another road putting a row in while the pull is in flight. */
let duringPull: (() => void) | null = null

const { isWritingRemote } = await import('./syncSignal')

/** What an empty stand-in answers with. */
const none: undefined = undefined
const noRows = (): Row[] => []

/** A table that is empty and takes whatever it is asked: any method not named is a call that does nothing. */
function emptyTable(): Record<string, Method> {
  const chain: Record<string, Method> = new Proxy<Record<string, Method>>(
    {
      first: async () => none,
      toArray: async () => noRows(),
      count: async () => 0,
      modify: async () => 0,
      delete: async () => 0,
    },
    { get: (t, k) => (k in t ? t[k as string] : () => chain) },
  )
  return {
    toArray: async () => noRows(),
    get: async () => none,
    put: async () => 1,
    add: async () => 1,
    update: async () => 1,
    delete: async () => none,
    bulkAdd: async () => 0,
    bulkPut: async () => 0,
    bulkDelete: async () => none,
    count: async () => 0,
    where: () => chain,
    filter: () => chain,
    toCollection: () => chain,
  }
}

/** The folders on this device. */
let localFolders: Row[] = []
/** The accounts and goals on this device, for what a push sends. */
let localAccounts: Row[] = []
let localGoals: Row[] = []
/** The transactions not yet sent. */
let unsyncedTxs: Row[] = []

vi.mock('@/db/db', () => {
  const base: Record<string, unknown> = {
    /* Indexed by syncId alone, like the real one (db.ts): asking for any other
       key does not come back empty, it throws. */
    note_folders: {
      ...emptyTable(),
      toArray: async () => localFolders,
      get: async (id: number) => localFolders.find(f => f.id === id),
      // A new row is given a stable id on the way in, as db.ts's creating hook does.
      add: async (row: Row) => {
        const id = localFolders.length + 1
        localFolders.push({ ...row, syncId: row.syncId ?? `minted-${id}`, id })
        return id
      },
      update: async (id: number, patch: Row) => {
        const at = localFolders.findIndex(f => f.id === id)
        if (at < 0) return 0
        localFolders[at] = { ...localFolders[at], ...patch }
        return 1
      },
      where: (key: string) => {
        if (key !== 'syncId')
          throw Object.assign(new Error(`KeyPath ${key} on object store note_folders is not indexed`), {
            name: 'SchemaError',
          })
        return { equals: (v: string) => ({ first: async () => localFolders.find(f => f.syncId === v) }) }
      },
    },
    accounts: { ...emptyTable(), toArray: async () => localAccounts },
    goals: { ...emptyTable(), toArray: async () => localGoals },
    meta: {
      get: async (k: string) => metaStore.get(k),
      put: async (r: Row & { key: string }) => {
        metaStore.set(r.key, r)
        return r.key
      },
    },
    transactions: {
      ...emptyTable(),
      toArray: async () => {
        const snapshot = [...localTxs]
        if (duringPull) {
          const run = duringPull
          duringPull = null
          run()
        }
        return snapshot
      },
      bulkAdd: async (rows: Row[]) => {
        remoteWhileWriting.push(isWritingRemote())
        localTxs.push(...rows)
        return rows.length
      },
      bulkPut: async () => 0,
      bulkGet: async (ids: unknown[]) => ids.map(id => localTxs.find(tx => tx.id === id)),
      where: (key: string) => ({
        equals: (v: string) => ({ first: async () => localTxs.find(tx => tx[key] === v) }),
        anyOf: (keys: unknown[]) => ({
          modify: async () => 0,
          toArray: async () => localTxs.filter(tx => keys.includes(tx[key])),
        }),
      }),
      add: async (row: Row) => {
        remoteWhileWriting.push(isWritingRemote())
        localTxs.push({ ...row, id: localTxs.length + 100 })
        return 1
      },
      put: async (row: Row) => {
        remoteWhileWriting.push(isWritingRemote())
        localTxs = localTxs.map(tx => (tx.id === row.id ? row : tx))
        return row.id
      },
    },
    transaction: async (_mode: unknown, _tables: unknown, fn: () => Promise<unknown>) => fn(),
  }
  // Any table not named above is an empty one, made the first time it is asked for.
  const db = new Proxy(base, { get: (t, k) => (k in t ? t[k as string] : (t[k as string] = emptyTable())) })
  return {
    default: db,
    dbReady: Promise.resolve(),
    SYNCED: 1,
    UNSYNCED: 0,
    SYNCED_TABLES: [
      'accounts',
      'categories',
      'debts',
      'recurring',
      'templates',
      'goals',
      'challenges',
      'trash',
      'notes',
      'note_folders',
    ],
    TRASH_DAYS: 30,
    getUnsyncedTxs: async () => unsyncedTxs,
  }
})

vi.mock('./supabase', () => {
  const from = (table: string) => {
    asked.push(table)
    const builder: Record<string, Method> = {
      select: () => builder,
      eq: () => builder,
      gt: () => builder,
      gte: () => builder,
      in: () => builder,
      order: () => builder,
      limit: () => builder,
      is: () => builder,
      not: () => builder,
      range: (from: number, to: number) => ({
        then: (res: (a: Answer) => unknown) => res({ data: (server[table] ?? []).slice(from, to + 1), error: none }),
      }),
      single: async () => ({ data: none, error: { code: 'PGRST116' } }),
      maybeSingle: async () => ({ data: none, error: none }),
      upsert: async () => {
        serverWrites.push(`upsert ${table}`)
        return { error: none }
      },
      insert: async () => {
        serverWrites.push(`insert ${table}`)
        return { error: none }
      },
      update: () => {
        serverWrites.push(`update ${table}`)
        return builder
      },
      delete: () => {
        serverWrites.push(`delete ${table}`)
        return builder
      },
      then: (res: (a: Answer) => unknown) => res({ data: server[table] ?? [], error: none }),
    }
    return builder
  }
  const supabase = { from, auth: { getSession: async () => ({ data: { session: {} }, error: none }) } }
  return {
    getSupabase: async () => supabase,
    isSupabaseConfigured: true,
  }
})

const { pullChanges, syncToSupabase, pushLedger, applyRemoteTransaction, pullScope, toShareRow } =
  await import('./sync')

// The cloud's id is a uuid; a number stands in for it here.
const remoteTx = (id: string, extra: Row = {}) =>
  ({
    id: 1,
    user_id: 'u1',
    tx_id: id,
    type: 'expense',
    transaction_date: '2026-10-08T04:00:00.000Z',
    description: 'Lunch',
    category: 'Food',
    from_account: 'GCash',
    to_account: null,
    amount: 150,
    updated_at: '2026-10-08T04:00:01.000Z',
    ...extra,
  }) as unknown as RemoteTransaction

beforeEach(() => {
  server = {}
  serverWrites = []
  asked = []
  remoteWhileWriting = []
  metaStore.clear()
  localTxs = []
  duringPull = null
  localFolders = []
  localAccounts = []
  localGoals = []
  unsyncedTxs = []
})

describe('pullChanges', () => {
  it('brings down a transaction another device added, and says which', async () => {
    server.transactions = [remoteTx('t1')]
    const { added } = await pullChanges('u1')
    expect(added.map(t => t.txId)).toEqual(['t1'])
    expect(added[0]).toMatchObject({ type: 'expense', description: 'Lunch', amount: 150, account: 'GCash' })
    expect(localTxs).toHaveLength(1)
  })

  it('does not add twice a transaction that was told of directly while the pull was in flight, nor announce it again', async () => {
    server.transactions = [remoteTx('t1')]
    // The pull has read the ledger and found nothing; then the other device's message puts the row in.
    duringPull = () => {
      localTxs.push({ id: 50, txId: 't1', type: 'expense', amount: 150, updatedAt: '2026-10-08T04:00:00.500Z' })
    }
    const { added } = await pullChanges('u1')
    expect(added).toEqual([])
    expect(localTxs.filter(t => t.txId === 't1')).toHaveLength(1)
  })

  it('adds the ones it has not got when another was already there', async () => {
    server.transactions = [remoteTx('t1'), remoteTx('t2', { id: 2 })]
    duringPull = () => {
      localTxs.push({ id: 50, txId: 't1', type: 'expense', amount: 150, updatedAt: '2026-10-08T04:00:00.500Z' })
    }
    const { added } = await pullChanges('u1')
    expect(added.map(t => t.txId)).toEqual(['t2'])
    expect(localTxs.map(t => t.txId).sort()).toEqual(['t1', 't2'])
  })

  it('does not announce a transaction this device already had', async () => {
    localTxs = [{ id: 7, txId: 't1', type: 'expense', amount: 150, updatedAt: '2026-10-08T04:00:01.000Z' }]
    server.transactions = [remoteTx('t1')]
    const { added } = await pullChanges('u1')
    expect(added).toEqual([])
    expect(localTxs).toHaveLength(1)
  })

  it('says nothing was added when nothing was new', async () => {
    expect((await pullChanges('u1')).added).toEqual([])
  })

  it('writes nothing to the cloud: no push, so the stream cannot echo it back', async () => {
    server.transactions = [remoteTx('t1')]
    await pullChanges('u1')
    expect(serverWrites.filter(w => /^(upsert|insert|delete)/.test(w))).toEqual([])
  })

  it("marks what it writes as the cloud's, and stops when it is done", async () => {
    server.transactions = [remoteTx('t1')]
    expect(isWritingRemote()).toBe(false)
    await pullChanges('u1')
    expect(remoteWhileWriting).toEqual([true])
    expect(isWritingRemote()).toBe(false)
  })

  it('stops marking even when the pull fails', async () => {
    server.transactions = [remoteTx('t1')]
    const supabase = await (await import('./supabase')).getSupabase()
    const real = supabase.from
    supabase.from = () => {
      throw new Error('offline')
    }
    await expect(pullChanges('u1')).rejects.toThrow('offline')
    supabase.from = real
    expect(isWritingRemote()).toBe(false)
  })

  it('brings down a note folder it has never seen, without asking the table for an index it has not got', async () => {
    server.note_folders = [
      {
        id: 1,
        user_id: 'u1',
        local_id: 5,
        sync_id: 'f1',
        name: 'Work',
        created_at: '2026-10-01T00:00:00.000Z',
        updated_at: '2026-10-01T00:00:00.000Z',
      },
    ]
    await pullChanges('u1')
    expect(localFolders.map(f => f.name)).toEqual(['Work'])
    expect(localFolders[0].syncId).toBe('f1')
  })

  it('recognises a folder it already has by its name, whatever the case, and does not add it twice', async () => {
    localFolders = [{ id: 1, name: 'work', syncId: 'older', updatedAt: '2026-09-01T00:00:00.000Z' }]
    server.note_folders = [
      {
        id: 1,
        user_id: 'u1',
        local_id: 99,
        sync_id: 'f1',
        name: 'Work',
        created_at: '2026-10-01T00:00:00.000Z',
        updated_at: '2026-10-01T00:00:00.000Z',
      },
    ]
    await pullChanges('u1')
    expect(localFolders).toHaveLength(1)
  })

  /* A row in the cloud with no stable id, named like one the cloud also holds
     under its own: a copy left from before rows were stamped (an old bill's
     price and due date, months stale). It is not that row. */
  const twinOf = (name: string) => ({
    id: 7,
    user_id: 'u1',
    local_id: 3,
    sync_id: null as string | null,
    name,
    created_at: '2026-05-01T00:00:00.000Z',
    updated_at: '2026-05-01T00:00:00.000Z',
  })
  const real = (name: string) => ({
    id: 1,
    user_id: 'u1',
    local_id: 99,
    sync_id: 'f1',
    name,
    created_at: '2026-10-01T00:00:00.000Z',
    updated_at: '2026-10-01T00:00:00.000Z',
  })

  it("passes over a stale twin of a row it has, and does not try to give it that row's id", async () => {
    localFolders = [
      {
        id: 1,
        name: 'Work',
        syncId: 'f1',
        updatedAt: '2026-10-01T00:00:00.000Z',
        syncedAt: '2026-10-01T00:00:00.000Z',
      },
    ]
    server.note_folders = [real('Work'), twinOf('Work')]
    await pullChanges('u1')
    expect(localFolders).toHaveLength(1)
    expect(localFolders[0].syncId).toBe('f1')
    expect(serverWrites).not.toContain('update note_folders')
  })

  it('on a device that has none, brings the real one and not its twin, whichever the cloud lists first', async () => {
    server.note_folders = [twinOf('Work'), real('Work')]
    await pullChanges('u1')
    expect(localFolders.map(f => f.syncId)).toEqual(['f1'])
    expect(serverWrites).not.toContain('update note_folders')
  })

  it('still adopts a row with no stable id when nothing in the cloud is it', async () => {
    server.note_folders = [twinOf('Personal')]
    await pullChanges('u1')
    expect(localFolders.map(f => f.name)).toEqual(['Personal'])
    // Given this device's id, so the next push finds it.
    expect(serverWrites).toContain('update note_folders')
  })

  /* Two devices offline, each with a new row, and both numbered it 1. */
  it('keeps both when another device made a different one with the same number', async () => {
    localFolders = [{ id: 1, name: 'Bills', syncId: 'mine', updatedAt: '2026-10-02T00:00:00.000Z' }]
    server.note_folders = [{ ...real('Work'), local_id: 1, updated_at: '2026-10-03T00:00:00.000Z' }]
    await pullChanges('u1')
    expect(localFolders.map(f => [f.name, f.syncId])).toEqual([
      ['Bills', 'mine'],
      ['Work', 'f1'],
    ])
  })

  it('still knows its own row by number and name, and takes the id the cloud has for it', async () => {
    localFolders = [{ id: 1, name: 'Work', syncId: 'mine', updatedAt: '2026-09-02T00:00:00.000Z' }]
    server.note_folders = [{ ...real('Work'), local_id: 1 }]
    await pullChanges('u1')
    expect(localFolders.map(f => [f.name, f.syncId])).toEqual([['Work', 'f1']])
  })

  it('reads only the tables it is asked for: a budget changed elsewhere is not a reason to read the whole account', async () => {
    await pullChanges('u1', { only: new Set(['accounts']) })
    expect(asked).toContain('accounts')
    for (const other of ['transactions', 'categories', 'notes', 'goals', 'user_preferences', 'deletions'])
      expect(asked, other).not.toContain(other)
  })

  it('reads the tombstones alone when only they are asked for', async () => {
    await pullChanges('u1', { only: new Set(['deletions']) })
    expect(asked).toEqual(['deletions'])
  })

  it('reads every table when it is not told which', async () => {
    await pullChanges('u1')
    for (const table of ['transactions', 'accounts', 'categories', 'notes', 'user_preferences', 'deletions'])
      expect(asked, table).toContain(table)
  })

  it('says what is new the moment the ledger is in, not when the last table has been read', async () => {
    server.transactions = [remoteTx('t1')]
    server.note_folders = [
      {
        id: 1,
        user_id: 'u1',
        local_id: 5,
        sync_id: 'f1',
        name: 'Work',
        created_at: '2026-10-01T00:00:00.000Z',
        updated_at: '2026-10-01T00:00:00.000Z',
      },
    ]
    const calls: Array<{ ids: Array<string | undefined>; folders: number }> = []
    await pullChanges('u1', {
      onAdded: added => calls.push({ ids: added.map(t => t.txId), folders: localFolders.length }),
    })
    // Called once, with the transaction, before the folders further down the list came in.
    expect(calls).toEqual([{ ids: ['t1'], folders: 0 }])
    expect(localFolders).toHaveLength(1)
  })

  it('does not call back when nothing was added', async () => {
    const onAdded = vi.fn()
    await pullChanges('u1', { onAdded })
    expect(onAdded).not.toHaveBeenCalled()
  })

  it('refuses without a user', async () => {
    await expect(pullChanges('')).rejects.toThrow('Not authenticated')
  })
})

describe('applyRemoteTransaction', () => {
  it('adds a transaction it has not got, and returns it for the toast', async () => {
    const { handled, added } = await applyRemoteTransaction(remoteTx('t1'))
    expect(handled).toBe(true)
    expect(added).toMatchObject({ txId: 't1', type: 'expense', amount: 150, account: 'GCash' })
    expect(localTxs).toHaveLength(1)
  })

  it("marks the write as the cloud's, so it is not sent back", async () => {
    await applyRemoteTransaction(remoteTx('t1'))
    expect(remoteWhileWriting).toEqual([true])
    expect(isWritingRemote()).toBe(false)
    expect(serverWrites).toEqual([])
  })

  it('reads nothing from the cloud: the message is the transaction', async () => {
    await applyRemoteTransaction(remoteTx('t1'))
    expect(asked).toEqual([])
  })

  it("replaces one it has when the cloud's stamp is newer, and says nothing was added", async () => {
    localTxs = [
      { id: 7, txId: 't1', type: 'expense', amount: 150, description: 'Lunch', updatedAt: '2026-10-08T04:00:01.000Z' },
    ]
    const { handled, added } = await applyRemoteTransaction(
      remoteTx('t1', { amount: 200, description: 'Lunch with Ana', updated_at: '2026-10-08T05:00:00.000Z' }),
    )
    expect(handled).toBe(true)
    expect(added).toBeNull()
    expect(localTxs).toHaveLength(1)
    expect(localTxs[0]).toMatchObject({ id: 7, amount: 200, description: 'Lunch with Ana' })
  })

  it('leaves one it has alone when its own stamp is the same or newer', async () => {
    localTxs = [{ id: 7, txId: 't1', type: 'expense', amount: 999, updatedAt: '2026-10-08T06:00:00.000Z' }]
    await applyRemoteTransaction(remoteTx('t1', { updated_at: '2026-10-08T05:00:00.000Z' }))
    expect(localTxs[0].amount).toBe(999)
  })

  it('does not bring back one this device deleted', async () => {
    metaStore.set('deletedTxIds', { key: 'deletedTxIds', value: ['t1'] })
    const { handled, added } = await applyRemoteTransaction(remoteTx('t1'))
    expect(handled).toBe(true)
    expect(added).toBeNull()
    expect(localTxs).toEqual([])
  })

  it('hands back what is not a whole transaction, for a pull to settle', async () => {
    expect(await applyRemoteTransaction({ tx_id: 't1' } as RemoteTransaction)).toEqual({ handled: false, added: null })
    expect(await applyRemoteTransaction({} as RemoteTransaction)).toEqual({ handled: false, added: null })
    expect(localTxs).toEqual([])
  })
})

describe('toShareRow', () => {
  const saved = {
    id: 4,
    txId: 't4',
    type: 'expense',
    date: '2026-10-08T04:00:00.000Z',
    description: 'Lunch',
    category: 'Food',
    account: 'GCash',
    amount: 150,
    updatedAt: '2026-10-08T04:00:02.000Z',
    synced: 0,
  }

  it("is the row the cloud will hold, with this device's own stamp where the cloud's is not written yet", () => {
    expect(toShareRow(saved, 'u1')).toMatchObject({
      user_id: 'u1',
      tx_id: 't4',
      type: 'expense',
      transaction_date: saved.date,
      from_account: 'GCash',
      amount: 150,
      updated_at: saved.updatedAt,
    })
  })

  it("is something applyRemoteTransaction takes as it takes one from the stream, and the cloud's later row then replaces it", async () => {
    const { added } = await applyRemoteTransaction(toShareRow(saved, 'u1'))
    expect(added).toMatchObject({ txId: 't4', description: 'Lunch', amount: 150, account: 'GCash' })
    // The database announces the same transaction a moment later, with its own, later stamp.
    const again = await applyRemoteTransaction({ ...toShareRow(saved, 'u1'), updated_at: '2026-10-08T04:00:03.000Z' })
    expect(again.added).toBeNull()
    expect(localTxs).toHaveLength(1)
    expect(localTxs[0].updatedAt).toBe('2026-10-08T04:00:03.000Z')
  })
})

describe('pullScope', () => {
  it("is the tables a change is about to send, by the cloud's names, without the ledger", () => {
    expect(pullScope(new Set(['transactions', 'accounts', 'meta', 'note_folders']))).toEqual(
      new Set(['accounts', 'user_preferences', 'note_folders']),
    )
    expect(pullScope(new Set(['transactions']))).toEqual(new Set())
  })
})

describe('what a push sends', () => {
  const account = { id: 1, name: 'Cash', type: 'cash', role: 'spending', balance: 100, currency: 'PHP', syncId: 'a1' }
  const goal = { id: 1, name: 'Trip', target: 5000, saved: 0, syncId: 'g1' }

  // The preferences read the theme from the browser, which a test in node has not got.
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => none, setItem: () => {} })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is every small table when nothing says which changed', async () => {
    localAccounts = [account]
    localGoals = [goal]
    await syncToSupabase('u1')
    expect(serverWrites).toContain('upsert accounts')
    expect(serverWrites).toContain('upsert goals')
  })

  it('is only the tables this device wrote to, when it is told which: the rest would be streamed to every device for nothing', async () => {
    localAccounts = [account]
    localGoals = [goal]
    await syncToSupabase('u1', { only: new Set(['goals']) })
    expect(serverWrites).toContain('upsert goals')
    expect(serverWrites).not.toContain('upsert accounts')
  })

  it('always sends the transactions that are unsent, whichever tables were named', async () => {
    unsyncedTxs = [
      {
        id: 3,
        txId: 't3',
        type: 'expense',
        amount: 20,
        date: '2026-10-08T04:00:00.000Z',
        category: 'Food',
        account: 'Cash',
        synced: 0,
      },
    ]
    await syncToSupabase('u1', { only: new Set() })
    expect(serverWrites).toContain('upsert transactions')
  })

  it('has the ledger as a step of its own, which sends nothing else', async () => {
    localAccounts = [account]
    localGoals = [goal]
    unsyncedTxs = [
      {
        id: 3,
        txId: 't3',
        type: 'expense',
        amount: 20,
        date: '2026-10-08T04:00:00.000Z',
        category: 'Food',
        account: 'Cash',
        synced: 0,
      },
    ]
    await pushLedger('u1')
    expect(serverWrites).toEqual(['upsert transactions'])
  })
})
