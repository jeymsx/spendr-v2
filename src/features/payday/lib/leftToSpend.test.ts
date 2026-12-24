import { describe, expect, it } from 'vitest'

import { leftToSpend, lineFor } from './leftToSpend'

import type { LeftInput } from './leftToSpend'
import type { PaydayPlan } from './paydayPlan'
import type { Account, Debt, Recurring, Transaction } from '@/types'

/* Friday Dec 18, 2026, noon. Paid on the 15th and the 30th. */
const NOW = new Date(2026, 11, 18, 12)
const on = (m: number, d: number, h = 10, y = 2026) => new Date(y, m - 1, d, h).toISOString()
const face = (t: Transaction) => t.amount ?? 0

const wallet: Account = { id: 1, syncId: 'a1', name: 'Wallet', type: 'cash', balance: 30000, currency: 'PHP' }
const card: Account = {
  id: 2,
  syncId: 'c1',
  name: 'Card',
  type: 'credit',
  balance: 0,
  currency: 'PHP',
  cutoffDate: 12,
  dueDate: 5,
  minimumPayment: 500,
}
const piggy: Account = { id: 3, syncId: 'a3', name: 'Piggy', type: 'savings', balance: 80000, currency: 'PHP' }
const fund: Account = { id: 4, syncId: 'a4', name: 'Fund', type: 'investment', balance: 50000, currency: 'PHP' }

const salary: Recurring = {
  id: 9,
  syncId: 'r9',
  name: 'Salary',
  type: 'inflow',
  amount: 24000,
  frequency: 'semimonthly',
  semiDays: [15, 30],
  nextDate: '2026-12-30',
  account: 'Wallet',
  active: true,
}
const paid: Transaction = {
  id: 100,
  type: 'inflow',
  amount: 24000,
  date: on(12, 15, 9),
  account: 'Wallet',
  description: 'Salary',
  category: 'Income',
}
const buy = (amount: number, date: string, over: Partial<Transaction> = {}): Transaction => ({
  type: 'expense',
  amount,
  date,
  account: 'Wallet',
  category: 'Food',
  description: 'Lunch',
  ...over,
})
const bill = (name: string, amount: number, nextDate: string, over: Partial<Recurring> = {}): Recurring => ({
  id: name.length + 20,
  name,
  type: 'expense',
  amount,
  frequency: 'monthly',
  nextDate,
  account: 'Wallet',
  active: true,
  ...over,
})

const run = (over: Partial<LeftInput> = {}) =>
  leftToSpend({
    accounts: [wallet],
    transactions: [paid],
    recurring: [salary],
    debts: [],
    base: 'PHP',
    rates: null,
    now: NOW,
    priceOf: face,
    ...over,
  })

const plan = (over: Partial<PaydayPlan> = {}): PaydayPlan => ({
  from: '2026-12-15',
  until: '2026-12-30',
  keep: 0,
  savings: 0,
  cards: {},
  lines: [],
  currency: 'PHP',
  madeAt: on(12, 15, 11),
  ...over,
})

/** The lines of the sum, added up by hand: what the sheet shows. */
function addUp(r: ReturnType<typeof run>): number {
  const off =
    r.keep +
    r.bills.reduce((s, b) => s + b.amount, 0) +
    r.cards.reduce((s, c) => s + c.taken, 0) +
    r.savings +
    r.lines.reduce((s, l) => s + l.left, 0) +
    r.floor
  return Math.round((r.money - off) * 100) / 100
}

