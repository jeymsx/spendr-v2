import { describe, it, expect, beforeEach, vi } from 'vitest'

import type { Recurring, Template, Transaction, TrashRow } from '@/types'

/**
 * postCardPayment — the write behind "Swipe to pay" on a card's own page.
 *
 * ── Why this one is worth a fake database ──
 *
 * Most tests in this repo pin a pure function and stub `db` to an empty
 * object, because the thing under test never touches it. That would prove
 * nothing here: postCardPayment IS a database write, and every property worth
 * asserting — the shape of the row, the direction the two balances move, that
 * both happen together or not at all — only exists once something is stored.
 *
 * So `db` is a small in-memory stand-in that models the handful of Dexie calls
 * this path makes, with the same semantics: `accounts` is keyed by `id` and
 * queried by `name`, `balances` is keyed by `account`, `add` returns the new
 * id. It is not a Dexie emulator and does not try to be.
 *
 * ── What is actually being guarded ──
 *
 * The sign. A card's stored balance is negative-owed: an expense on a card
 * does `-a`, so a charge drives it DOWN. That means a payment has to move it
 * back UP toward zero, exactly like a transfer into any other account.
 *
 * It was backwards in shipped code — `toCredit ? -a : +a` — so every card
 * payment ever made through the transfer form deepened the debt it was paying
 * off. It hid for a long time because nothing user-facing reads the stored
 * figure for a credit account; the card page derives its own from the
 * transactions. The number just drifted underneath.
 *
 * A unit test would have caught it in a second, and there wasn't one. This is
 * that test. Each assertion here has been checked against a deliberately
 * broken copy of txHelpers.ts — reinstating the sign bug fails three of them,
 * removing the overdraw guard fails two, and moving the balance write outside
 * the transaction fails one.
 */

/** A stored row, as loosely as the fake needs it: the module under test reads the fields. */
type Row = { id?: number; [field: string]: unknown }

interface Store {
  nextId: number
  transactions: Row[]
  accounts: Row[]
  balances: Row[]
  debts: Row[]
  recurring: Row[]
  templates: Row[]
  meta: Row[]
  trash: Row[]
  categories: Row[]
}

let store: Store

/**
 * One table. `rows` is an accessor rather than the array itself so a fresh
 * `store` in beforeEach reaches every table without rebuilding `db`.
 * `key` is the property Dexie would key on.
 */
function table(rows: () => Row[], key: string) {
  return {
    async add(row: Row) {
      const id = store.nextId++
      rows().push({ ...row, id })
      return id
    },
    /** id:  by the table's own key, as Dexie does - meta is keyed by `key` */
    async get(id: number | string) {
      return rows().find(r => (key === 'id' ? r.id === id : r[key] === id)) ?? undefined
    },
    async update(id: number, patch: Row) {
      const row = rows().find(r => r.id === id)
      if (!row) return 0
      Object.assign(row, patch)
      return 1
    },
    async delete(id: number | string) {
      const all = rows()
      const i = all.findIndex(r => r.id === id || r[key] === id)
      if (i !== -1) all.splice(i, 1)
    },
    async put(row: Row) {
      const all = rows()
      const i = all.findIndex(r => r[key] === row[key])
      if (i === -1) all.push({ ...row })
      else all[i] = { ...all[i], ...row }
      return row[key]
    },
    async clear() {
      rows().splice(0)
    },
    async count() {
      return rows().length
    },
    where(field: string) {
      return {
        below(value: string | number) {
          // Only ever compared like with like: dates with dates.
          const hits = () => rows().filter(r => (r[field] as string | number) < value)
          return {
            async toArray() {
              return hits()
            },
            async delete() {
              const gone = new Set(hits())
              const all = rows()
              for (let i = all.length - 1; i >= 0; i--) if (gone.has(all[i])) all.splice(i, 1)
              return gone.size
            },
          }
        },
        equals(value: unknown) {
          const hits = () => rows().filter(r => r[field] === value)
          /* .filter() narrows a Collection and returns one, so it has to be
             chainable rather than an array method - saveTemplate reads
             .where().equals().filter().first() to tell an expense template
             from an inflow one of the same name. */
          const collection = (get: () => Row[]) => ({
            async first() {
              return get()[0] ?? undefined
            },
            async toArray() {
              return get()
            },
            async count() {
              return get().length
            },
            filter(fn: (r: Row) => boolean) {
              return collection(() => get().filter(fn))
            },
          })
          return collection(hits)
        },
      }
    },
    async toArray() {
      return rows().slice()
    },
    /** A Collection of the whole table, narrowed: db/bills.ts chargeFor reads .filter().first(). */
    filter(fn: (r: Row) => boolean) {
      const hits = () => rows().filter(fn)
      return {
        async first() {
          return hits()[0] ?? undefined
        },
        async toArray() {
          return hits()
        },
      }
    },
  }
}

const db = {
  transactions: table(() => store.transactions, 'id'),
  accounts: table(() => store.accounts, 'id'),
  balances: table(() => store.balances, 'account'),
  debts: table(() => store.debts, 'id'),
  recurring: table(() => store.recurring, 'id'),
  templates: table(() => store.templates, 'id'),
  meta: table(() => store.meta, 'key'),
  trash: table(() => store.trash, 'id'),
  categories: table(() => store.categories, 'id'),
  /**
   * Dexie runs the body and rolls back if it throws. The rollback is the part
   * a fake cannot fake cheaply, so this snapshots the tables first and
   * restores them on the way out of a throw — which is what makes the
   * atomicity test below mean something rather than pass by default.
   */
  async transaction(_mode: string, _tables: unknown, fn: () => Promise<unknown>) {
    const snapshot = JSON.parse(
      JSON.stringify({
        transactions: store.transactions,
        accounts: store.accounts,
        balances: store.balances,
        debts: store.debts,
      }),
    )
    try {
      return await fn()
    } catch (e) {
      Object.assign(store, snapshot)
      throw e
    }
  },
}

vi.mock('./db', () => ({ default: db, UNSYNCED: 0, SYNCED: 1, TRASH_DAYS: 30 }))

const {
  postCardPayment,
  postRefund,
  postSplitExpense,
  deleteTxGroup,
  OverdrawError,
  updateTransaction,
  settleWithPerson,
  saveTemplate,
  recategorize,
  refile,
  syncTransferFee,
  postRecurringCharge,
  postRecurringTransfer,
  skipRecurring,
  TransferSetupError,
  restoreDeletedTx,
} = await import('./txHelpers')
const { isFeeOf } = await import('@/features/transactions/lib/transferFee')
const { moveToTrash, restoreFromTrash, purgeTrash, describeEntry, deleteForever, MissingAccountError } =
  await import('./trash')

/* The fake stores loose rows; each is handed to the module as the row it
   expects, with the fields that path reads. */
type CardPaymentIn = Parameters<typeof postCardPayment>[0]
type SettleIn = Parameters<typeof settleWithPerson>[0]
type Overdraw = InstanceType<typeof OverdrawError>

