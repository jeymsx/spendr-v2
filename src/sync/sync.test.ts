import { describe, it, expect } from 'vitest'

import { UNSYNCED, SYNCED } from '@/db/db'

import {
  toSupabaseRow,
  toDexieRecord,
  accountToRow,
  rowToAccount,
  categoryToRow,
  rowToCategory,
  debtToRow,
  rowToDebt,
  recurringToRow,
  rowToRecurring,
  templateToRow,
  rowToTemplate,
  goalToRow,
  rowToGoal,
  badgeToRow,
  challengeToRow,
  rowToChallenge,
  trashToRow,
  rowToTrash,
  noteToRow,
  rowToNote,
  folderToRow,
  rowToFolder,
  tripToRow,
  wishToRow,
  rowToTrip,
  rowToWish,
  isPendingDelete,
  isLocalIdConflict,
  unknownColumnOf,
  columnsToDrop,
  deleteDebtRemote,
  deleteRecurringRemote,
  fetchAllRows,
  newest,
  needsStamping,
} from './sync'

import type { KnownRemoteTransaction } from './fromRemote'
import type { CloudClient } from './pull'
import type {
  Account,
  BillSplit,
  Debt,
  Goal,
  NoteRow,
  Recurring,
  TrashRow,
  RemoteAccount,
  RemoteCategory,
  RemoteDebt,
  RemoteGoal,
  RemoteRecurring,
  RemoteTemplate,
  Template,
} from '@/types'

/**
 * The sync mappers, which had no tests and are the scariest code in the app.
 *
 * ── What is actually at risk here ──
 *
 * The two schemas disagree about one thing, and it is the thing most likely to
 * go wrong silently: Dexie keys a one-sided entry on `account`, and Supabase
 * keys every row on from_account/to_account. So an EXPENSE's account is
 * `from_account` remotely and an INFLOW's is `to_account`, while a TRANSFER
 * uses both and neither maps to `account` at all.
 *
 * Get that backwards and nothing throws. The row saves, the push succeeds, and
 * a month later a pull hands back a ledger where the money went the wrong way.
 * No unit test existed for it, and no integration test can run without a live
 * Supabase, so this is where the coverage belongs: the mappers are pure, and
 * round-tripping them is the exact assertion that matters.
 *
 * Everything here is a pure function of its argument - no clock beyond a
 * fallback timestamp, no database, no network.
 */

const UID = 'user-123'

describe('transactions: the account asymmetry', () => {
  it('puts an expense account in from_account, and nothing in to_account', () => {
    const row = toSupabaseRow({ type: 'expense', account: 'GCash', amount: 260, date: '2026-09-09' }, UID)
    expect(row.from_account).toBe('GCash')
    expect(row.to_account).toBeNull()
  })

  it('puts an inflow account in to_account, and nothing in from_account', () => {
    const row = toSupabaseRow({ type: 'inflow', account: 'BPI', amount: 42000, date: '2026-09-15' }, UID)
    expect(row.to_account).toBe('BPI')
    expect(row.from_account).toBeNull()
  })

  it('uses both sides for a transfer, and ignores `account`', () => {
    const row = toSupabaseRow(
      {
        type: 'transfer',
        account: 'IGNORED',
        fromAccount: 'Cash',
        toAccount: 'BPI',
        amount: 1000,
        date: '2026-09-10',
      },
      UID,
    )
    expect(row.from_account).toBe('Cash')
    expect(row.to_account).toBe('BPI')
  })

  it('round-trips an expense back onto `account`', () => {
    const local = { type: 'expense', account: 'GCash', amount: 260, date: '2026-09-09' }
    const back = toDexieRecord(toSupabaseRow(local, UID) as KnownRemoteTransaction)
    expect(back.account).toBe('GCash')
    expect(back.fromAccount).toBeNull()
    expect(back.toAccount).toBeNull()
  })

  it('round-trips an inflow back onto `account`', () => {
    const local = { type: 'inflow', account: 'BPI', amount: 42000, date: '2026-09-15' }
    const back = toDexieRecord(toSupabaseRow(local, UID) as KnownRemoteTransaction)
    expect(back.account).toBe('BPI')
  })

  it('round-trips a transfer back onto both sides, in the same direction', () => {
    const local = {
      type: 'transfer',
      fromAccount: 'Cash',
      toAccount: 'BPI',
      amount: 1000,
      date: '2026-09-10',
    }
    const back = toDexieRecord(toSupabaseRow(local, UID) as KnownRemoteTransaction)
    expect(back.fromAccount).toBe('Cash')
    expect(back.toAccount).toBe('BPI')
    expect(back.account).toBeNull()
  })

  it('carries the txId, which is the identity that survives the trip', () => {
    const row = toSupabaseRow(
      { txId: 'abc-123', type: 'expense', account: 'Cash', amount: 10, date: '2026-01-01' },
      UID,
    )
    expect(row.tx_id).toBe('abc-123')
    expect(toDexieRecord(row as KnownRemoteTransaction).txId).toBe('abc-123')
  })

  it('tolerates a row from before txId existed', () => {
    const row = toSupabaseRow({ type: 'expense', account: 'Cash', amount: 10, date: '2026-01-01' }, UID)
    expect(row.tx_id).toBeNull()
  })

  it('marks anything pulled as synced, so the next push does not echo it back', () => {
    expect(toDexieRecord({ type: 'expense', from_account: 'Cash', amount: 1 } as KnownRemoteTransaction).synced).toBe(
      SYNCED,
    )
    expect(SYNCED).not.toBe(UNSYNCED)
  })

  it('stamps an updated_at when the local row has none', () => {
    const row = toSupabaseRow({ type: 'expense', account: 'Cash', amount: 1, date: '2026-01-01' }, UID)
    expect(typeof row.updated_at).toBe('string')
    expect(Number.isNaN(Date.parse(row.updated_at!))).toBe(false)
  })
})