describe('left to spend, with no plan made', () => {
  it('is the money to spend from, less what is due before the next payday', () => {
    const r = run({ recurring: [salary, bill('Power', 2400, '2026-12-24'), bill('Rent', 12000, '2027-01-05')] })
    expect(r.period.kind).toBe('payday')
    expect(r.period.until).toEqual(new Date(2026, 11, 30))
    expect(r.period.days).toBe(12)
    expect(r.bills.map(b => b.name)).toEqual(['Power'])
    expect(r.left).toBe(27600)
    expect(r.perDay).toBe(2300)
    expect(addUp(r)).toBe(r.left)
  })

  it('leaves out savings, investments and loans', () => {
    const loan: Account = { id: 8, name: 'Car loan', type: 'loan', balance: -200000, currency: 'PHP' }
    expect(run({ accounts: [wallet, piggy, fund, loan] }).left).toBe(30000)
  })

  it("leaves a bill due on payday itself for that day's salary", () => {
    expect(run({ recurring: [salary, bill('Net', 1500, '2026-12-30')] }).left).toBe(30000)
    expect(run({ recurring: [salary, bill('Net', 1500, '2026-12-29')] }).left).toBe(28500)
  })

  it('still takes a bill that is overdue, once', () => {
    const r = run({ recurring: [salary, bill('Water', 600, '2026-12-10')] })
    expect(r.bills).toHaveLength(1)
    expect(r.bills[0].overdue).toBe(true)
    expect(r.left).toBe(29400)
  })

  it('takes a debt you owe that is due, and a loan payment', () => {
    const debts = [
      { id: 1, type: 'i_owe', name: 'Ana', amount: 1000, amountPaid: 200, dueDate: '2026-12-20' },
      { id: 2, type: 'owed_to_me', name: 'Ben', amount: 5000, amountPaid: 0, dueDate: '2026-12-20' },
    ] as unknown as Debt[]
    expect(run({ debts }).left).toBe(29200)
  })

  it('does not take a bill paid from savings', () => {
    const r = run({
      accounts: [wallet, piggy],
      recurring: [salary, bill('Tuition', 9000, '2026-12-20', { account: 'Piggy' })],
    })
    expect(r.left).toBe(30000)
  })

  it('never counts pay that is on its way', () => {
    const bonus = { ...salary, id: 10, name: 'Bonus', amount: 9000, frequency: 'yearly', nextDate: '2026-12-22' }
    const r = run({ recurring: [salary, bonus] })
    expect(r.left).toBe(30000)
  })
})

describe('buying and paying', () => {
  it('comes down the same for cash and for a card, on the day', () => {
    const cash = run({ accounts: [{ ...wallet, balance: 29820 }, card], transactions: [paid, buy(180, on(12, 18))] })
    const onCard = run({ accounts: [wallet, card], transactions: [paid, buy(180, on(12, 18), { account: 'Card' })] })
    expect(cash.left).toBe(29820)
    expect(onCard.left).toBe(29820)
  })

  it('does not move when a card is paid, a bill is paid, or savings are moved', () => {
    const charge = buy(5000, on(12, 5), { account: 'Card' })
    const before = run({ accounts: [wallet, card], transactions: [paid, charge] })
    const pay: Transaction = {
      type: 'transfer',
      amount: 5000,
      date: on(12, 18, 11),
      fromAccount: 'Wallet',
      toAccount: 'Card',
    }
    const after = run({ accounts: [{ ...wallet, balance: 25000 }, card], transactions: [paid, charge, pay] })
    expect(before.left).toBe(25000)
    expect(after.left).toBe(25000)
    expect(after.cards).toHaveLength(0)

    const power = bill('Power', 2400, '2026-12-24')
    const posted = buy(2400, on(12, 18), { description: 'Power', recurringId: power.id })
    const due = run({ recurring: [salary, power] })
    const settled = run({
      accounts: [{ ...wallet, balance: 27600 }],
      transactions: [paid, posted],
      recurring: [salary, { ...power, nextDate: '2027-01-24' }],
    })
    expect(settled.left).toBe(due.left)
    // Nor does it count as everyday spending.
    expect(settled.spent).toBe(0)
  })

  it('gives a refund back, in cash or on the card', () => {
    const bought = buy(1000, on(12, 16), { account: 'Card' })
    const back = buy(-400, on(12, 17), { account: 'Card' })
    expect(run({ accounts: [wallet, card], transactions: [paid, bought, back] }).left).toBe(29400)
    const cashBack = run({
      accounts: [{ ...wallet, balance: 29400 }],
      transactions: [paid, buy(1000, on(12, 16)), buy(-400, on(12, 17))],
    })
    expect(cashBack.left).toBe(29400)
    expect(cashBack.spent).toBe(600)
  })

  it('takes what every card is owed, billed or not', () => {
    const second = { ...card, id: 5, syncId: 'c2', name: 'Other card' }
    const r = run({
      accounts: [wallet, card, second],
      transactions: [
        paid,
        buy(5000, on(12, 5), { account: 'Card' }),
        buy(700, on(12, 16), { account: 'Card' }),
        buy(1300, on(12, 17), { account: 'Other card' }),
      ],
    })
    expect(r.cards.map(c => [c.account.name, c.taken])).toEqual([
      ['Card', 5700],
      ['Other card', 1300],
    ])
    expect(r.left).toBe(23000)
    expect(addUp(r)).toBe(r.left)
  })

  it('takes one month of an installment plan at a time', () => {
    const months = [0, 1, 2, 3].map(i => ({
      ...buy(2000, new Date(2026, 11 + i, 10, 10).toISOString(), { account: 'Card' }),
      installmentId: 'plan1',
      description: `Phone (${i + 1}/4)`,
    }))
    const r = run({ accounts: [wallet, card], transactions: [paid, ...months] })
    expect(r.cards[0].owed).toBe(2000)
    expect(r.left).toBe(28000)
  })

  it('does not hand out money paid ahead for the months still to come', () => {
    const months = [0, 1, 2].map(i => ({
      ...buy(2000, new Date(2026, 11 + i, 10, 10).toISOString(), { account: 'Card' }),
      installmentId: 'plan1',
    }))
    const all = { type: 'transfer', amount: 6000, date: on(12, 16), fromAccount: 'Wallet', toAccount: 'Card' }
    const r = run({ accounts: [{ ...wallet, balance: 24000 }, card], transactions: [paid, ...months, all] })
    expect(r.left).toBe(24000)
  })

  it('counts a credit the card owes you', () => {
    const over = { type: 'transfer', amount: 6000, date: on(12, 16), fromAccount: 'Wallet', toAccount: 'Card' }
    const r = run({
      accounts: [{ ...wallet, balance: 24000 }, card],
      transactions: [paid, buy(5000, on(12, 5), { account: 'Card' }), over],
    })
    expect(r.cards[0].taken).toBe(-1000)
    expect(r.left).toBe(25000)
  })
})