/** A card owing 3,200 and a savings account holding 10,000. */
beforeEach(() => {
  store = {
    nextId: 1,
    transactions: [],
    accounts: [
      { id: 1, name: 'ZZ Test Card', type: 'credit', balance: -3200, creditLimit: 20000 },
      { id: 2, name: 'Maya Savings', type: 'savings', balance: 10000 },
      { id: 3, name: 'Other Card', type: 'credit', balance: -500 },
    ],
    balances: [
      { account: 'ZZ Test Card', balance: -3200 },
      { account: 'Maya Savings', balance: 10000 },
    ],
    debts: [],
    recurring: [],
    templates: [],
    meta: [],
    trash: [],
    categories: [],
  }
})

// Every name these look up is seeded in beforeEach.
const acct = (name: string) => store.accounts.find(a => a.name === name)!
const bal = (name: string) => store.balances.find(b => b.account === name)!
const pay = (over: Row = {}) =>
  postCardPayment({
    cardName: 'ZZ Test Card',
    fromName: 'Maya Savings',
    amount: 3200,
    ...over,
  } as unknown as CardPaymentIn)

describe('postCardPayment', () => {
  it('writes one categoryless transfer from the funder to the card', async () => {
    await pay()

    expect(store.transactions).toHaveLength(1)
    const tx = store.transactions[0]
    expect(tx.type).toBe('transfer')
    expect(tx.amount).toBe(3200)
    expect(tx.fromAccount).toBe('Maya Savings')
    expect(tx.toAccount).toBe('ZZ Test Card')
    /* No category, and this is not an oversight to tidy up later. Every peso
       on the statement was already booked as an expense when it was swiped;
       filing the payment under a category too would count the month's
       spending a second time. */
    expect(tx.category).toBeUndefined()
    expect(tx.synced).toBe(0)
  })

  it('returns the new row id, so the caller can offer an undo', async () => {
    const id = await pay()
    expect(id).toBe(store.transactions[0].id)
  })

  /**
   * The regression. Paying 3,200 against 3,200 owed has to land on zero.
   *
   * If the sign inverts, this reads -6,400 — the exact failure that shipped.
   */
  it('moves the card toward zero, not further into debt', async () => {
    await pay()

    expect(acct('ZZ Test Card').balance).toBe(0)
    expect(bal('ZZ Test Card').balance).toBe(0)
  })

  it('takes the money out of the funding account', async () => {
    await pay()

    expect(acct('Maya Savings').balance).toBe(6800)
    expect(bal('Maya Savings').balance).toBe(6800)
  })

  /**
   * Overpaying is allowed and has to leave a credit on the card rather than
   * clamping at zero — that surplus is real money, and getCreditStatus carries
   * it forward to offset next month.
   */
  it('leaves an overpayment sitting on the card as a credit', async () => {
    await pay({ amount: 3312 })

    expect(acct('ZZ Test Card').balance).toBe(112)
    expect(acct('Maya Savings').balance).toBe(6688)
  })

  it('stamps the row it writes, and leaves both accounts as they were: a balance moving is not an edit to the account', async () => {
    const before = [acct('ZZ Test Card').updatedAt, acct('Maya Savings').updatedAt]
    await pay()

    expect(store.transactions[0].updatedAt).toBeTruthy()
    expect([acct('ZZ Test Card').updatedAt, acct('Maya Savings').updatedAt]).toEqual(before)
  })

  describe('refuses a payment that cannot mean anything', () => {
    it('with no account on one end', async () => {
      await expect(pay({ fromName: '' })).rejects.toThrow(/both ends/i)
      await expect(pay({ cardName: '' })).rejects.toThrow(/both ends/i)
    })

    it('with no amount, or a negative one', async () => {
      await expect(pay({ amount: 0 })).rejects.toThrow(/needs an amount/i)
      await expect(pay({ amount: -50 })).rejects.toThrow(/needs an amount/i)
    })

    /* A card paying itself would move its balance down and up by the same
       figure and report the statement settled by more debt. */
    it('from a card to itself', async () => {
      await expect(pay({ fromName: 'ZZ Test Card' })).rejects.toThrow(/itself/i)
    })

    it('and writes nothing when it refuses', async () => {
      await expect(pay({ amount: 0 })).rejects.toThrow()
      expect(store.transactions).toHaveLength(0)
      expect(acct('ZZ Test Card').balance).toBe(-3200)
    })
  })

  describe('overdraw', () => {
    it('throws OverdrawError, carrying what the caller needs to explain it', async () => {
      const err = (await pay({ amount: 12000 }).catch((e: unknown) => e)) as Overdraw

      expect(err).toBeInstanceOf(OverdrawError)
      expect(err.account).toBe('Maya Savings')
      expect(err.balance).toBe(10000)
      expect(err.amount).toBe(12000)
    })

    it('writes nothing on the way out', async () => {
      await expect(pay({ amount: 12000 })).rejects.toThrow(OverdrawError)

      expect(store.transactions).toHaveLength(0)
      expect(acct('Maya Savings').balance).toBe(10000)
      expect(acct('ZZ Test Card').balance).toBe(-3200)
    })

    /* The warning sheet retries with the flag set. The app warns and lets you
       through everywhere else money moves, because the balance it knows about
       is not always the balance you have. */
    it('goes through on a retry with allowOverdraw', async () => {
      await pay({ amount: 12000, allowOverdraw: true })

      expect(store.transactions).toHaveLength(1)
      expect(acct('Maya Savings').balance).toBe(-2000)
      expect(acct('ZZ Test Card').balance).toBe(8800)
    })

    /**
     * Paying one card from another is blocked upstream — the sheet filters
     * credit accounts out of the picker — but the overdraw check would let it
     * through, because a card has no balance to overdraw. Pinning it so the
     * exemption stays deliberate rather than becoming a hole if a future
     * caller skips the filter.
     */
    it('does not fire for a credit funder, which has no balance to overdraw', async () => {
      await postCardPayment({
        cardName: 'ZZ Test Card',
        fromName: 'Other Card',
        amount: 9999,
      })

      expect(store.transactions).toHaveLength(1)
    })
  })

  /**
   * The row and the two balances are one decision. A failure part-way has to
   * leave the ledger as it found it, or a payment exists with no money moved -
   * or worse, money moves with no payment to show for it.
   */
  it('rolls the row back if the balance write fails', async () => {
    const realUpdate = db.accounts.update
    db.accounts.update = async () => {
      throw new Error('disk on fire')
    }

    await expect(pay()).rejects.toThrow(/disk on fire/)

    db.accounts.update = realUpdate
    expect(store.transactions).toHaveLength(0)
    expect(acct('ZZ Test Card').balance).toBe(-3200)
    expect(acct('Maya Savings').balance).toBe(10000)
  })
})