describe('accounts', () => {
  const local: Account = {
    name: 'BPI',
    type: 'bank',
    role: 'savings',
    balance: 64906,
    currency: 'PHP',
    creditLimit: null,
    statementDate: null,
    dueDate: null,
    cutoffDate: null,
    minimumPayment: null,
    color: '#b91c1c',
    qrImage: null,
    parentName: null,
    bank: 'GoTyme',
    design: 'mosaic',
    customColor: false,
    sort_order: 3,
    updatedAt: '2026-09-01T00:00:00.000Z',
  }

  it('round-trips every field it claims to carry', () => {
    expect(rowToAccount(accountToRow(local, UID))).toMatchObject(local)
  })

  it('round-trips a credit card, whose columns are all null on an asset account', () => {
    const card = {
      ...local,
      name: 'Maya Credit',
      type: 'credit',
      role: 'credit',
      creditLimit: 50000,
      statementDate: 15,
      dueDate: 5,
      cutoffDate: 15,
      minimumPayment: 500,
    }
    const back = rowToAccount(accountToRow(card, UID))
    expect(back.creditLimit).toBe(50000)
    expect(back.statementDate).toBe(15)
    expect(back.minimumPayment).toBe(500)
  })

  /**
   * A pull from a table that predates the design/custom_color migration hands
   * back a row with those columns absent. sync.ts drops them from the push and
   * retries; the pull has to survive them being undefined, because
   * normalizeDesign turns null into 'classic' and a thrown error turns the
   * whole sync into a failure the user cannot act on.
   */
  it('survives a pull from a table that has not been migrated yet', () => {
    const back = rowToAccount({ name: 'Cash', type: 'cash', balance: 0 })
    expect(back.design).toBeNull()
    expect(back.customColor).toBe(false)
    expect(back.sort_order).toBe(0)
  })
})

describe('categories, debts, bills and templates', () => {
  it('round-trips a category', () => {
    const local = {
      name: 'Food',
      icon: '🍔',
      color: '#f59e0b',
      type: 'expense',
      budget: 8000,
      sort_order: 1,
      updatedAt: 'x',
    }
    expect(rowToCategory(categoryToRow(local, UID))).toEqual(local)
  })

  it('round-trips a debt', () => {
    const local: Debt = {
      name: 'Gelo',
      contact: '0917',
      amount: 5000,
      amountPaid: 1500,
      dueDate: '2026-10-01',
      type: 'i_owe',
      notes: 'lunch',
      createdAt: 'a',
      updatedAt: 'b',
      sourceTxId: null,
      sourceCategory: null,
      archivedAt: null,
    }
    expect(rowToDebt(debtToRow(local, UID))).toEqual(local)
  })

  /**
   * A receivable opened by a shared expense. The two source columns are what
   * let settling it land back on the category the money left from, instead of
   * being booked as income - so losing them in the round trip would quietly
   * reintroduce the bug 009 exists to fix.
   */
  it('round-trips the source of a shared expense', () => {
    const local: Debt = {
      name: 'Gelo',
      contact: '0917',
      amount: 2250,
      amountPaid: 0,
      dueDate: null,
      type: 'owed_to_me',
      notes: null,
      createdAt: 'a',
      updatedAt: 'b',
      sourceTxId: 'dinner-tx',
      sourceCategory: 'Dining',
      archivedAt: null,
    }
    expect(rowToDebt(debtToRow(local, UID))).toEqual(local)
  })

  /**
   * A shared subscription. The split crosses as what was TYPED - a mode and
   * some values - because a bill that changes price has to re-divide the new
   * amount rather than keep last year's pesos. See 010.
   */
  it('round-trips a bill that several people share', () => {
    const local: Recurring = {
      name: 'iCloud',
      amount: 699,
      category: 'Bills',
      account: 'GCash',
      frequency: 'monthly',
      nextDate: '2026-10-05',
      active: true,
      updatedAt: 'b',
      // The shape PeopleSplit writes, which BillSplit in types/rows.ts does not describe.
      split: {
        mode: 'shares',
        you: { included: true, value: '2' },
        people: [{ name: 'Gelo', value: '1' }],
      } as unknown as BillSplit,
    }
    expect(rowToRecurring(recurringToRow(local, UID))).toEqual(local)
  })

  it('round-trips a bill', () => {
    const local: Recurring = {
      name: 'Netflix',
      amount: 549,
      category: 'Bills',
      account: 'GCash',
      frequency: 'monthly',
      nextDate: '2026-10-05',
      active: true,
      updatedAt: 'b',
      split: null,
    }
    expect(rowToRecurring(recurringToRow(local, UID))).toEqual(local)
  })

  /**
   * 032. The per-category carry-over, and the day a bill falls on. Both were
   * kept on the device that set them; each has to cross, and neither may be
   * erased by a pull from a database that does not have the column yet - the
   * pull spreads the mapped row over the local one, so an absent key has to
   * stay absent rather than become a null.
   */
  it("round-trips a category's carry-over, on and off", () => {
    const on = {
      name: 'Food',
      icon: '🍔',
      color: '#f59e0b',
      type: 'expense',
      budget: 8000,
      sort_order: 1,
      updatedAt: 'x',
      rollover: true,
      rolloverFrom: '2026-09',
      pastLimits: [{ before: '2026-09', limit: 5000 }],
    }
    expect(rowToCategory(categoryToRow(on, UID))).toEqual(on)
    // Off is a choice too, and is not the same as never having chosen.
    const off = { ...on, rollover: false }
    expect(rowToCategory(categoryToRow(off, UID))).toEqual(off)
  })

  it("sends a category's carry-over as the columns 032 adds, and nulls when it has none", () => {
    const row = categoryToRow({ name: 'Food', type: 'expense', rollover: true, rolloverFrom: '2026-09' }, UID)
    expect(row.rollover).toBe(true)
    expect(row.rollover_from).toBe('2026-09')
    const none = categoryToRow({ name: 'Food', type: 'expense' }, UID)
    expect(none.rollover).toBeNull()
    expect(none.rollover_from).toBeNull()
  })

  it("does not erase a category's carry-over when the cloud has none to say", () => {
    const local = { id: 3, name: 'Food', type: 'expense', rollover: true, rolloverFrom: '2026-09' }
    // A database that has not had 032: the keys are not there at all.
    const before = rowToCategory({ name: 'Food', type: 'expense', budget: 5, updated_at: 'y' })
    expect('rollover' in before).toBe(false)
    expect('rolloverFrom' in before).toBe(false)
    expect({ ...local, ...before }).toMatchObject({ rollover: true, rolloverFrom: '2026-09' })
    // One that has, for a category nobody has set it on: nulls.
    const after = rowToCategory({
      name: 'Food',
      type: 'expense',
      budget: 5,
      updated_at: 'y',
      rollover: null,
      rollover_from: null,
    })
    expect('rollover' in after).toBe(false)
    expect('rolloverFrom' in after).toBe(false)
    expect({ ...local, ...after }).toMatchObject({ rollover: true, rolloverFrom: '2026-09' })
  })

  it('reads only what is an earlier limit out of past_limits, and lets nothing erase it', () => {
    const row = { name: 'Food', type: 'expense', budget: 5, updated_at: 'y' }
    const good = { before: '2026-09', limit: 5000 }
    expect(rowToCategory({ ...row, past_limits: [good, null, 'x', { before: 9 }] }).pastLimits).toEqual([good])
    for (const nothing of [undefined, null, {}]) {
      expect('pastLimits' in rowToCategory({ ...row, past_limits: nothing })).toBe(false)
    }
  })

  it('round-trips the day a bill falls on', () => {
    const local: Recurring = {
      name: 'Rent',
      amount: 12000,
      category: 'Bills',
      account: 'BPI',
      frequency: 'monthly',
      nextDate: '2026-10-31',
      active: true,
      updatedAt: 'b',
      split: null,
      dueDay: 31,
    }
    expect(recurringToRow(local, UID).due_day).toBe(31)
    expect(rowToRecurring(recurringToRow(local, UID))).toEqual(local)
  })

  it('sends null for a bill with no day of its own, and does not erase the day this device knows when the cloud has none', () => {
    const base = {
      name: 'Netflix',
      amount: 549,
      category: 'Bills',
      account: 'GCash',
      frequency: 'monthly',
      nextDate: '2026-10-05',
      active: true,
    }
    expect(recurringToRow(base, UID).due_day).toBeNull()
    // A null from a database that has the column, and no column at all.
    const withNull = recurringToRow(base, UID)
    const noColumn = { ...withNull }
    delete noColumn.due_day
    for (const row of [withNull, noColumn]) {
      const pulled = rowToRecurring(row)
      expect('dueDay' in pulled).toBe(false)
      expect({ id: 1, ...base, dueDay: 31, ...pulled }.dueDay).toBe(31)
    }
  })

  it('reads the day back as a number: a smallint can arrive as text', () => {
    expect(rowToRecurring({ name: 'Rent', due_day: '31' } as unknown as RemoteRecurring).dueDay).toBe(31)
  })

  it('round-trips a template, including both transfer sides', () => {
    const local: Template = {
      name: 'Rent',
      type: 'transfer',
      amount: 12000,
      description: 'Rent',
      category: null,
      account: null,
      fromAccount: 'BPI',
      toAccount: 'Cash',
      updatedAt: 'b',
    }
    expect(rowToTemplate(templateToRow(local, UID))).toMatchObject(local)
  })

  /**
   * templateToRow used to drop created_at while rowToTemplate read it, so a
   * template's creation date did not survive a round trip.
   *
   * The key is spread in rather than set to null, and that distinction is the
   * test: the remote column defaults to now(), and a Postgres default applies
   * only when the column is OMITTED. Sending an explicit null would store a
   * null and make the round trip worse than the bug.
   */
  it('carries a template createdAt to the server and back', () => {
    const row = templateToRow({ name: 'Rent', type: 'expense', createdAt: 'a' }, UID)
    expect((row as Record<string, unknown>).created_at).toBe('a')
    expect(rowToTemplate(row).createdAt).toBe('a')
  })

  it('omits created_at entirely when there is none, so the server default applies', () => {
    const row = templateToRow({ name: 'Rent', type: 'expense' }, UID)
    expect('created_at' in row).toBe(false)
  })
})