describe('which payday', () => {
  it('is the next one on Recurring, twice a month or monthly', () => {
    expect(run().period.until).toEqual(new Date(2026, 11, 30))
    const monthly = { ...salary, frequency: 'monthly', semiDays: null, nextDate: '2027-01-15' }
    const r = run({ recurring: [monthly] })
    expect(r.period.until).toEqual(new Date(2027, 0, 15))
    expect(r.period.days).toBe(28)
  })

  it('is found in the ledger when it was never put on Recurring', () => {
    const history = [7, 8, 9, 10, 11].flatMap(m => [
      { ...paid, id: undefined, date: on(m, 15) },
      { ...paid, id: undefined, date: on(m, 30) },
    ])
    const r = run({ transactions: [...history, paid], recurring: [], options: { income: 'both' } })
    expect(r.period.kind).toBe('payday')
    // Pay on the 30th of every month reads as pay at the month's end.
    expect(r.period.until).toEqual(new Date(2026, 11, 31))
    expect(r.period.landed?.date).toEqual(new Date(2026, 11, 15))
  })

  it('is two weeks when no payday is known', () => {
    const r = run({ transactions: [], recurring: [bill('Net', 1500, '2026-12-31'), bill('Rent', 9000, '2027-01-05')] })
    expect(r.period.kind).toBe('window')
    expect(r.period.days).toBe(14)
    expect(r.period.landed).toBeNull()
    expect(r.left).toBe(28500)
  })

  it('looks past a small allowance to the salary', () => {
    const allowance = {
      ...salary,
      id: 11,
      name: 'Allowance',
      amount: 500,
      frequency: 'weekly',
      semiDays: null,
      nextDate: '2026-12-21',
    }
    expect(run({ recurring: [allowance, salary] }).period.until).toEqual(new Date(2026, 11, 30))
  })

  it('is not put off by a yearly bonus larger than the salary', () => {
    const bonus = { ...salary, id: 12, name: '13th month', amount: 90000, frequency: 'yearly', nextDate: '2027-01-20' }
    expect(run({ recurring: [salary, bonus] }).period.until).toEqual(new Date(2026, 11, 30))
  })

  it('is a week for somebody paid every day', () => {
    const daily = { ...salary, name: 'Wage', amount: 600, frequency: 'daily', semiDays: null, nextDate: '2026-12-19' }
    const r = run({
      transactions: [{ ...paid, amount: 600, date: on(12, 18), description: 'Wage' }],
      recurring: [daily],
    })
    expect(r.period.kind).toBe('window')
    expect(r.period.days).toBe(7)
  })

  it('for irregular pay, counts from the last income of a size worth planning', () => {
    const jobs = [
      { ...paid, amount: 18000, date: on(9, 3), description: 'Site for Ana' },
      { ...paid, amount: 7000, date: on(10, 21), description: 'Logo' },
      { ...paid, amount: 15000, date: on(12, 9), description: 'Site for Ben' },
      { ...paid, amount: 300, date: on(12, 17), description: 'Sold a book' },
    ]
    const r = run({ transactions: jobs, recurring: [], options: { income: 'both' } })
    expect(r.period.kind).toBe('window')
    expect(r.period.landed).toEqual({ date: new Date(2026, 11, 9), amount: 15000 })
  })
})