describe('postRefund', () => {
  /** A 2,400 purchase on the card, already stored with its balance applied. */
  beforeEach(() => {
    store.transactions.push({
      id: 90,
      txId: 'buy-1',
      type: 'expense',
      amount: 2400,
      category: 'Groceries',
      account: 'ZZ Test Card',
      date: '2026-09-02T08:00:00+08:00',
    })
  })

  const refund = (over = {}) => postRefund({ originalTxId: 'buy-1', amount: 500, ...over })

  it('writes a NEGATIVE expense carrying the link back', async () => {
    await refund()

    const r = store.transactions.find(t => t.refundOf === 'buy-1')!
    expect(r.type).toBe('expense')
    /* The whole mechanism: negative, so every sum-by-category in the app is
       right about it without being told refunds exist. */
    expect(r.amount).toBe(-500)
  })

  it('inherits the category, so the one it came from stops being overstated', async () => {
    await refund()
    expect(store.transactions.find(t => t.refundOf === 'buy-1')!.category).toBe('Groceries')
  })

  it('puts the money back, with no special case to get wrong', async () => {
    await refund()
    // The card was at -3200 owing; 500 back moves it toward zero.
    expect(acct('ZZ Test Card').balance).toBe(-2700)
  })

  /** A card refund can arrive as cash, or against a different card. */
  it('can land somewhere other than where the money left', async () => {
    await refund({ toAccount: 'Maya Savings' })

    expect(store.transactions.find(t => t.refundOf === 'buy-1')!.account).toBe('Maya Savings')
    expect(acct('Maya Savings').balance).toBe(10500)
    expect(acct('ZZ Test Card').balance).toBe(-3200)
  })

  it('refuses what cannot mean anything, and writes nothing', async () => {
    await expect(refund({ amount: 0 })).rejects.toThrow(/needs an amount/i)
    await expect(refund({ originalTxId: 'nope' })).rejects.toThrow(/no longer here/i)
    await expect(refund({ originalTxId: '' })).rejects.toThrow(/came from/i)
    expect(store.transactions.filter(t => t.refundOf)).toHaveLength(0)
  })

  /** Refunding a transfer or an inflow is not a thing. */
  it('refuses to refund anything that is not a purchase', async () => {
    store.transactions.push({ id: 91, txId: 'in-1', type: 'inflow', amount: 100, account: 'Maya Savings' })
    await expect(postRefund({ originalTxId: 'in-1', amount: 50 })).rejects.toThrow(/purchase/i)
  })
})

describe('postSplitExpense', () => {
  const legs = [
    { category: 'Groceries', amount: 2400 },
    { category: 'Household', amount: 800 },
  ]
  const split = (over = {}) => postSplitExpense({ account: 'Maya Savings', legs, ...over })

  it('writes one ordinary expense per category, sharing an id', async () => {
    const { splitId } = await split()

    const rows = store.transactions.filter(t => t.splitId === splitId)
    expect(rows).toHaveLength(2)
    expect(rows.map(r => r.category).sort()).toEqual(['Groceries', 'Household'])
    /* Ordinary expenses, so every existing sum-by-category is already right
       about them without knowing splits exist. */
    expect(rows.every(r => r.type === 'expense')).toBe(true)
  })

  it('moves the balance once, by the total', async () => {
    await split()
    expect(acct('Maya Savings').balance).toBe(6800)
  })

  it('needs two categories to be a split at all', async () => {
    await expect(split({ legs: [legs[0]] })).rejects.toThrow(/at least two/i)
    // A leg with no amount is not a leg, so this is still a split of one.
    await expect(split({ legs: [legs[0], { category: 'X', amount: 0 }] })).rejects.toThrow(/at least two/i)
    expect(store.transactions).toHaveLength(0)
  })

  it('checks the total against the balance, not each leg', async () => {
    const err = (await split({
      legs: [
        { category: 'Groceries', amount: 6000 },
        { category: 'Household', amount: 6000 },
      ],
    }).catch((e: unknown) => e)) as Overdraw

    // Neither leg overdraws 10,000 on its own; together they do.
    expect(err).toBeInstanceOf(OverdrawError)
    expect(err.amount).toBe(12000)
    expect(store.transactions).toHaveLength(0)
  })

  it('goes through on a retry with allowOverdraw', async () => {
    await split({
      legs: [
        { category: 'Groceries', amount: 6000 },
        { category: 'Household', amount: 6000 },
      ],
      allowOverdraw: true,
    })

    expect(store.transactions).toHaveLength(2)
    expect(acct('Maya Savings').balance).toBe(-2000)
  })
})

/**
 * What has to go with a deleted row, found by trying to break the app rather
 * than by using it.
 *
 * Two shapes here are meaningless alone, and both were being stranded. The
 * split one is the dangerous half because it looks fine: nothing is red and
 * no total on that row is wrong, the account is just quietly short.
 */
describe('deleteTxGroup takes the rows that cannot stand alone', () => {
  const purchase = () => ({
    id: 90,
    txId: 'buy-1',
    type: 'expense',
    amount: 1000,
    category: 'Groceries',
    account: 'Maya Savings',
    date: '2026-09-02T08:00:00+08:00',
  })

  it('deletes a refund along with the purchase it refunded', async () => {
    store.transactions.push(purchase())
    await postRefund({ originalTxId: 'buy-1', amount: 300 })
    expect(store.transactions).toHaveLength(2)

    await deleteTxGroup([store.transactions.find(t => t.txId === 'buy-1')] as unknown as Transaction[])

    expect(store.transactions).toHaveLength(0)
  })

  /**
   * A refund left behind is a negative expense nothing explains. It keeps
   * moving the balance and keeps reducing a category, with no screen that
   * will ever say why.
   */
  it('leaves the balance where it started, with nothing stranded', async () => {
    store.transactions.push(purchase())
    await applyStartingSpend(1000)
    await postRefund({ originalTxId: 'buy-1', amount: 300 })

    await deleteTxGroup([store.transactions.find(t => t.txId === 'buy-1')] as unknown as Transaction[])

    expect(acct('Maya Savings').balance).toBe(10000)
  })

  /**
   * The one that hides. Delete one leg of a 1,000 purchase split 600/400 and
   * the ledger says 400 while 1,000 genuinely left the account.
   */
  it('deletes every leg of a split, not just the one tapped', async () => {
    const { ids } = await postSplitExpense({
      account: 'Maya Savings',
      legs: [
        { category: 'Groceries', amount: 600 },
        { category: 'Household', amount: 400 },
      ],
    })
    expect(store.transactions).toHaveLength(2)

    await deleteTxGroup([store.transactions.find(t => t.id === ids[0])] as unknown as Transaction[])

    expect(store.transactions).toHaveLength(0)
    expect(acct('Maya Savings').balance).toBe(10000)
  })

  /* A loan payment is a principal transfer and an interest expense written
     together (db/accountWrites.ts payLoan). Either half alone is wrong: the
     interest would stay counted as spending with the payment gone. */
  it('deletes both halves of a loan payment, whichever was tapped', async () => {
    const at = '2026-09-28T02:00:00.000Z'
    store.transactions.push(
      {
        id: 70,
        txId: 'lp-1',
        type: 'transfer',
        amount: 9070,
        fromAccount: 'Maya Savings',
        toAccount: 'Car Loan',
        description: 'Loan payment · Car Loan',
        date: at,
      },
      {
        id: 71,
        txId: 'lp-2',
        type: 'expense',
        amount: 3780,
        account: 'Maya Savings',
        category: 'Loan interest',
        description: 'Interest · Car Loan',
        date: at,
      },
      {
        id: 72,
        txId: 'lunch',
        type: 'expense',
        amount: 200,
        account: 'Maya Savings',
        category: 'Food',
        description: 'Lunch',
        date: at,
      },
    )
    await deleteTxGroup([store.transactions.find(t => t.id === 71)] as unknown as Transaction[])
    expect(store.transactions.map(t => t.txId)).toEqual(['lunch'])
  })

  /**
   * What happens to a receivable when its purchase is deleted turns on one
   * question: has any money moved against it?
   *
   * These two cases used to be one. Every receivable was kept and unhooked,
   * which left a share of a purchase that no longer exists sitting on the
   * debts page as a number nothing explains - reported from the phone as
   * "when i delete the transaction, the debt of that person remains".
   */
  const receivable = (over = {}) => ({
    id: 5,
    name: 'Gelo',
    contact: 'Gelo',
    amount: 300,
    amountPaid: 0,
    type: 'owed_to_me',
    sourceTxId: 'buy-1',
    sourceCategory: 'Groceries',
    ...over,
  })

  it('deletes a receivable nothing has been paid on', async () => {
    store.transactions.push(purchase())
    store.debts.push(receivable())

    await deleteTxGroup([store.transactions.find(t => t.txId === 'buy-1')] as unknown as Transaction[])

    expect(store.debts).toHaveLength(0)
  })

  /**
   * Once they have handed you money the row stops being derived from the
   * purchase, so it survives - unhooked, because a debt pointing at a
   * deleted purchase can never be settled: settling routes through
   * postRefund, which refuses a purchase that is gone.
   */
  it('keeps one that has been part paid, and unhooks it', async () => {
    store.transactions.push(purchase())
    store.debts.push(receivable({ amountPaid: 100 }))

    await deleteTxGroup([store.transactions.find(t => t.txId === 'buy-1')] as unknown as Transaction[])

    expect(store.debts).toHaveLength(1)
    expect(store.debts[0].sourceTxId).toBeNull()
    expect(store.debts[0].amountPaid).toBe(100)
  })

  /** A debt that was never tied to this purchase is nobody's business here. */
  it('leaves an unrelated debt alone', async () => {
    store.transactions.push(purchase())
    store.debts.push(receivable({ id: 6, sourceTxId: null }))

    await deleteTxGroup([store.transactions.find(t => t.txId === 'buy-1')] as unknown as Transaction[])

    expect(store.debts).toHaveLength(1)
  })
})