describe('goals', () => {
  it('round-trips the funding accounts array', () => {
    const local: Goal = {
      name: 'Emergency fund',
      icon: '🛟',
      target: 100000,
      accounts: ['BPI', 'Maya Savings'],
      targetDate: '2027-06-30',
      priority: 100,
      archivedAt: null,
      createdAt: 'a',
      updatedAt: 'b',
    }
    const back = rowToGoal(goalToRow(local, UID))
    expect(back.accounts).toEqual(['BPI', 'Maya Savings'])
    expect(back.target).toBe(100000)
    expect(back.priority).toBe(100)
  })

  /**
   * Postgres hands back null for an empty jsonb column, and every reader of
   * `accounts` treats it as an array. allocateGoals would throw inside the
   * waterfall rather than report the goal as unfunded, which is a crash on the
   * goals page caused by a column being empty.
   */
  it('turns a null accounts column into an empty array, not a crash', () => {
    expect(rowToGoal({ name: 'x', accounts: null }).accounts).toEqual([])
    expect(rowToGoal({ name: 'x' }).accounts).toEqual([])
    expect(rowToGoal({ name: 'x', accounts: 'BPI' }).accounts).toEqual([])
  })

  it('defaults a missing target and priority to zero rather than undefined', () => {
    const back = rowToGoal({ name: 'x' })
    expect(back.target).toBe(0)
    expect(back.priority).toBe(0)
    expect(back.archivedAt).toBeNull()
  })
})

describe('badges', () => {
  it('sends the key and the date, which is the only thing it cannot recompute', () => {
    const row = badgeToRow({ key: 'first-peso', earnedAt: '2026-01-01T00:00:00.000Z' }, UID)
    expect(row.key).toBe('first-peso')
    expect(row.earned_at).toBe('2026-01-01T00:00:00.000Z')
    expect(row.user_id).toBe(UID)
  })
})

describe('challenges', () => {
  const local = {
    syncId: 'c-1',
    key: 'category-cap',
    params: { category: 'Coffee', cap: 1000 },
    startDay: '2026-09-20',
    endDay: '2026-09-26',
    status: 'won' as const,
    startedAt: '2026-09-20T01:00:00.000Z',
    finishedAt: '2026-09-27T01:00:00.000Z',
    updatedAt: '2026-09-27T01:00:00.000Z',
  }

  it('round-trips an attempt, its setting and its outcome', () => {
    expect(rowToChallenge(challengeToRow({ id: 4, ...local }, UID))).toEqual({ ...local, synced: SYNCED })
  })

  /* The pull matches a sync_id it has not seen on local_id instead, and every
     device numbers its first challenge 1: sent, it would let one device's
     attempt take over another's. */
  it('is known by its sync_id alone, never by the row number it has here', () => {
    const row = challengeToRow({ id: 1, ...local }, UID)
    expect(row).not.toHaveProperty('local_id')
    expect(row.sync_id).toBe('c-1')
  })

  it('reads a row with no setting as having none', () => {
    const back = rowToChallenge({
      sync_id: 'c-2',
      key: 'log-seven',
      params: null,
      start_day: '2026-09-01',
      end_day: '2026-09-07',
      status: null,
    })
    expect(back).toMatchObject({ key: 'log-seven', params: {}, status: 'active' })
  })
})

/**
 * Recently deleted, synced (022). A deletion travels without this device's
 * row numbers: on another device they name somebody else's rows.
 */