describe('on payday', () => {
  const day = new Date(2026, 11, 30, 8)

  it('waits for pay that is due today and not in yet', () => {
    const r = run({ now: day, recurring: [salary, bill('Net', 1500, '2026-12-30')] })
    expect(r.period.kind).toBe('waiting')
    expect(r.period.days).toBe(1)
    // What is due today is still to be paid out of what there is.
    expect(r.left).toBe(28500)
  })

  it('moves on once it lands, marked on Recurring or only logged', () => {
    const today = { ...paid, id: 101, date: on(12, 30, 7) }
    const accounts = [{ ...wallet, balance: 54000 }]
    const marked = run({
      now: day,
      accounts,
      transactions: [paid, today],
      recurring: [{ ...salary, nextDate: '2027-01-15' }],
    })
    const logged = run({ now: day, accounts, transactions: [paid, today], recurring: [salary] })
    for (const r of [marked, logged]) {
      expect(r.period.kind).toBe('payday')
      expect(r.period.until).toEqual(new Date(2027, 0, 15))
      expect(r.period.days).toBe(16)
      expect(r.period.landed).toEqual({ date: new Date(2026, 11, 30), amount: 24000 })
    }
  })

  it('takes pay logged two days early as that payday', () => {
    const early = { ...paid, id: 101, date: on(12, 28, 7) }
    const r = run({ now: new Date(2026, 11, 28, 12), transactions: [paid, early] })
    expect(r.period.until).toEqual(new Date(2027, 0, 15))
  })

  it('stops waiting after five days and looks to the next', () => {
    expect(run({ now: new Date(2027, 0, 4, 12) }).period.kind).toBe('waiting')
    const r = run({ now: new Date(2027, 0, 5, 12) })
    expect(r.period.kind).toBe('payday')
    expect(r.period.until).toEqual(new Date(2027, 0, 15))
  })
})

describe('money in other currencies', () => {
  const rates = { base: 'USD', rates: { USD: 1, PHP: 50, JPY: 150 } } as unknown as LeftInput['rates']
  const dollars: Account = { id: 6, name: 'Dollars', type: 'cash', balance: 100, currency: 'USD' }

  it('converts an account and a card at the rate', () => {
    const usdCard = { ...card, id: 7, syncId: 'c7', name: 'USD card', currency: 'USD' }
    const r = run({
      accounts: [wallet, dollars, usdCard],
      transactions: [paid, buy(20, on(12, 16), { account: 'USD card', currency: 'USD' })],
      rates,
    })
    expect(r.money).toBe(35000)
    expect(r.cards[0].taken).toBe(1000)
    expect(r.left).toBe(34000)
    expect(r.missing).toEqual([])
  })

  it('says which one it could not count', () => {
    const r = run({ accounts: [wallet, dollars], rates: null })
    expect(r.left).toBe(30000)
    expect(r.missing).toEqual(['USD'])
  })
})