/** The balance effect a seeded purchase would have had. */
async function applyStartingSpend(amount: number) {
  const a = acct('Maya Savings')
  a.balance = Math.round(((a.balance as number) - amount) * 100) / 100
}

/**
 * updateTransaction — editing a row that already moved money.
 *
 * The whole risk is the balance. An edit has to move the account by the
 * DIFFERENCE, and the only way to get that right for every kind of change -
 * amount up, amount down, account moved, transfer legs swapped - is to undo
 * the old row's whole effect and apply the new one's. These assertions were
 * checked against a broken copy that applies the new amount without reversing
 * the old: four of them fail.
 */
describe('updateTransaction', () => {
  const expense = (over: Row = {}) => {
    const row = {
      id: 90,
      txId: 'tx-90',
      type: 'expense',
      amount: 500,
      description: 'Lunch',
      category: 'Food',
      account: 'Maya Savings',
      date: '2026-09-01T10:00:00.000Z',
      ...over,
    }
    store.transactions.push(row)
    return row
  }

  it('moves the balance by the difference, not by the new figure', async () => {
    const tx = expense()
    // The 500 is already out: the account holds 10,000 with it spent.
    await updateTransaction(tx as unknown as Transaction, { amount: 800 })
    expect(acct('Maya Savings').balance).toBe(10000 - 300)
  })

  it('gives money back when the amount comes down', async () => {
    const tx = expense()
    await updateTransaction(tx as unknown as Transaction, { amount: 200 })
    expect(acct('Maya Savings').balance).toBe(10000 + 300)
  })

  it('leaves the balance alone when the amount does not change', async () => {
    const tx = expense()
    await updateTransaction(tx as unknown as Transaction, { description: 'Dinner' })
    expect(acct('Maya Savings').balance).toBe(10000)
    expect(store.transactions[0].description).toBe('Dinner')
  })

  /** Moving an expense to another account has to credit one and charge the other. */
  it('hands the charge over when the account changes', async () => {
    const tx = expense()
    await updateTransaction(tx as unknown as Transaction, { account: 'ZZ Test Card' })
    expect(acct('Maya Savings').balance).toBe(10500)
    expect(acct('ZZ Test Card').balance).toBe(-3700)
  })

  /** An inflow moves the other way, and reversing it has to as well. */
  it('reverses an inflow in the right direction', async () => {
    const tx = expense({ type: 'inflow', amount: 1000 })
    await updateTransaction(tx as unknown as Transaction, { amount: 400 })
    expect(acct('Maya Savings').balance).toBe(10000 - 600)
  })

  it('swaps both legs of a transfer', async () => {
    const tx = expense({
      type: 'transfer',
      amount: 1000,
      account: undefined,
      fromAccount: 'Maya Savings',
      toAccount: 'ZZ Test Card',
    })
    await updateTransaction(tx as unknown as Transaction, {
      fromAccount: 'ZZ Test Card',
      toAccount: 'Maya Savings',
    })
    // Undo: savings +1000, card -1000. Apply: card -1000, savings +1000.
    expect(acct('Maya Savings').balance).toBe(12000)
    expect(acct('ZZ Test Card').balance).toBe(-5200)
  })

  /** The identity other rows point at. A refund's refundOf would be orphaned. */
  it('never changes txId', async () => {
    const tx = expense()
    await updateTransaction(tx as unknown as Transaction, { amount: 900 })
    expect(store.transactions[0].txId).toBe('tx-90')
  })

  it('marks the row unsynced so the change is pushed', async () => {
    const tx = expense()
    await updateTransaction(tx as unknown as Transaction, { amount: 900 })
    expect(store.transactions[0].synced).toBe(0)
    expect(typeof store.transactions[0].updatedAt).toBe('string')
  })

  it('refuses a row that is not stored', async () => {
    await expect(updateTransaction({} as unknown as Transaction, { amount: 1 })).rejects.toThrow(/nothing to update/i)
  })
})

/**
 * Settling, and then undoing it.
 *
 * The two halves of a settlement - money in the ledger, amountPaid on the
 * debts - were written with nothing joining them, so deleting the
 * transaction gave the money back and left the rows marked paid. These
 * exercise the round trip, because that is the only place the join is
 * observable.
 */