describe('trash', () => {
  const local = {
    id: 7,
    syncId: 't-1',
    deletedAt: '2026-09-27T10:00:00.000Z',
    updatedAt: '2026-09-27T10:00:00.000Z',
    synced: UNSYNCED,
    txs: [
      {
        id: 41,
        txId: 'buy-1',
        type: 'expense',
        amount: 1000,
        recurringId: 3,
        recurringSyncId: 'bill-9',
        synced: SYNCED,
      },
    ],
    debts: [{ id: 5, syncId: 'debt-5', name: 'Gelo', amount: 300 }],
    unhooked: [{ id: 6, syncId: 'debt-6', sourceTxId: 'buy-1' }],
    paid: [{ id: 70, syncId: 'debt-70', delta: 100 }],
  } as unknown as TrashRow

  it('goes up whole, known by its sync_id, its moment and what it held', () => {
    const row = trashToRow(local, UID)
    expect(row).toMatchObject({ user_id: UID, sync_id: 't-1', deleted_at: '2026-09-27T10:00:00.000Z' })
    expect(row).not.toHaveProperty('local_id')
    expect(row.entry.txs[0]).toMatchObject({ txId: 'buy-1', amount: 1000, recurringSyncId: 'bill-9' })
  })

  it("without any of this device's row numbers", () => {
    const { entry } = trashToRow(local, UID)
    expect(entry.txs[0]).not.toHaveProperty('id')
    expect(entry.txs[0]).not.toHaveProperty('recurringId')
    expect(entry.txs[0]).not.toHaveProperty('synced')
    expect(entry.debts[0]).not.toHaveProperty('id')
    expect(entry.unhooked[0]).toEqual({ syncId: 'debt-6', sourceTxId: 'buy-1' })
    expect(entry.paid[0]).toEqual({ syncId: 'debt-70', delta: 100 })
  })

  it("without this device's note of what the cloud last had of a row: put back elsewhere, it would read as sent already", () => {
    const withMark = {
      ...local,
      debts: [{ id: 5, syncId: 'debt-5', name: 'Gelo', amount: 300, syncedAt: '2026-09-27T09:00:00.000Z' }],
    } as unknown as TrashRow
    expect(trashToRow(withMark, UID).entry.debts[0]).not.toHaveProperty('syncedAt')
  })

  it('comes down as a deletion this device can put back', () => {
    const back = rowToTrash(trashToRow(local, UID))
    expect(back).toMatchObject({ syncId: 't-1', deletedAt: local.deletedAt, synced: SYNCED })
    expect(back.txs![0].txId).toBe('buy-1')
    expect(back.debts![0].syncId).toBe('debt-5')
  })

  it('reads a row with nothing in it as a deletion of nothing, not a crash', () => {
    expect(rowToTrash({ sync_id: 't-2', deleted_at: '2026-09-27T10:00:00.000Z', entry: null })).toMatchObject({
      txs: [],
      debts: [],
      unhooked: [],
      paid: [],
    })
  })
})

/*
 * Notes (027). The document travels whole; the device that pulls a note
 * reads its title and text off the document itself.
 */
describe('notes', () => {
  const doc = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Payday' }] },
      {
        type: 'taskList',
        content: [
          {
            type: 'taskItem',
            attrs: { checked: false },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rent' }] }],
          },
        ],
      },
    ],
  }
  const local: NoteRow = {
    id: 9,
    syncId: 'n-1',
    doc,
    title: 'Payday',
    text: 'Payday\nRent',
    pinned: true,
    createdAt: '2026-09-29T01:00:00.000Z',
    editedAt: '2026-09-30T02:00:00.000Z',
    deletedAt: null,
    updatedAt: '2026-09-30T02:00:00.000Z',
    synced: UNSYNCED,
    pushed: false,
  }

  it('goes up as its document, known by its sync_id', () => {
    const row = noteToRow(local, UID)
    expect(row).toEqual({
      user_id: UID,
      sync_id: 'n-1',
      title: 'Payday',
      content: doc,
      pinned: true,
      tags: [],
      folder_sync_id: null,
      created_at: local.createdAt,
      edited_at: local.editedAt,
      deleted_at: null,
      updated_at: local.updatedAt,
    })
    expect(row).not.toHaveProperty('local_id')
  })

  it("goes up filed: its tags, and its folder by the folder's sync_id", () => {
    const row = noteToRow({ ...local, tags: ['payday', 'rent'], folder: 'f-1' }, UID)
    expect(row).toMatchObject({ tags: ['payday', 'rent'], folder_sync_id: 'f-1' })
    const back = rowToNote(row)
    expect(back).toMatchObject({ tags: ['payday', 'rent'], folder: 'f-1' })
  })

  it('leaves what this device has filed alone when the row says nothing of filing', () => {
    // A row from a server that has not had 028: no tags, no folder_sync_id.
    const { tags: _t, folder_sync_id: _f, ...bare } = noteToRow(local, UID)
    const back = rowToNote(bare)
    expect(back).not.toHaveProperty('tags')
    expect(back).not.toHaveProperty('folder')
  })

  it('reads an unfiled row as unfiled, and tags that are not a list as none', () => {
    expect(
      rowToNote({ sync_id: 'n-3', content: doc, tags: null, folder_sync_id: null, updated_at: local.updatedAt }),
    ).toMatchObject({ tags: [], folder: null })
  })

  it('comes down with its words read off the document, marked as on the server', () => {
    const back = rowToNote({ ...noteToRow(local, UID), title: 'a stale title' })
    expect(back).toMatchObject({
      syncId: 'n-1',
      doc,
      title: 'Payday',
      text: 'Payday\nRent',
      pinned: true,
      editedAt: local.editedAt,
      deletedAt: null,
      synced: SYNCED,
      pushed: true,
    })
  })

  it('carries Recently deleted with it', () => {
    const gone = { ...local, deletedAt: '2026-09-30T03:00:00.000Z' }
    expect(rowToNote(noteToRow(gone, UID)).deletedAt).toBe('2026-09-30T03:00:00.000Z')
  })

  it('reads a row with no document as an empty note, not a crash', () => {
    for (const content of [null, {}, 'text', { type: 'paragraph' }]) {
      expect(rowToNote({ sync_id: 'n-2', content, updated_at: '2026-09-30T00:00:00.000Z' })).toMatchObject({
        doc: { type: 'doc', content: [] },
        title: '',
        text: '',
        pinned: false,
      })
    }
  })
})