describe('savings', () => {
  const move: Recurring = {
    id: 31,
    syncId: 'r31',
    name: 'To Piggy',
    type: 'transfer',
    amount: 3000,
    frequency: 'monthly',
    nextDate: '2026-12-20',
    account: 'Wallet',
    toAccount: 'Piggy',
    active: true,
  }

  it('holds back a transfer to savings that is on Recurring', () => {
    const r = run({ accounts: [wallet, piggy], recurring: [salary, move] })
    expect(r.savings).toBe(3000)
    expect(r.left).toBe(27000)
  })

  it('stays the same once it is moved', () => {
    const moved = { type: 'transfer', amount: 3000, date: on(12, 18), fromAccount: 'Wallet', toAccount: 'Piggy' }
    const r = run({
      accounts: [
        { ...wallet, balance: 27000 },
        { ...piggy, balance: 83000 },
      ],
      transactions: [paid, moved],
      recurring: [salary, { ...move, nextDate: '2027-01-20' }],
    })
    expect(r.savings).toBe(0)
    expect(r.saved).toBe(3000)
    expect(r.left).toBe(27000)
  })

  it('ignores a transfer between two accounts you spend from', () => {
    const purse = { ...wallet, id: 12, name: 'Purse', balance: 1000 }
    const r = run({ accounts: [wallet, purse], recurring: [salary, { ...move, toAccount: 'Purse' }] })
    expect(r.left).toBe(31000)
  })

  it('takes money back out of savings as money to spend', () => {
    const out = { type: 'transfer', amount: 2000, date: on(12, 18), fromAccount: 'Piggy', toAccount: 'Wallet' }
    const r = run({
      accounts: [
        { ...wallet, balance: 32000 },
        { ...piggy, balance: 78000 },
      ],
      transactions: [paid, out],
    })
    expect(r.left).toBe(32000)
  })
})