describe('settleWithPerson, and reversing it', () => {
  const owed = (over: Row = {}) => {
    const row = {
      id: 70,
      syncId: 'debt-70',
      contact: 'Gelo',
      name: 'Gelo',
      type: 'owed_to_me',
      amount: 250,
      amountPaid: 0,
      createdAt: '2026-08-01',
      ...over,
    }
    store.debts.push(row)
    return row
  }

  const settle = (rows: Row[], amount: number) =>
    settleWithPerson({
      person: 'Gelo',
      rows,
      amount,
      account: 'Maya Savings',
      direction: 'owed_to_me',
    } as unknown as SettleIn)

  it('takes a part payment and leaves the rest owing', async () => {
    const d = owed()
    await settle([d], 100)
    expect(store.debts[0].amountPaid).toBe(100)
    expect(acct('Maya Savings').balance).toBe(10100)
  })

  it('records what it moved, keyed on the stable id', async () => {
    const d = owed()
    const { tx } = await settle([d], 100)
    expect(tx!.settles).toEqual([{ syncId: 'debt-70', id: 70, delta: 100 }])
  })

  /** The bug this exists to prevent. */
  it('puts the debt back when the payment is deleted', async () => {
    const d = owed()
    const { tx } = await settle([d], 100)
    await deleteTxGroup([tx] as unknown as Transaction[])

    expect(store.debts.find(x => x.id === 70)!.amountPaid).toBe(0)
    expect(acct('Maya Savings').balance).toBe(10000)
  })

  it('puts back only what that payment moved, not the whole row', async () => {
    const d = owed({ amountPaid: 50 })
    const { tx } = await settle([d], 100)
    expect(store.debts[0].amountPaid).toBe(150)
    await deleteTxGroup([tx] as unknown as Transaction[])
    expect(store.debts[0].amountPaid).toBe(50)
  })

  /** Paying over the balance opens a credit row, which is part of the payment. */
  it('opens a credit row for the overpayment, and takes it back on delete', async () => {
    const d = owed()
    const { tx, credit } = await settle([d], 400)
    expect(credit).toBe(150)
    expect(store.debts).toHaveLength(2)
    expect(store.debts[1].type).toBe('i_owe')
    expect(store.debts[1].amount).toBe(150)

    await deleteTxGroup([tx] as unknown as Transaction[])
    expect(store.debts).toHaveLength(1)
    expect(store.debts[0].amountPaid).toBe(0)
  })

  it('spreads across two rows oldest first, and reverses both', async () => {
    const a = owed({ id: 70, syncId: 'd-a', amount: 100, createdAt: '2026-07-01' })
    const b = owed({ id: 71, syncId: 'd-b', amount: 200, createdAt: '2026-08-01' })
    const { tx } = await settle([a, b], 250)
    expect(store.debts.find(x => x.id === 70)!.amountPaid).toBe(100)
    expect(store.debts.find(x => x.id === 71)!.amountPaid).toBe(150)

    await deleteTxGroup([tx] as unknown as Transaction[])
    expect(store.debts.find(x => x.id === 70)!.amountPaid).toBe(0)
    expect(store.debts.find(x => x.id === 71)!.amountPaid).toBe(0)
  })

  /** A local id means nothing on another device; the stable one is the key. */
  it('reverses by syncId even when the local id has shifted', async () => {
    const d = owed()
    const { tx } = await settle([d], 100)
    // What a JSON restore does: same row, new counter.
    store.debts[0].id = 900
    await deleteTxGroup([tx] as unknown as Transaction[])
    expect(store.debts[0].amountPaid).toBe(0)
  })
})

/**
 * saveTemplate, and the timestamp it did not set.
 *
 * Saving an expense as a template worked and then undid itself: the row
 * appeared, and after a reload it had been replaced by a stranger. The pull
 * takes a remote row only when it is strictly NEWER, and a row created
 * without an updatedAt reads as infinitely old - so the next sync overwrote
 * it with whatever remote row happened to share its local_id, of which there
 * were nine.
 *
 * The stamp lives in the creating hook in db/db.ts now, which this fake db
 * does not run - so these assert the shape saveTemplate itself must produce
 * for the row to survive, whichever layer ends up putting it there.
 */
describe('saveTemplate', () => {
  const tpl = { name: 'Grab to work', type: 'expense', amount: 180, category: 'Transpo' }

  it('stores what it was given', async () => {
    await saveTemplate(tpl as unknown as Template)
    expect(store.templates).toHaveLength(1)
    expect(store.templates[0].name).toBe('Grab to work')
    expect(store.templates[0].amount).toBe(180)
  })

  /**
   * The regression. Without a timestamp the row loses every last-write-wins
   * it is ever part of, which is not "it might get overwritten" but "it will
   * be, on the next sync".
   */
  it('gives the row a timestamp, so a sync cannot treat it as ancient', async () => {
    await saveTemplate(tpl as unknown as Template)
    const saved = store.templates[0]
    expect(typeof saved.updatedAt).toBe('string')
    expect(Number.isNaN(Date.parse(saved.updatedAt as string))).toBe(false)
  })

  it('updates the one already there rather than adding a second', async () => {
    await saveTemplate(tpl as unknown as Template)
    await saveTemplate({ ...tpl, amount: 200 } as unknown as Template)
    expect(store.templates).toHaveLength(1)
    expect(store.templates[0].amount).toBe(200)
  })

  /** Same name, different type, is a different template. */
  it('keeps an expense and an inflow of the same name apart', async () => {
    await saveTemplate(tpl as unknown as Template)
    await saveTemplate({ ...tpl, type: 'inflow' } as unknown as Template)
    expect(store.templates).toHaveLength(2)
  })

  it('refuses a template with no name rather than storing a blank one', async () => {
    expect(await saveTemplate({ type: 'expense', amount: 1 } as unknown as Template)).toBeNull()
    expect(store.templates).toHaveLength(0)
  })
})

/**
 * Recently deleted: a deletion kept whole for thirty days, and put back
 * whole - the rows, the balance, the tombstone, and what it did to debts.
 */