describe('note folders', () => {
  it('go up by their sync_id and come down marked as on the server', () => {
    const local = {
      id: 2,
      syncId: 'f-1',
      name: 'Money',
      createdAt: '2026-10-01T00:00:00.000Z',
      updatedAt: '2026-10-02T00:00:00.000Z',
      synced: UNSYNCED,
    }
    const row = folderToRow(local, UID)
    expect(row).toEqual({
      user_id: UID,
      sync_id: 'f-1',
      name: 'Money',
      created_at: local.createdAt,
      updated_at: local.updatedAt,
    })
    expect(row).not.toHaveProperty('local_id')
    expect(rowToFolder(row)).toMatchObject({ syncId: 'f-1', name: 'Money', updatedAt: local.updatedAt, synced: SYNCED })
  })

  it('may come down with no name, without a crash', () => {
    expect(rowToFolder({ sync_id: 'f-2', updated_at: '2026-10-02T00:00:00.000Z' }).name).toBe('')
  })

  it('may be missing from a server that has not had 028: the columns a note gains are optional', () => {
    expect(
      columnsToDrop(
        "Could not find the 'tags' column of 'notes' in the schema cache",
        ['tags', 'folder_sync_id'],
        [],
        ['user_id', 'sync_id'],
      ),
    ).toEqual(['tags'])
    expect(
      columnsToDrop(
        'column "folder_sync_id" of relation "notes" does not exist',
        ['tags', 'folder_sync_id'],
        ['tags'],
        ['user_id', 'sync_id'],
      ),
    ).toEqual(['folder_sync_id'])
  })
})

describe('tags and trips (041)', () => {
  const tx = { txId: 't-1', type: 'expense', amount: 5, date: '2026-07-04T04:00:00.000Z', account: 'Cash' }
  const KEYS = { tx_id: 't-1', type: 'expense', transaction_date: tx.date, amount: 5 }

  it('sends an entry its tags, and none as nothing at all', () => {
    const row = toSupabaseRow({ ...tx, tags: ['baguio'], outsideLimits: true }, UID)
    expect(row).toMatchObject({ tags: ['baguio'], outside_limits: true })
    expect(toSupabaseRow({ ...tx, tags: [] }, UID)).toMatchObject({ tags: null, outside_limits: null })
    expect(toSupabaseRow(tx, UID)).toMatchObject({ tags: null, outside_limits: null })
  })

  it('takes them from the cloud, and one taken off there comes off here', () => {
    expect(toDexieRecord({ ...KEYS, tags: ['Baguio'], outside_limits: true })).toMatchObject({
      tags: ['baguio'],
      outsideLimits: true,
    })
    expect(toDexieRecord({ ...KEYS, tags: null, outside_limits: null })).toMatchObject({
      tags: null,
      outsideLimits: null,
    })
  })

  it('does not touch them for a cloud that has no such columns yet', () => {
    const row = toDexieRecord(KEYS)
    expect('tags' in row).toBe(false)
    expect('outsideLimits' in row).toBe(false)
  })

  it('a trip survives the round trip, a budget of none included', () => {
    const trip = {
      syncId: 'trip-1',
      tag: 'baguio',
      start: '2026-07-03',
      end: '2026-07-05',
      budget: 6000,
      currency: 'PHP',
      outside: false,
      createdAt: '2026-07-01T00:00:00.000Z',
      updatedAt: '2026-07-02T00:00:00.000Z',
    }
    expect(rowToTrip(tripToRow(trip, UID))).toEqual({ ...trip, synced: SYNCED })
    expect(rowToTrip(tripToRow({ ...trip, budget: null, outside: null }, UID))).toMatchObject({
      budget: null,
      outside: true,
    })
  })
})

describe('wishes', () => {
  const local = {
    id: 3,
    syncId: 'w-1',
    name: 'Earbuds',
    price: 8990,
    currency: 'PHP',
    link: 'https://shp.ee/x',
    note: null as string | null,
    coolUntil: '2026-10-20',
    status: 'skipped' as const,
    decidedAt: '2026-10-21T01:00:00.000Z',
    txId: null as string | null,
    goalName: null as string | null,
    createdAt: '2026-10-13T01:00:00.000Z',
    updatedAt: '2026-10-21T01:00:00.000Z',
    synced: UNSYNCED,
  }

  it('go up by their sync_id alone, with no local_id for another device to mistake', () => {
    const row = wishToRow(local, UID)
    expect(row).toEqual({
      user_id: UID,
      sync_id: 'w-1',
      name: 'Earbuds',
      price: 8990,
      currency: 'PHP',
      link: 'https://shp.ee/x',
      note: null,
      cool_until: '2026-10-20',
      status: 'skipped',
      decided_at: local.decidedAt,
      tx_id: null,
      goal_name: null,
      created_at: local.createdAt,
      updated_at: local.updatedAt,
    })
    expect(row).not.toHaveProperty('local_id')
  })

  it("come down as they went, marked as the cloud's", () => {
    const { id: _id, synced: _s, ...rest } = local
    expect(rowToWish(wishToRow(local, UID))).toEqual({ ...rest, synced: SYNCED })
  })

  it('come down waiting when the status is not one the app knows', () => {
    expect(
      rowToWish({
        sync_id: 'w-2',
        name: 'Lamp',
        price: '1200.50',
        status: 'maybe',
        updated_at: '2026-10-21T00:00:00.000Z',
      }),
    ).toMatchObject({ status: 'waiting', price: 1200.5, name: 'Lamp' })
  })
})

describe('isPendingDelete', () => {
  const pending = [
    { table: 'accounts', match: { name: 'Old Wallet' } },
    { table: 'categories', match: { name: 'Food', type: 'expense' } },
  ]

  it('matches a queued delete so a pull cannot resurrect it', () => {
    expect(isPendingDelete(pending, 'accounts', { name: 'Old Wallet' })).toBe(true)
  })

  it('needs every field of the match, not just one', () => {
    expect(isPendingDelete(pending, 'categories', { name: 'Food', type: 'expense' })).toBe(true)
    // Same name, other side of the ledger - a different category.
    expect(isPendingDelete(pending, 'categories', { name: 'Food', type: 'inflow' })).toBe(false)
  })

  it('does not match across tables', () => {
    expect(isPendingDelete(pending, 'debts', { name: 'Old Wallet' })).toBe(false)
  })

  it('is false on an empty queue', () => {
    expect(isPendingDelete([], 'accounts', { name: 'anything' })).toBe(false)
  })
})

/**
 * The one push error sync recovers from instead of throwing.
 *
 * Renaming an account makes its push an INSERT carrying a local_id that is
 * already taken remotely, and the constraint it violates is not the one the
 * upsert resolves on - so no upsert can get past it, and because the pushes
 * run in sequence, one rename stopped every table after it. 008 drops the
 * constraint; this is what keeps sync alive until that is run.
 *
 * The regex is the whole risk. Too broad and it swallows real rejections.
 */