describe('with a plan', () => {
  const charge = buy(7600, on(12, 5), { account: 'Card' })
  const accounts = [wallet, card, piggy]

  it('takes savings and the lines added, and adds up', () => {
    const r = run({
      accounts,
      transactions: [paid, charge],
      recurring: [salary, bill('Power', 2400, '2026-12-24')],
      plan: plan({ savings: 5000, lines: [{ id: 'l1', name: 'Gifts', amount: 1500 }], keep: 4000 }),
    })
    expect(r.period.planned).toBe(true)
    expect(r.left).toBe(30000 - 4000 - 2400 - 7600 - 5000 - 1500)
    expect(addUp(r)).toBe(r.left)
  })

  it('leaves half of a card for the next payday, and pays it then', () => {
    const half = plan({ cards: { c1: { choice: 'half', putOff: 3800, through: '2026-12-11' } } })
    const first = run({ accounts, transactions: [paid, charge], plan: half })
    expect(first.cards[0]).toMatchObject({ taken: 3800, putOff: 3800 })
    expect(first.left).toBe(26200)

    // Paying the half that was planned changes nothing.
    const pay = { type: 'transfer', amount: 3800, date: on(12, 18), fromAccount: 'Wallet', toAccount: 'Card' }
    const settled = run({
      accounts: [{ ...wallet, balance: 26200 }, card, piggy],
      transactions: [paid, charge, pay],
      plan: half,
    })
    expect(settled.left).toBe(26200)

    // The next salary: the rest of the same bill comes off it.
    const next = run({
      now: new Date(2026, 11, 30, 12),
      accounts: [{ ...wallet, balance: 50200 }, card, piggy],
      transactions: [paid, charge, pay, { ...paid, id: 102, date: on(12, 30, 7) }],
      recurring: [{ ...salary, nextDate: '2027-01-15' }],
      plan: half,
    })
    expect(next.period.planned).toBe(false)
    expect(next.cards[0]).toMatchObject({ taken: 3800, putOff: 0 })
    expect(next.left).toBe(46400)
  })

  it('takes it all when more of the bill is paid than planned', () => {
    const all = { type: 'transfer', amount: 7600, date: on(12, 18), fromAccount: 'Wallet', toAccount: 'Card' }
    const r = run({
      accounts: [{ ...wallet, balance: 22400 }, card],
      transactions: [paid, charge, all, buy(900, on(12, 18), { account: 'Card' })],
      plan: plan({ cards: { c1: { choice: 'half', putOff: 3800, through: '2026-12-11' } } }),
    })
    // The bill is gone, and what was bought since still counts.
    expect(r.cards[0]).toMatchObject({ putOff: 0, taken: 900 })
    expect(r.left).toBe(21500)
  })

  it('takes what is bought for a line off that line first', () => {
    const lines = [{ id: 'l1', name: 'Gifts', amount: 1500 }]
    const some = run({
      accounts: [{ ...wallet, balance: 29000 }],
      transactions: [paid, buy(1000, on(12, 17), { category: 'Gifts', description: 'Book' })],
      plan: plan({ lines }),
    })
    expect(some.lines[0].left).toBe(500)
    expect(some.left).toBe(28500)
    expect(some.spent).toBe(0)
    const over = run({
      accounts: [{ ...wallet, balance: 28000 }],
      transactions: [paid, buy(2000, on(12, 17), { category: 'Others', description: 'gifts for the office' })],
      plan: plan({ lines }),
    })
    expect(over.lines[0].left).toBe(0)
    expect(over.left).toBe(28000)
  })

  it('goes on with savings, lines and what is kept when a new salary lands', () => {
    const r = run({
      now: new Date(2026, 11, 30, 12),
      accounts: [{ ...wallet, balance: 50000 }],
      transactions: [paid, { ...paid, id: 102, date: on(12, 30, 7) }],
      recurring: [{ ...salary, nextDate: '2027-01-15' }],
      plan: plan({ savings: 5000, keep: 4000, lines: [{ id: 'l1', name: 'Gifts', amount: 1500 }] }),
    })
    expect(r.period.planned).toBe(false)
    expect(r.answers).toMatchObject({ savings: 5000, keep: 4000 })
    expect(r.left).toBe(50000 - 5000 - 4000 - 1500)
  })

  it('is still the plan while the next salary is late', () => {
    const r = run({
      now: new Date(2027, 0, 1, 12),
      accounts,
      transactions: [paid, charge],
      plan: plan({ cards: { c1: { choice: 'half', putOff: 3800, through: '2026-12-11' } } }),
    })
    expect(r.period).toMatchObject({ kind: 'waiting', planned: true })
    expect(r.cards[0].putOff).toBe(3800)
  })

  it('goes by the day picked, for pay with no rhythm', () => {
    const r = run({ recurring: [], transactions: [paid], plan: plan({ until: '2027-01-08' }) })
    expect(r.period.until).toEqual(new Date(2027, 0, 8))
    expect(r.period.days).toBe(21)
    // Money that lands in the middle of it is more money, not a new payday.
    const more = run({
      now: new Date(2026, 11, 22, 12),
      recurring: [],
      transactions: [paid, { ...paid, id: 102, amount: 20000, date: on(12, 21), description: 'Another job' }],
      plan: plan({ until: '2027-01-08' }),
    })
    expect(more.period.planned).toBe(true)
  })

  it('ends when its payday comes a few days early', () => {
    const r = run({
      now: new Date(2026, 11, 28, 12),
      transactions: [paid, { ...paid, id: 102, date: on(12, 28, 7) }],
      plan: plan(),
    })
    expect(r.period.planned).toBe(false)
    expect(r.period.until).toEqual(new Date(2027, 0, 15))
  })

  it('is set aside when it was made in another currency', () => {
    expect(run({ plan: plan({ currency: 'USD', savings: 100 }) }).left).toBe(30000)
  })

  it('tries answers that are not saved yet', () => {
    const r = run({ trying: { keep: 0, savings: 2000, cards: {}, lines: [] }, until: '2027-01-02' })
    expect(r.left).toBe(28000)
    expect(r.period.days).toBe(15)
  })
})