describe('Recently deleted', () => {
  const purchase = (over = {}) => ({
    id: 90,
    txId: 'buy-1',
    type: 'expense',
    amount: 1000,
    category: 'Groceries',
    account: 'Maya Savings',
    date: '2026-09-02T08:00:00+08:00',
    ...over,
  })
  const tombstones = () => store.meta.find(m => m.key === 'deletedTxIds')?.value ?? []

  it('keeps a purchase and its refund as one deletion, and puts both back', async () => {
    store.transactions.push(purchase())
    await applyStartingSpend(1000)
    await postRefund({ originalTxId: 'buy-1', amount: 300 })

    const moved = await moveToTrash([store.transactions.find(t => t.txId === 'buy-1')] as unknown as Transaction[])
    expect(moved?.count).toBe(2)
    expect(store.transactions).toHaveLength(0)
    expect(store.trash).toHaveLength(1)
    expect(acct('Maya Savings').balance).toBe(10000)
    expect(tombstones()).toContain('buy-1')

    const n = await restoreFromTrash(moved?.id as number)
    expect(n).toBe(2)
    expect(store.transactions.map(t => t.txId).sort()).toEqual(expect.arrayContaining(['buy-1']))
    expect(store.transactions).toHaveLength(2)
    expect(acct('Maya Savings').balance).toBe(9300)
    expect(tombstones()).not.toContain('buy-1')
    expect(store.trash).toHaveLength(0)
  })

  it('keeps a split whole: one leg swiped away takes, and brings back, every leg', async () => {
    const { ids } = await postSplitExpense({
      account: 'Maya Savings',
      legs: [
        { category: 'Groceries', amount: 600 },
        { category: 'Household', amount: 400 },
      ],
    })
    const moved = await moveToTrash([store.transactions.find(t => t.id === ids[0])] as unknown as Transaction[])
    expect(moved?.count).toBe(2)
    expect(store.transactions).toHaveLength(0)

    await restoreFromTrash(moved?.id as number)
    expect(store.transactions.map(t => t.category).sort()).toEqual(['Groceries', 'Household'])
    expect(acct('Maya Savings').balance).toBe(9000)
  })

  it('brings back the share of a split it removed with the purchase', async () => {
    store.transactions.push(purchase())
    store.debts.push({
      id: 5,
      syncId: 'debt-5',
      name: 'Gelo',
      amount: 300,
      amountPaid: 0,
      type: 'owed_to_me',
      sourceTxId: 'buy-1',
    })

    const moved = await moveToTrash([store.transactions[0]] as unknown as Transaction[])
    expect(store.debts).toHaveLength(0)
    // The remote delete is waiting to go out...
    expect((store.meta.find(m => m.key === 'pendingDeletes')?.value as unknown[] | undefined)?.length).toBeGreaterThan(
      0,
    )

    await restoreFromTrash(moved?.id as number)
    expect(store.debts).toHaveLength(1)
    expect(store.debts[0]).toMatchObject({ syncId: 'debt-5', sourceTxId: 'buy-1', amount: 300 })
    const pending = (store.meta.find(m => m.key === 'pendingDeletes')?.value ?? []) as Array<{ table: string }>
    // ...and is taken back, or the next sync would delete the share again...
    expect(pending.filter(p => p.table === 'debts')).toHaveLength(0)
    // ...and the tombstones go too, the share's and the purchase's, or the next pull would apply them.
    expect(pending).toEqual(
      expect.arrayContaining([
        { table: 'deletions', match: { table_name: 'debts', row_key: 'debt-5' } },
        { table: 'deletions', match: { table_name: 'transactions', row_key: 'buy-1' } },
      ]),
    )
  })

  it('takes a deletion that went up down again, when it is put back or deleted for good', async () => {
    store.transactions.push(purchase())
    const moved = await moveToTrash([store.transactions[0]] as unknown as Transaction[])
    // As the push leaves it.
    Object.assign(store.trash[0], { syncId: 'trash-1', synced: 1 })
    await restoreFromTrash(moved?.id as number)
    const pending = (store.meta.find(m => m.key === 'pendingDeletes')?.value ?? []) as Array<{ table: string }>
    expect(pending).toEqual(expect.arrayContaining([{ table: 'trash', match: { sync_id: 'trash-1' } }]))
  })

  it('never asks the server to delete a deletion it never had', async () => {
    store.transactions.push(purchase())
    const moved = await moveToTrash([store.transactions[0]] as unknown as Transaction[])
    Object.assign(store.trash[0], { syncId: 'trash-2' }) // made, not pushed
    await deleteForever(moved?.id as number)
    const pending = (store.meta.find(m => m.key === 'pendingDeletes')?.value ?? []) as Array<{ table: string }>
    expect(pending.some(p => p.table === 'trash')).toBe(false)
    expect(store.trash).toHaveLength(0)
  })

  it('hooks a part-paid share back onto the purchase it was cut loose from', async () => {
    store.transactions.push(purchase())
    store.debts.push({
      id: 6,
      syncId: 'debt-6',
      name: 'Gelo',
      amount: 300,
      amountPaid: 100,
      type: 'owed_to_me',
      sourceTxId: 'buy-1',
    })

    const moved = await moveToTrash([store.transactions[0]] as unknown as Transaction[])
    expect(store.debts[0].sourceTxId).toBeNull()

    await restoreFromTrash(moved?.id as number)
    expect(store.debts[0].sourceTxId).toBe('buy-1')
    expect(store.debts[0].amountPaid).toBe(100)
  })

  it('puts back what a deleted settlement had paid off', async () => {
    store.debts.push({
      id: 70,
      syncId: 'debt-70',
      contact: 'Gelo',
      name: 'Gelo',
      type: 'owed_to_me',
      amount: 250,
      amountPaid: 0,
      createdAt: '2026-08-01',
    })
    await settleWithPerson({
      person: 'Gelo',
      rows: [store.debts[0]],
      amount: 100,
      account: 'Maya Savings',
      direction: 'owed_to_me',
    } as unknown as SettleIn)
    expect(store.debts[0].amountPaid).toBe(100)

    const moved = await moveToTrash([store.transactions[0]] as unknown as Transaction[])
    expect(store.debts[0].amountPaid).toBe(0)

    await restoreFromTrash(moved?.id as number)
    expect(store.debts[0].amountPaid).toBe(100)
    expect(acct('Maya Savings').balance).toBe(10100)
  })

  it('puts nothing back onto an account deleted since, and says which', async () => {
    store.transactions.push(purchase())
    const moved = await moveToTrash([store.transactions[0]] as unknown as Transaction[])
    store.accounts = store.accounts.filter(a => a.name !== 'Maya Savings')

    const put = restoreFromTrash(moved?.id as number)
    await expect(put).rejects.toBeInstanceOf(MissingAccountError)
    await expect(put).rejects.toMatchObject({ names: ['Maya Savings'] })
    // Nothing half-done: no row back, and it is still in Recently deleted.
    expect(store.transactions).toHaveLength(0)
    expect(store.trash).toHaveLength(1)
  })

  it('puts back once: a second tap finds nothing to do', async () => {
    store.transactions.push(purchase())
    const moved = await moveToTrash([store.transactions[0]] as unknown as Transaction[])
    expect(await restoreFromTrash(moved?.id as number)).toBe(1)
    expect(await restoreFromTrash(moved?.id as number)).toBe(0)
    expect(store.transactions).toHaveLength(1)
  })

  it('forgets what is older than thirty days, and keeps the rest', async () => {
    store.trash.push(
      { id: 1, deletedAt: '2026-08-01T00:00:00.000Z', txs: [] },
      { id: 2, deletedAt: '2026-09-20T00:00:00.000Z', txs: [] },
    )
    await purgeTrash(new Date('2026-09-27T12:00:00.000Z'))
    expect(store.trash.map(e => e.id)).toEqual([2])
  })

  it('reads a deletion by the row you acted on, and what went with it', () => {
    const entry = {
      id: 1,
      deletedAt: '2026-09-25T10:00:00.000Z',
      txs: [
        { txId: 'a', type: 'expense', amount: 600, splitId: 's1', description: 'Market' },
        { txId: 'b', type: 'expense', amount: 400, splitId: 's1', description: 'Market' },
      ],
      debts: [],
      unhooked: [],
      paid: [],
    } as unknown as TrashRow
    const d = describeEntry(entry, new Date('2026-09-27T12:00:00.000Z'))
    expect(d.lead.txId).toBe('a')
    expect(d.total).toBe(1000)
    expect(d.extra).toBe('With its 1 other part')
    expect(d.daysLeft).toBe(28)
  })
})

/* A bill due on the 31st sits on Feb 28 for a month. Posting it from there must
   send it back to Mar 31 (its dueDay), not on to Mar 28 for good - and putting
   a deleted post back has to step the same way, or an Undo would undo that. */