/**
 * The unknown-column net, after it dropped every optional column at once.
 *
 * A column added ahead of its migration (023's `adjust`) made every push fail
 * once, and the retry then left out refund links, split ids, currencies and,
 * for bills, the sync_id the upsert matches on - which turned the retry into
 * an INSERT that collided with the row it meant to update.
 */
describe('unknownColumnOf', () => {
  it('reads the column out of PostgREST and Postgres wording', () => {
    expect(unknownColumnOf("Could not find the 'adjust' column of 'transactions' in the schema cache")).toBe('adjust')
    expect(unknownColumnOf('column "valued_at" of relation "accounts" does not exist')).toBe('valued_at')
    expect(unknownColumnOf('column recurring.type does not exist')).toBe('type')
  })

  it('says nothing when the message names no column', () => {
    expect(unknownColumnOf('PGRST204')).toBeNull()
    expect(unknownColumnOf(undefined)).toBeNull()
  })
})

describe('columnsToDrop', () => {
  const OPT = ['refund_of', 'split_id', 'currency', 'adjust']

  it('drops only the column the refusal names', () => {
    expect(columnsToDrop("Could not find the 'adjust' column of 'transactions'", OPT)).toEqual(['adjust'])
  })

  it('never drops what the upsert matches on', () => {
    const msg = "Could not find the 'sync_id' column of 'recurring'"
    expect(columnsToDrop(msg, ['split', 'sync_id', 'type'], [], ['user_id', 'sync_id'])).toEqual([])
  })

  it('does not drop a column that is not optional', () => {
    expect(columnsToDrop("Could not find the 'amount' column of 'transactions'", OPT)).toEqual([])
  })

  it('falls back to every optional column still sent when the message names none', () => {
    expect(columnsToDrop('42703', OPT, ['adjust'])).toEqual(['refund_of', 'split_id', 'currency'])
    expect(columnsToDrop('42703', OPT, OPT)).toEqual([])
  })
})

describe('isLocalIdConflict', () => {
  it('recognises the rejection a rename actually produces', () => {
    expect(isLocalIdConflict('duplicate key value violates unique constraint "accounts_user_id_local_id_key"')).toBe(
      true,
    )
    expect(isLocalIdConflict('duplicate key value violates unique constraint "categories_user_id_local_id_key"')).toBe(
      true,
    )
  })

  /**
   * The draft this replaced alternated on the bare SQLSTATE, which is every
   * unique violation there is. A duplicate NAME is a real rejection the user
   * has to see - retrying it with a column stripped would hide it.
   */
  it('leaves every other unique violation alone', () => {
    expect(isLocalIdConflict('duplicate key value violates unique constraint "accounts_user_id_name_key"')).toBe(false)
    expect(isLocalIdConflict('duplicate key value violates unique constraint "transactions_user_id_tx_id_key"')).toBe(
      false,
    )
    expect(isLocalIdConflict('23505')).toBe(false)
  })

  it('is not tripped by an unrelated failure, or by nothing at all', () => {
    expect(isLocalIdConflict(`could not find the 'interest_rate' column`)).toBe(false)
    expect(isLocalIdConflict('')).toBe(false)
    expect(isLocalIdConflict(undefined)).toBe(false)
  })
})

/**
 * The bill that came back from the dead.
 *
 * Reported from a phone: two iCloud bills, one at the old 599 and one at the
 * edited 699, and deleting the 599 brought it straight back on refresh.
 *
 * Two faults, and it needed both to happen:
 *
 *   The pull matched a remote bill to a local one on NAME AND AMOUNT. Edit
 *   the amount and the match breaks, so the remote row is added as a second
 *   bill rather than recognised as the same one.
 *
 *   The remote delete was queued by local_id alone. Local ids shift whenever
 *   the database is cleared and re-filled - a JSON restore does exactly that,
 *   since Dexie's auto-increment does not reset - so the delete was aimed at
 *   an id the remote row no longer had. It matched nothing, the row survived,
 *   and the next pull put it back.
 */
describe('deleteRecurringRemote', () => {
  /**
   * The name is gone, and this is the test that says so.
   *
   * Queueing a delete by name matched every row that shared one. The excuse
   * was that over-deleting is repaired by the push that re-uploads the
   * survivors - true only while a survivor exists. Deleting the last local
   * copy of a bill that had duplicates on the server swept all three Spotify
   * rows in one gesture, with nothing left to put them back.
   */
  it('queues the stable id, and only that', async () => {
    const queued: Array<{ t: string; m: Record<string, unknown> }> = []
    await deleteRecurringRemote(11, 'iCloud Subscription', 'sync-abc', (t, m) => queued.push({ t, m }))
    expect(queued).toEqual([{ t: 'recurring', m: { sync_id: 'sync-abc' } }])
  })

  it('never queues a delete by name, whatever it is given', async () => {
    const queued: Array<{ t: string; m: Record<string, unknown> }> = []
    await deleteRecurringRemote(11, 'iCloud Subscription', 'sync-abc', (t, m) => queued.push({ t, m }))
    await deleteRecurringRemote(11, 'iCloud Subscription', null, (t, m) => queued.push({ t, m }))
    await deleteRecurringRemote(null, 'iCloud Subscription', null, (t, m) => queued.push({ t, m }))
    expect(queued.some(q => 'name' in q.m)).toBe(false)
  })

  /** A row from before stamping still has to be deletable, and local_id can
   *  only ever be wrong about one row. */
  it('falls back to the local id when the row has no stable one', async () => {
    const queued: Array<{ t: string; m: Record<string, unknown> }> = []
    await deleteRecurringRemote(11, 'iCloud Subscription', null, (t, m) => queued.push({ t, m }))
    expect(queued).toEqual([{ t: 'recurring', m: { local_id: 11 } }])
  })

  it('queues nothing it cannot identify', async () => {
    const queued: Array<{ t: string; m: Record<string, unknown> }> = []
    await deleteRecurringRemote(null, '', null, (t, m) => queued.push({ t, m }))
    expect(queued).toEqual([])
  })
})

describe('deleteDebtRemote', () => {
  /* The cloud's local_id is whichever device's numbering went up last: debt 5
     here can be another debt there, and it was deleted too. */
  it("queues the stable id alone, never this device's number beside it", async () => {
    const queued: Array<{ t: string; m: Record<string, unknown> }> = []
    const queue = async (t: string, m: Record<string, unknown>) => {
      queued.push({ t, m })
    }
    await deleteDebtRemote(null, 5, 'debt-ben', queue)
    expect(queued).toEqual([{ t: 'debts', m: { sync_id: 'debt-ben' } }])
    await deleteDebtRemote(null, 6, null, queue)
    expect(queued[1]).toEqual({ t: 'debts', m: { local_id: 6 } })
  })
})