describe('when there is less than what is due', () => {
  it('says by how much, with nothing a day', () => {
    const r = run({
      accounts: [{ ...wallet, balance: 2000 }],
      recurring: [salary, bill('Rent', 3200, '2026-12-28')],
    })
    expect(r.left).toBe(-1200)
    expect(r.perDay).toBe(0)
    expect(r.pct).toBe(100)
  })
})

describe('a ledger with little in it', () => {
  it('has an answer with nothing at all', () => {
    const r = run({ accounts: [], transactions: [], recurring: [] })
    expect(r).toMatchObject({ left: 0, perDay: 0, hasSpending: false, spent: 0, uncounted: [] })
    expect(r.period.kind).toBe('window')
  })

  it('has one with a single account and no history', () => {
    const r = run({ transactions: [], recurring: [] })
    expect(r.left).toBe(30000)
    expect(r.perDay).toBe(2142.85)
    expect(r.pct).toBe(0)
  })
})

describe('the bar', () => {
  it('is how much of what there was to spend is gone since pay came in', () => {
    const r = run({
      accounts: [{ ...wallet, balance: 22500 }],
      transactions: [paid, buy(900, on(12, 10)), buy(7500, on(12, 16))],
    })
    expect(r.spent).toBe(7500)
    expect(r.pct).toBe(25)
  })
})

describe('the floor', () => {
  it('is held back, less what savings already cover', () => {
    expect(run({ floor: 5000 }).left).toBe(25000)
    expect(run({ floor: 5000, accounts: [wallet, piggy] }).left).toBe(30000)
    expect(run({ floor: 5000, accounts: [wallet, piggy], options: { countSavings: false } }).left).toBe(25000)
  })
})

describe('an account that counts as savings and is lived on', () => {
  const payroll: Account = { id: 20, name: 'Payroll', type: 'bank', balance: 40000, currency: 'PHP' }

  it('is offered when pay lands in it', () => {
    const r = run({
      accounts: [wallet, payroll],
      transactions: [{ ...paid, account: 'Payroll' }],
      recurring: [{ ...salary, account: 'Payroll' }],
    })
    expect(r.left).toBe(30000)
    expect(r.uncounted.map(u => [u.account.name, u.pay])).toEqual([['Payroll', true]])
  })

  it('puts the one pay lands in first', () => {
    const buys = [14, 15, 16].map(d => buy(100, on(12, d), { account: piggy.name }))
    const r = run({ accounts: [piggy, wallet, payroll], transactions: [{ ...paid, account: 'Payroll' }, ...buys] })
    expect(r.uncounted.map(u => u.account.name)).toEqual(['Payroll', piggy.name])
  })

  it('is offered when it is spent from often, and left alone otherwise', () => {
    const buys = [14, 15, 16].map(d => buy(100, on(12, d), { account: 'Payroll' }))
    const often = run({ accounts: [wallet, payroll], transactions: [paid, ...buys] })
    expect(often.uncounted.map(u => u.pay)).toEqual([false])
    expect(run({ accounts: [wallet, payroll, piggy], transactions: [paid, buys[0]] }).uncounted).toEqual([])
  })
})

describe('the money there before the pay', () => {
  it('is worked back from what has moved since', () => {
    const r = run({
      accounts: [{ ...wallet, balance: 30000 }, card],
      transactions: [
        paid,
        buy(500, on(12, 16)),
        buy(900, on(12, 16), { account: 'Card' }),
        { type: 'transfer', amount: 1000, date: on(12, 17), fromAccount: 'Wallet', toAccount: 'Card' },
      ],
    })
    // 30,000 now, and 24,000 in less 1,500 out since.
    expect(r.before).toBe(7500)
  })
})

describe('the line an expense belongs to', () => {
  it('goes by the category, or the words in it', () => {
    const lines = [{ id: '1', name: 'Gas', amount: 1000 }]
    expect(lineFor(buy(1, on(12, 1), { category: 'gas' }), lines)?.id).toBe('1')
    expect(lineFor(buy(1, on(12, 1), { description: 'Gas, Petron' }), lines)?.id).toBe('1')
    expect(lineFor(buy(1, on(12, 1)), lines)).toBeNull()
  })
})