describe('a month-end bill keeps its day', () => {
  const rent = (over = {}) => ({
    id: 50,
    syncId: 'rent-1',
    name: 'Rent',
    amount: 100,
    account: 'Maya Savings',
    category: 'Bills',
    frequency: 'monthly',
    nextDate: '2026-02-28',
    dueDay: 31,
    active: true,
    ...over,
  })

  it('posts from its short-month date back to the 31st', async () => {
    store.recurring.push(rent())
    const { nextDate } = await postRecurringCharge(store.recurring[0] as unknown as Recurring, { allowOverdraw: true })
    expect(nextDate).toBe('2026-03-31')
    expect(store.recurring[0].nextDate).toBe('2026-03-31')
  })

  it('still steps from the date alone when the row has no due day yet', async () => {
    store.recurring.push(rent({ dueDay: undefined }))
    const { nextDate } = await postRecurringCharge(store.recurring[0] as unknown as Recurring, { allowOverdraw: true })
    expect(nextDate).toBe('2026-03-28')
  })

  it('steps the same way when a deleted post is put back', async () => {
    // The delete rolled the bill back to the date it was posted from.
    store.recurring.push(rent())
    const post = {
      id: 90,
      txId: 'rent-post',
      type: 'expense',
      amount: 100,
      account: 'Maya Savings',
      category: 'Bills',
      date: '2026-02-28T08:00:00+08:00',
      recurringId: 50,
      recurringPrevDate: '2026-02-28',
    }
    expect(await restoreDeletedTx(post as unknown as Transaction)).toBe(true)
    expect(store.recurring[0].nextDate).toBe('2026-03-31')
  })
})

describe("deleting a bill's charge", () => {
  const rent = (over = {}) => ({
    id: 50,
    syncId: 'rent-1',
    name: 'Rent',
    amount: 100,
    account: 'Maya Savings',
    category: 'Bills',
    frequency: 'monthly',
    nextDate: '2026-12-05',
    dueDay: 5,
    active: true,
    ...over,
  })
  const paid = (id: number, date: string, over = {}) => ({
    id,
    txId: `rent-${id}`,
    type: 'expense',
    amount: 100,
    account: 'Maya Savings',
    category: 'Bills',
    date: `${date}T08:00:00+08:00`,
    recurringId: 50,
    recurringSyncId: 'rent-1',
    recurringPrevDate: date,
    ...over,
  })
  const remove = (...ids: number[]) =>
    deleteTxGroup(store.transactions.filter(t => ids.includes(t.id as number)) as unknown as Transaction[])

  beforeEach(() => {
    store.recurring.push(rent())
    store.transactions.push(paid(91, '2026-09-05'), paid(92, '2026-10-05'), paid(93, '2026-11-05'))
  })

  it('makes the latest one due again', async () => {
    await remove(93)
    expect(store.recurring[0].nextDate).toBe('2026-11-05')
  })

  it('leaves the bill where it is when the charge is an old one: it is not overdue since September', async () => {
    await remove(91)
    expect(store.recurring[0].nextDate).toBe('2026-12-05')
  })

  it('leaves it when the same date was charged twice and one stays', async () => {
    store.transactions.push(paid(94, '2026-11-05'))
    await remove(94)
    expect(store.recurring[0].nextDate).toBe('2026-12-05')
  })

  it('goes back over two at once', async () => {
    await remove(92, 93)
    expect(store.recurring[0].nextDate).toBe('2026-10-05')
  })

  it("knows a charge that came from another device, which has only the bill's stable id", async () => {
    store.transactions.push(paid(95, '2026-12-05', { recurringId: undefined }))
    store.recurring[0].nextDate = '2027-01-05'
    await remove(95)
    expect(store.recurring[0].nextDate).toBe('2026-12-05')
  })
})

describe('a due date already paid', () => {
  const rent = (over = {}) => ({
    id: 50,
    syncId: 'rent-1',
    name: 'Rent',
    amount: 100,
    account: 'Maya Savings',
    category: 'Bills',
    frequency: 'monthly',
    nextDate: '2026-10-05',
    dueDay: 5,
    active: true,
    ...over,
  })

  it('is not paid again: the bill moves on, nothing is charged, and the caller is told', async () => {
    store.recurring.push(rent())
    // Paid on another device, its charge already here, while this device's bill still says it is due.
    store.transactions.push({
      id: 91,
      txId: 'paid-elsewhere',
      type: 'expense',
      amount: 100,
      account: 'Maya Savings',
      recurringSyncId: 'rent-1',
      recurringPrevDate: '2026-10-05',
    })
    const balance = acct('Maya Savings').balance
    const result = await postRecurringCharge(store.recurring[0] as unknown as Recurring, { allowOverdraw: true })
    expect(result).toMatchObject({ alreadyPaid: true, tx: null, nextDate: '2026-11-05' })
    expect(store.transactions).toHaveLength(1)
    expect(acct('Maya Savings').balance).toBe(balance)
    expect(store.recurring[0].nextDate).toBe('2026-11-05')
  })

  it('a second tap on the same due date posts nothing more', async () => {
    store.recurring.push(rent())
    const stale = { ...store.recurring[0] }
    await postRecurringCharge(stale as unknown as Recurring, { allowOverdraw: true })
    const again = await postRecurringCharge(stale as unknown as Recurring, { allowOverdraw: true })
    expect(again.alreadyPaid).toBe(true)
    expect(store.transactions.filter(t => t.recurringSyncId === 'rent-1')).toHaveLength(1)
  })
})

describe('recategorize', () => {
  it('files rows under another category, stamped to sync, and refile puts them back', async () => {
    store.transactions.push(
      { id: 1, txId: 'a', type: 'expense', amount: 50, category: 'Food', synced: 1 },
      { id: 2, txId: 'b', type: 'expense', amount: 50, category: 'Food', synced: 1 },
    )
    const before = await recategorize(store.transactions.slice() as unknown as Transaction[], 'Coffee')
    expect(store.transactions.map(t => t.category)).toEqual(['Coffee', 'Coffee'])
    expect(store.transactions.every(t => t.synced === 0 && typeof t.updatedAt === 'string')).toBe(true)

    await refile(before)
    expect(store.transactions.map(t => t.category)).toEqual(['Food', 'Food'])
  })

  it('leaves balances alone: only the filing changed', async () => {
    store.transactions.push({
      id: 1,
      txId: 'a',
      type: 'expense',
      amount: 50,
      category: 'Food',
      account: 'Maya Savings',
    })
    await recategorize(store.transactions.slice() as unknown as Transaction[], 'Coffee')
    expect(acct('Maya Savings').balance).toBe(10000)
  })
})

/*
 * A transfer's fee is an expense of its own, written beside the transfer at
 * the same moment on the account the money left (features/transactions/lib/transferFee.ts). Found
 * in QA: deleting or re-routing the transfer left the fee behind.
 */