/**
 * The stable id (011 + db v11).
 *
 * The assertion that matters is the NEGATIVE one. A row pulled from a database
 * that has not been stamped yet must leave the local syncId alone, and the way
 * that is done is by omitting the key entirely rather than mapping it to null -
 * because `dexieTable.update(id, {syncId: null})` writes the null, and writing
 * the null erases the identity the device just minted. Nothing throws when that
 * regresses; the ids simply stop being stable again, which is the bug.
 */
describe('syncId: the stable identity', () => {
  const withSync = { syncId: 'stable-uuid' }

  const acct = { name: 'BPI', type: 'bank' }
  const cat = { name: 'Food', type: 'expense' }
  const debt = { id: 1, name: 'd', amount: 10, type: 'owed_to_me' }
  const rec = { id: 1, name: 'r', amount: 10, frequency: 'monthly', nextDate: '2026-09-01' }
  const tpl = { id: 1, name: 't', type: 'expense' }
  const goal = { id: 1, name: 'g', target: 100 }

  it('goes out on every table that has one', () => {
    expect(accountToRow({ ...acct, ...withSync }, UID).sync_id).toBe('stable-uuid')
    expect(categoryToRow({ ...cat, ...withSync }, UID).sync_id).toBe('stable-uuid')
    expect(debtToRow({ ...debt, ...withSync }, UID).sync_id).toBe('stable-uuid')
    expect(recurringToRow({ ...rec, ...withSync }, UID).sync_id).toBe('stable-uuid')
    expect(templateToRow({ ...tpl, ...withSync }, UID).sync_id).toBe('stable-uuid')
    expect(goalToRow({ ...goal, ...withSync }, UID).sync_id).toBe('stable-uuid')
  })

  it('sends null rather than undefined for a row minted before v11', () => {
    /* undefined would be dropped from the JSON body and the column left at
       whatever it already held; null is an explicit "this row has no id yet". */
    expect(accountToRow(acct, UID).sync_id).toBeNull()
    expect(debtToRow(debt, UID).sync_id).toBeNull()
  })

  it('comes back in, when the server has one', () => {
    expect(rowToAccount({ name: 'BPI', sync_id: 'x' } as RemoteAccount).syncId).toBe('x')
    expect(rowToCategory({ name: 'Food', sync_id: 'x' } as RemoteCategory).syncId).toBe('x')
    expect(rowToDebt({ name: 'd', sync_id: 'x' } as RemoteDebt).syncId).toBe('x')
    expect(rowToRecurring({ name: 'r', sync_id: 'x' } as RemoteRecurring).syncId).toBe('x')
    expect(rowToTemplate({ name: 't', sync_id: 'x' } as RemoteTemplate).syncId).toBe('x')
    expect(rowToGoal({ name: 'g', sync_id: 'x' } as RemoteGoal).syncId).toBe('x')
  })

  /** The one that protects the identity. */
  it('leaves the key out entirely when the server has none', () => {
    for (const mapped of [
      rowToAccount({ name: 'BPI' } as RemoteAccount),
      rowToCategory({ name: 'Food' } as RemoteCategory),
      rowToDebt({ name: 'd' } as RemoteDebt),
      rowToRecurring({ name: 'r' } as RemoteRecurring),
      rowToTemplate({ name: 't' } as RemoteTemplate),
      rowToGoal({ name: 'g' } as RemoteGoal),
    ]) {
      expect('syncId' in mapped).toBe(false)
    }
  })

  it('leaves it out for an explicit null too, not just a missing column', () => {
    expect('syncId' in rowToDebt({ name: 'd', sync_id: null } as RemoteDebt)).toBe(false)
  })

  /* Spreading a pulled row over a local one is how pullSimpleTable writes an
     update. This is that, and it is the regression the rule above prevents. */
  it('survives being spread over a stamped local row', () => {
    const local = { id: 3, name: 'BPI', syncId: 'mine' }
    expect({ ...local, ...rowToAccount({ name: 'BPI' } as RemoteAccount) }.syncId).toBe('mine')
    expect({ ...local, ...rowToAccount({ name: 'BPI', sync_id: 'theirs' } as RemoteAccount) }.syncId).toBe('theirs')
  })
})

/**
 * fetchAllRows — the cap nobody sees.
 *
 * PostgREST limits how many rows one response may contain (Supabase ships
 * that at 1,000) and does NOT fail when it truncates: it returns the first
 * page and a 200. So `.select('*').eq('user_id', …)` reads as "all of them",
 * is not, and behaves perfectly until the table crosses the cap.
 *
 * It did. A ledger of 1,036 transactions synced the first 1,000, and the 36
 * left behind were the newest - signing in on a clean device restored
 * everything up to early September and silently dropped the rest.
 *
 * The loop is the whole fix, so this is where it gets pinned. Every case is
 * checked against a fake server with a configurable cap, because the one
 * thing a real Supabase cannot do in a unit test is be small.
 */
describe('fetchAllRows', () => {
  /**
   * A server holding `total` rows that will never return more than `cap` of
   * them at once - which is exactly what PostgREST does.
   *
   */
  function fakeServer(total: number, cap = 1000) {
    const calls: number[][] = []
    const rows = Array.from({ length: total }, (_, i) => ({ id: i + 1 }))
    const client = {
      from: () => ({
        select: () => ({
          eq: () => ({
            order: () => ({
              range: async (a: number, b: number) => {
                calls.push([a, b])
                const want = Math.min(b - a + 1, cap)
                return { data: rows.slice(a, a + want), error: null }
              },
            }),
          }),
        }),
      }),
    }
    // Only the calls fetchAllRows makes, so it stands in for the whole client.
    return { client: client as unknown as CloudClient, calls }
  }

  it('brings back a table that fits in one page', async () => {
    const { client, calls } = fakeServer(120)
    const out = await fetchAllRows('transactions', 'u1', client)
    expect(out).toHaveLength(120)
    expect(calls).toHaveLength(2) // the page, then the empty one that ends it
  })

  /** The exact shape of the bug: 1,036 rows behind a 1,000 cap. */
  it('brings back every row past the cap', async () => {
    const { client } = fakeServer(1036)
    const out = await fetchAllRows<{ id: number }>('transactions', 'u1', client)
    expect(out).toHaveLength(1036)
    expect(out[1035].id).toBe(1036)
  })

  it('asks for the next window from where the last one ended', async () => {
    const { client, calls } = fakeServer(1036)
    await fetchAllRows('transactions', 'u1', client)
    expect(calls[0]).toEqual([0, 999])
    expect(calls[1]).toEqual([1000, 1999])
  })

  /**
   * A project configured below the page size. Stepping by PAGE would stop
   * after one short page and call 100 rows the whole table.
   */
  it('survives a server whose cap is smaller than the page it was asked for', async () => {
    const { client } = fakeServer(450, 100)
    const out = await fetchAllRows('transactions', 'u1', client)
    expect(out).toHaveLength(450)
  })

  it('lands exactly on a multiple of the cap without losing or repeating', async () => {
    const { client } = fakeServer(2000)
    const out = await fetchAllRows<{ id: number }>('transactions', 'u1', client)
    expect(out).toHaveLength(2000)
    expect(new Set(out.map(r => r.id)).size).toBe(2000)
  })

  it('is empty for a table with nothing in it', async () => {
    const { client } = fakeServer(0)
    expect(await fetchAllRows('transactions', 'u1', client)).toEqual([])
  })

  it('throws with the table named, rather than returning a short list', async () => {
    const client = {
      from: () => ({
        select: () => ({
          eq: () => ({
            order: () => ({
              range: async () => ({ data: null, error: { message: 'boom' } }),
            }),
          }),
        }),
      }),
    }
    await expect(fetchAllRows('transactions', 'u1', client as unknown as CloudClient)).rejects.toThrow(
      /transactions pull: boom/,
    )
  })
})