describe("a transfer's fee", () => {
  const at = '2026-09-20T10:00:00.000Z'
  const transfer = (over = {}) => ({
    id: 50,
    txId: 'tr-1',
    type: 'transfer',
    amount: 2000,
    fromAccount: 'Maya Savings',
    toAccount: 'ZZ Test Card',
    date: at,
    ...over,
  })
  const feeRow = (over = {}) => ({
    id: 51,
    txId: 'fee-1',
    type: 'expense',
    amount: 15,
    category: 'Transfer Fee',
    description: 'Transfer fee · Maya Savings → ZZ Test Card',
    account: 'Maya Savings',
    date: at,
    ...over,
  })

  it('is found by the moment and the account, however the server wrote the date', () => {
    expect(isFeeOf(feeRow({ date: '2026-09-20T10:00:00+00:00' }), transfer())).toBe(true)
    expect(isFeeOf(feeRow({ date: '2026-09-20T10:00:01.000Z' }), transfer())).toBe(false)
    expect(isFeeOf(feeRow({ account: 'Other Card' }), transfer())).toBe(false)
    expect(isFeeOf(feeRow({ category: 'Food' }), transfer())).toBe(false)
  })

  it('goes with its transfer when the transfer is deleted, and comes back with it', async () => {
    store.transactions.push(transfer(), feeRow())
    const moved = await moveToTrash([store.transactions[0]] as unknown as Transaction[])
    expect(moved?.count).toBe(2)
    expect(store.transactions).toHaveLength(0)
    expect(describeEntry(store.trash[0] as unknown as TrashRow).extra).toBe('With its fee')

    await restoreFromTrash(moved?.id as number)
    expect(store.transactions.map(t => t.txId).sort()).toEqual(['fee-1', 'tr-1'])
  })

  it('can go on its own, and the transfer stays', async () => {
    store.transactions.push(transfer(), feeRow())
    await deleteTxGroup([store.transactions[1] as unknown as Transaction])
    expect(store.transactions.map(t => t.txId)).toEqual(['tr-1'])
  })

  it('moves with a re-routed transfer, renamed for the new route', async () => {
    store.transactions.push(transfer(), feeRow())
    const before = (acct('Maya Savings')?.balance as number | undefined) ?? 0
    const fee = { ...store.transactions[1] }
    await syncTransferFee(fee as unknown as Transaction, transfer({ fromAccount: 'Other Card' }), 15)
    const f = store.transactions.find(t => t.txId === 'fee-1')
    expect(f).toMatchObject({
      account: 'Other Card',
      description: 'Transfer fee · Other Card → ZZ Test Card',
      amount: 15,
    })
    // Off the account it no longer leaves.
    expect(acct('Maya Savings')?.balance).toBe(before + 15)
  })

  it('keeps a description you wrote yourself', async () => {
    store.transactions.push(transfer(), feeRow({ description: 'ATM fee' }))
    await syncTransferFee(
      { ...store.transactions[1] } as unknown as Transaction,
      transfer({ toAccount: 'Other Card' }),
      20,
    )
    expect(store.transactions.find(t => t.txId === 'fee-1')).toMatchObject({ description: 'ATM fee', amount: 20 })
  })

  it('is removed when set to nothing, and added when there was none', async () => {
    store.transactions.push(transfer(), feeRow())
    await syncTransferFee({ ...store.transactions[1] } as unknown as Transaction, transfer(), 0)
    expect(store.transactions.some(t => t.txId === 'fee-1')).toBe(false)

    const added = await syncTransferFee(null, transfer(), 25)
    const row = store.transactions.find(t => t.category === 'Transfer Fee')
    expect(row).toMatchObject({ amount: 25, account: 'Maya Savings', date: at })
    expect(isFeeOf(row as Transaction | undefined, transfer())).toBe(true)
    expect(added?.txId).toBe(row?.txId)
    expect(store.categories.some((c: Row) => c.name === 'Transfer Fee')).toBe(true)
  })
})

/**
 * A recurring transfer: 10,000 from the payroll account to savings, every
 * payday. It is a transfer row, never spending, and it moves the item's date
 * on in the same write - or does nothing at all.
 */
describe('recurring transfers', () => {
  const save = (over: Row = {}) => ({
    id: 60,
    syncId: 'save-1',
    name: 'To BPI Savings',
    type: 'transfer',
    amount: 4000,
    account: 'Maya Savings',
    toAccount: 'BPI Savings',
    category: null,
    frequency: 'semimonthly',
    nextDate: '2026-12-15',
    dueDay: null,
    active: true,
    ...over,
  })

  beforeEach(() => {
    store.accounts.push({ id: 4, name: 'BPI Savings', type: 'savings', balance: 0 })
    store.balances.push({ account: 'BPI Savings', balance: 0 })
  })

  it('writes one categoryless transfer and moves both balances and the date', async () => {
    store.recurring.push(save())
    const { nextDate, tx } = await postRecurringTransfer(store.recurring[0] as unknown as Recurring)
    expect(nextDate).toBe('2026-12-31')
    expect(store.recurring[0].nextDate).toBe('2026-12-31')
    expect(store.transactions).toHaveLength(1)
    expect(tx).toMatchObject({
      type: 'transfer',
      amount: 4000,
      fromAccount: 'Maya Savings',
      toAccount: 'BPI Savings',
      recurringId: 60,
      recurringSyncId: 'save-1',
      recurringPrevDate: '2026-12-15',
    })
    expect(store.transactions[0].category).toBeUndefined()
    expect(acct('Maya Savings').balance).toBe(6000)
    expect(acct('BPI Savings').balance).toBe(4000)
  })

  it('goes through postRecurringCharge too, so every Post now moves it rather than spending it', async () => {
    store.recurring.push(save())
    await postRecurringCharge(store.recurring[0] as unknown as Recurring)
    expect(store.transactions[0].type).toBe('transfer')
    expect(acct('BPI Savings').balance).toBe(4000)
  })

  it('moves a different amount this time without changing the plan', async () => {
    store.recurring.push(save())
    await postRecurringTransfer(store.recurring[0] as unknown as Recurring, { amount: 2500 })
    expect(store.transactions[0].amount).toBe(2500)
    expect(store.recurring[0].amount).toBe(4000)
  })

  it('asks before taking an account below zero, and moves it when told to', async () => {
    store.recurring.push(save({ amount: 12000 }))
    const rec = store.recurring[0] as unknown as Recurring
    await expect(postRecurringTransfer(rec)).rejects.toMatchObject({ name: 'OverdrawError', balance: 10000 })
    expect(store.transactions).toHaveLength(0)
    expect(store.recurring[0].nextDate).toBe('2026-12-15')
    await postRecurringTransfer(rec, { allowOverdraw: true })
    expect(acct('Maya Savings').balance).toBe(-2000)
  })

  it('refuses one with nowhere to go, which a device can see before 039 runs', async () => {
    store.recurring.push(save({ toAccount: null }))
    await expect(postRecurringTransfer(store.recurring[0] as unknown as Recurring)).rejects.toBeInstanceOf(
      TransferSetupError,
    )
    expect(store.transactions).toHaveLength(0)
  })

  it('a second tap on the same date moves nothing more', async () => {
    store.recurring.push(save())
    const stale = { ...store.recurring[0] } as unknown as Recurring
    await postRecurringTransfer(stale)
    const again = await postRecurringTransfer(stale)
    expect(again.alreadyPaid).toBe(true)
    expect(store.transactions).toHaveLength(1)
    expect(acct('BPI Savings').balance).toBe(4000)
  })

  it('undoing it puts the money and the date back', async () => {
    store.recurring.push(save())
    const { tx } = await postRecurringTransfer(store.recurring[0] as unknown as Recurring)
    await deleteTxGroup([tx as Transaction])
    expect(acct('Maya Savings').balance).toBe(10000)
    expect(acct('BPI Savings').balance).toBe(0)
    expect(store.recurring[0].nextDate).toBe('2026-12-15')
  })

  it('skipping moves only the date', async () => {
    store.recurring.push(save())
    expect(await skipRecurring(store.recurring[0] as unknown as Recurring)).toBe('2026-12-31')
    expect(store.transactions).toHaveLength(0)
    expect(acct('Maya Savings').balance).toBe(10000)
  })
})