/**
 * The delta pull's high-water mark.
 *
 * The mark is the largest updated_at actually RECEIVED, not the clock when
 * the sync finished. Two reasons, and both are failures that would be silent:
 * a wall-clock mark loses any row written between the query returning and the
 * clock being read, and it is wrong by however far this phone sits from the
 * server - which on a phone is a real quantity. A value the server produced
 * has neither problem.
 */
describe('newest', () => {
  it('finds the largest timestamp in a batch', () => {
    const rows = [
      { updated_at: '2026-09-01T00:00:00.000Z' },
      { updated_at: '2026-12-05T02:01:16.000Z' },
      { updated_at: '2026-09-14T00:00:00.000Z' },
    ]
    expect(newest(rows, 'updated_at')).toBe('2026-12-05T02:01:16.000Z')
  })

  /** No rows means no news, and the mark must stay where it was. */
  it('is null for an empty batch, so the mark does not move', () => {
    expect(newest([], 'updated_at')).toBeNull()
  })

  it('ignores rows with nothing in that column', () => {
    const rows = [{ updated_at: null }, { updated_at: '2026-05-01T00:00:00.000Z' }, {}]
    expect(newest(rows, 'updated_at')).toBe('2026-05-01T00:00:00.000Z')
  })

  it('reads whichever column it is given', () => {
    expect(newest([{ deleted_at: '2026-02-02T00:00:00.000Z' }], 'deleted_at')).toBe('2026-02-02T00:00:00.000Z')
  })
})

describe('fetchAllRows, asking only for what changed', () => {
  /** Records the filters applied, so the query can be asserted. */
  function spyServer(rows: Array<{ id: number }> = []) {
    const filters: string[][] = []
    const client = {
      from: () => ({
        select: () => ({
          eq: () => {
            const q = {
              gt: (col: string, val: string) => {
                filters.push([col, val])
                return q
              },
              order: () => ({ range: async (a: number) => ({ data: a === 0 ? rows : [], error: null }) }),
            }
            return q
          },
        }),
      }),
    }
    return { client: client as unknown as CloudClient, filters }
  }

  it('applies no filter when there is no watermark, which is a first sync', async () => {
    const { client, filters } = spyServer([{ id: 1 }])
    await fetchAllRows('transactions', 'u1', client, null)
    expect(filters).toEqual([])
  })

  it('asks only for rows after the mark when there is one', async () => {
    const { client, filters } = spyServer([{ id: 1 }])
    await fetchAllRows('transactions', 'u1', client, { column: 'updated_at', after: '2026-09-01T00:00:00.000Z' })
    /* Once per page, not once per call - every request in the loop carries
       the same filter, which is what keeps the window consistent across
       pages. */
    expect(filters.length).toBeGreaterThan(0)
    for (const f of filters) {
      expect(f).toEqual(['updated_at', '2026-09-01T00:00:00.000Z'])
    }
  })

  it('still pages a filtered read, so a big catch-up is not truncated either', async () => {
    const { client } = spyServer(Array.from({ length: 1000 }, (_, i) => ({ id: i })))
    const out = await fetchAllRows('transactions', 'u1', client, {
      column: 'updated_at',
      after: '2026-01-01T00:00:00.000Z',
    })
    expect(out).toHaveLength(1000)
  })
})

/**
 * needsStamping - the decision that stops a first sync duplicating a table.
 *
 * The push resolves conflicts on sync_id for debts, recurring and templates.
 * A remote row with a NULL sync_id cannot satisfy that target, so it can
 * never be updated: the push inserts, and the table doubles.
 *
 * Every device passes through exactly that state once - the first time it
 * runs after 011, with its own rows stamped and the server's copies not. This
 * is the rule that gets it across, and it runs once and then never again,
 * which is precisely the code nobody gets to observe twice.
 */
describe('needsStamping', () => {
  const remote: { id?: string; sync_id: string | null; name: string } = { id: 'uuid-1', sync_id: null, name: 'Spotify' }
  const local = { id: 2, syncId: 'stable-abc', name: 'Spotify' }

  it('hands our id over when the server has none', () => {
    expect(needsStamping(remote, local)).toEqual({ id: 'uuid-1', sync_id: 'stable-abc' })
  })

  /** Already stamped: leave it alone. Overwriting would steal a row another
   *  device is addressing by that id. */
  it('leaves a row that already has one', () => {
    expect(needsStamping({ ...remote, sync_id: 'theirs' }, local)).toBeNull()
  })

  it('does nothing when the local row has no id to give', () => {
    expect(needsStamping(remote, { id: 2, syncId: null })).toBeNull()
    expect(needsStamping(remote, undefined)).toBeNull()
  })

  /** The update is addressed by the remote primary key - not by the sync_id,
   *  which is the thing being given. No key, no update. */
  it('does nothing without a primary key to address', () => {
    expect(needsStamping({ sync_id: null, name: 'Spotify' }, local)).toBeNull()
  })

  it('survives being handed nothing', () => {
    expect(needsStamping(null, local)).toBeNull()
  })

  /* An empty string is not an id. It would satisfy a truthiness check on the
     local side and then write a value no row can ever be found by. */
  it('treats an empty local id as no id', () => {
    expect(needsStamping(remote, { id: 2, syncId: '' })).toBeNull()
  })
})
