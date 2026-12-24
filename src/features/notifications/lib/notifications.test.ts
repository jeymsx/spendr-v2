import { describe, it, expect } from 'vitest'

import {
  budgetCrossings,
  collectNotifications,
  dayHeading,
  groupByDay,
  timeOf,
  freshBudgetToast,
  freshPayday,
} from './notifications'

import type { FeedItem, NotificationInput } from './notifications'
import type { ChallengeRow, Recurring, Transaction, WishRow } from '@/types'

/** A forecast, as far as the bell reads one. */
type Forecast = NonNullable<NotificationInput['forecast']>

describe('the bell, for a wish whose wait is over', () => {
  const wish: WishRow = {
    syncId: 'w-1',
    name: 'Earbuds',
    price: 8990,
    currency: 'PHP',
    status: 'waiting',
    coolUntil: '2026-10-20',
    createdAt: new Date(2026, 9, 13, 10).toISOString(),
  }

  it('asks "Still want it?" from 9 on its day', () => {
    expect(
      collectNotifications({ wishes: [wish], now: new Date(2026, 9, 20, 8) }).some(n => n.kind === 'wish-ready'),
    ).toBe(false)
    const n = collectNotifications({ wishes: [wish], now: new Date(2026, 9, 20, 10) }).find(
      x => x.kind === 'wish-ready',
    )
    expect(n).toMatchObject({ id: 'wish:w-1:2026-10-20', title: 'Still want Earbuds?', url: '/wishlist' })
  })

  it('says nothing of one already decided', () => {
    expect(
      collectNotifications({ wishes: [{ ...wish, status: 'bought' }], now: new Date(2026, 9, 21) }).some(
        n => n.kind === 'wish-ready',
      ),
    ).toBe(false)
  })
})

/**
 * The notifications list, worked out from the ledger. Local dates throughout,
 * "now" 25 September 2026 at 2pm.
 */

const NOW = new Date(2026, 8, 25, 14)
const at = (m: number, d: number, h = 12) => new Date(2026, m - 1, d, h).toISOString()
const plain = (t: Transaction) => t.amount ?? 0

/** The card events alone - an August charge also earns an August recap. */
const cardsIn = (feed: FeedItem[]) => feed.filter(f => f.id.startsWith('card:'))

const CARD = {
  name: 'BPI Credit',
  type: 'credit',
  syncId: 'card-1',
  cutoffDate: 5,
  dueDate: 25,
  creditLimit: 50000,
  currency: 'PHP',
}
const CHARGE = { type: 'expense', account: 'BPI Credit', amount: 3000, date: at(8, 20) }

describe('cards', () => {
  it('says a card is due - the latest word on it, not its whole history', () => {
    // On the due date: "due today", not "due in 3 days" as well.
    const feed = cardsIn(collectNotifications({ accounts: [CARD], transactions: [CHARGE], now: NOW }))
    expect(feed.map(f => [f.id, f.title, f.body])).toEqual([
      ['card:card-1:2026-09-25:due', 'BPI Credit due today', '₱3,000.00 to pay'],
    ])
    expect(feed[0]).toMatchObject({ kind: 'card-due', url: '/accounts?open=BPI%20Credit' })
  })

  it('says three days before, before the day comes', () => {
    const ids = cardsIn(
      collectNotifications({ accounts: [CARD], transactions: [CHARGE], now: new Date(2026, 8, 23, 10) }),
    ).map(f => f.id)
    expect(ids).toEqual(['card:card-1:2026-09-25:early'])
  })

  it('says it is overdue the day after, if it still is', () => {
    const feed = cardsIn(
      collectNotifications({ accounts: [CARD], transactions: [CHARGE], now: new Date(2026, 8, 27, 10) }),
    )
    expect(feed).toHaveLength(1)
    expect(feed[0]).toMatchObject({
      kind: 'card-overdue',
      title: 'BPI Credit is overdue',
      body: '₱3,000.00 left to pay',
    })
  })

  it('does not bring up a card that has been paid', () => {
    const paid = { type: 'transfer', fromAccount: 'BPI', toAccount: 'BPI Credit', amount: 3000, date: at(9, 12) }
    expect(cardsIn(collectNotifications({ accounts: [CARD], transactions: [CHARGE, paid], now: NOW }))).toEqual([])
  })

  /* The push list is built from every row, scheduled ones included, so a
     payment set for later silences the lock screen. The list must agree. */
  it('counts a payment already scheduled, as the push reminders do', () => {
    const scheduled = {
      type: 'transfer',
      fromAccount: 'BPI',
      toAccount: 'BPI Credit',
      amount: 3000,
      date: at(9, 25, 20),
    }
    expect(cardsIn(collectNotifications({ accounts: [CARD], transactions: [CHARGE, scheduled], now: NOW }))).toEqual([])
  })

  it('keeps an event to after its time has come', () => {
    const ids = cardsIn(
      collectNotifications({ accounts: [CARD], transactions: [CHARGE], now: new Date(2026, 8, 25, 8) }),
    ).map(f => f.id)
    expect(ids).toEqual(['card:card-1:2026-09-25:early'])
  })
})

describe('bills', () => {
  const BILL = { name: 'Netflix', syncId: 'bill-1', amount: 549, account: 'BPI', frequency: 'monthly', active: true }

  it('says a bill is due on the day', () => {
    const feed = collectNotifications({ recurring: [{ ...BILL, nextDate: '2026-09-25' }], now: NOW })
    expect(feed).toHaveLength(1)
    expect(feed[0]).toMatchObject({
      kind: 'bill-due',
      title: 'Netflix due today',
      body: '₱549.00 from BPI',
      url: '/recurring',
    })
  })

  it('says it is overdue while it is still not posted - and only that', () => {
    const feed = collectNotifications({ recurring: [{ ...BILL, nextDate: '2026-09-20' }], now: NOW })
    expect(feed.map(f => f.kind)).toEqual(['bill-overdue'])
    expect(feed[0].body).toBe("Due Sep 20. Post it once it's paid.")
  })

  it('ignores a paused bill', () => {
    expect(collectNotifications({ recurring: [{ ...BILL, nextDate: '2026-09-25', active: false }], now: NOW })).toEqual(
      [],
    )
  })
})

describe('budget alerts', () => {
  const FOOD = { name: 'Food', type: 'expense', syncId: 'cat-food', budget: 5000 }
  const food = (d: number, amount: number, m: number = 9) => ({
    type: 'expense',
    category: 'Food',
    amount,
    date: at(m, d),
  })
  const crossings = (txs: Transaction[], more = {}) =>
    budgetCrossings({ categories: [FOOD], transactions: txs, months: ['2026-09'], priceOf: plain, ...more })

  it('marks the moment a category reached 80%', () => {
    const events = crossings([food(2, 2000), food(10, 2100), food(14, 600)])
    expect(events.map(e => [e.kind, e.at, e.title, e.body])).toEqual([
      ['budget-warn', at(9, 10), 'Food budget 80% used', '₱900.00 left of ₱5,000.00'],
    ])
  })

  it('once it is over, says that and not the 80% before it', () => {
    const events = crossings([food(2, 2000), food(10, 2100), food(14, 600), food(20, 900)])
    expect(events.map(e => [e.kind, e.at, e.title, e.body])).toEqual([
      ['budget-over', at(9, 20), 'Over your Food budget', '₱600.00 over ₱5,000.00'],
    ])
  })

  it('has one purchase that goes straight past the limit say so once', () => {
    const events = crossings([food(3, 6000)])
    expect(events.map(e => e.kind)).toEqual(['budget-over'])
  })

  it('counts exactly 80% as reaching it, and exactly 100% as not over', () => {
    expect(crossings([food(3, 4000), food(4, 1000)]).map(e => e.kind)).toEqual(['budget-warn'])
  })

  /* One line for every surface (features/budget/lib/budgetLevels.ts): 75% was amber on the
     phone's meter and 85% on Home and the desktop, and neither warned here. */
  it('does not warn below 80%, where the meter is not amber either', () => {
    expect(crossings([food(3, 3900)])).toEqual([])
    expect(crossings([food(3, 3999)])).toEqual([])
    expect(crossings([food(3, 4001)]).map(e => e.kind)).toEqual(['budget-warn'])
  })

  /** An inflow category that was once given a "Monthly budget" is not a limit to cross. */
  it('ignores an inflow category that holds a budget', () => {
    const salary = { name: 'Salary', type: 'inflow', syncId: 'cat-salary', budget: 50000 }
    const txs = [{ type: 'inflow', category: 'Salary', amount: 60000, date: at(9, 3) }, food(2, 100)]
    expect(budgetCrossings({ categories: [salary], transactions: txs, months: ['2026-09'], priceOf: plain })).toEqual(
      [],
    )
  })

  /** The bug: paying the rent rang the bell with "Rent budget 100% used", every month. */
  it('is quiet about a bill that uses the limit it was given, and not about one that passes it', () => {
    const recurring: Recurring[] = [
      {
        name: 'Meal plan',
        type: 'expense',
        amount: 5000,
        category: 'Food',
        frequency: 'monthly',
        nextDate: '2026-09-28',
        active: true,
      },
    ]
    expect(crossings([food(3, 5000)]).map(e => e.kind)).toEqual(['budget-warn'])
    expect(crossings([food(3, 5000)], { recurring })).toEqual([])
    expect(crossings([food(3, 5200)], { recurring }).map(e => e.kind)).toEqual(['budget-over'])
  })

  it('lets a refund walk the total back before the line', () => {
    expect(crossings([food(2, 3500), food(3, -1000), food(5, 1400)])).toEqual([])
  })

  it('uses the months it is asked about, and skips categories with no limit', () => {
    const txs = [food(2, 4500), { type: 'expense', category: 'Fun', amount: 99999, date: at(9, 2) }]
    const cats = [FOOD, { name: 'Fun', type: 'expense', budget: 0 }]
    expect(budgetCrossings({ categories: cats, transactions: txs, months: ['2026-08'], priceOf: plain })).toEqual([])
    expect(
      budgetCrossings({ categories: cats, transactions: txs, months: ['2026-08', '2026-09'], priceOf: plain }),
    ).toHaveLength(1)
  })

  /* Rollover can carry an overspend big enough to leave nothing: the Budget
     page shows the category over at the first peso, so the alert agrees. */
  it('is over at the first peso when rollover has left nothing', () => {
    const rolls = { ...FOOD, rollover: true, rolloverFrom: '2026-08' }
    const events = crossings([food(20, 11000, 8), food(3, 150)], { categories: [rolls] })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      kind: 'budget-over',
      at: at(9, 3),
      body: "Nothing left after last month's overspend",
    })
  })
})

/**
 * The phone shows one toast at a time, and NotificationSync called showToast
 * once per fresh alert in a loop, so a pass that found several showed only the
 * last. They are one message now.
 */
describe('the toast for fresh budget alerts', () => {
  const NOW_T = new Date(2026, 8, 20, 12, 0, 0)
  const WITHIN = 2 * 60 * 1000
  const alert = (kind: 'budget-warn' | 'budget-over', category: string, agoMs = 1000): FeedItem => ({
    id: `budget:${category}:2026-09:${kind === 'budget-over' ? 'over' : '80'}`,
    kind,
    category,
    at: new Date(NOW_T.getTime() - agoMs).toISOString(),
    url: '/budget',
    body: '',
    title: kind === 'budget-over' ? `Over your ${category} budget` : `${category} budget 80% used`,
  })
  const toast = (items: FeedItem[]) => freshBudgetToast(items, NOW_T, WITHIN)

  it('has nothing to say when nothing is fresh', () => {
    expect(toast([])).toBeNull()
    expect(toast([alert('budget-warn', 'Food', 10 * 60 * 1000)])).toBeNull()
  })

  it('leaves out entries that are not budget alerts', () => {
    expect(
      toast([
        { id: 'bill:x', kind: 'bill-due', at: NOW_T.toISOString(), title: 'Netflix due today', body: '', url: null },
      ]),
    ).toBeNull()
  })

  it("keeps the alert's own title for a single one", () => {
    expect(toast([alert('budget-warn', 'Food')])).toBe('Food budget 80% used')
    expect(toast([alert('budget-over', 'Food')])).toBe('Over your Food budget')
  })

  it('names two categories in one sentence', () => {
    expect(toast([alert('budget-warn', 'Food'), alert('budget-warn', 'Transport')])).toBe(
      'Food and Transport are near their limits',
    )
    expect(toast([alert('budget-over', 'Food'), alert('budget-over', 'Transport')])).toBe(
      'Food and Transport are over budget',
    )
    expect(toast([alert('budget-warn', 'Food'), alert('budget-over', 'Transport')])).toBe(
      'Food and Transport need a look',
    )
  })

  it('counts three or more', () => {
    expect(toast([alert('budget-warn', 'Food'), alert('budget-warn', 'Transport'), alert('budget-over', 'Fun')])).toBe(
      '3 budgets need a look',
    )
  })

  /** Only what is news counts: the old one is in the bell. */
  it('ignores an alert that is not fresh when counting', () => {
    expect(toast([alert('budget-warn', 'Food'), alert('budget-warn', 'Transport', 10 * 60 * 1000)])).toBe(
      'Food budget 80% used',
    )
  })

  it('says a category once when it crossed both lines in the same pass', () => {
    expect(toast([alert('budget-warn', 'Food'), alert('budget-over', 'Food')])).toBe('Over your Food budget')
    expect(toast([alert('budget-warn', 'Food'), alert('budget-over', 'Food'), alert('budget-warn', 'Transport')])).toBe(
      'Food and Transport need a look',
    )
  })

  it('uses no em dash, as nothing the user reads does', () => {
    const msgs = [
      toast([alert('budget-warn', 'Food'), alert('budget-warn', 'Transport')]),
      toast([alert('budget-warn', 'A'), alert('budget-warn', 'B'), alert('budget-warn', 'C')]),
    ]
    for (const m of msgs) expect(m).not.toContain(String.fromCharCode(0x2014))
  })

  it('is what a real pass hands it: crossings carry their category', () => {
    const cats = [
      { name: 'Food', type: 'expense', syncId: 'cat-food', budget: 1000 },
      { name: 'Fun', type: 'expense', syncId: 'cat-fun', budget: 1000 },
    ]
    const txs = [
      { type: 'expense', category: 'Food', amount: 900, date: at(9, 20) },
      { type: 'expense', category: 'Fun', amount: 1500, date: at(9, 20) },
    ]
    const events = budgetCrossings({ categories: cats, transactions: txs, months: ['2026-09'], priceOf: plain })
    expect(events.map(e => e.category).sort()).toEqual(['Food', 'Fun'])
    expect(freshBudgetToast(events, new Date(at(9, 20)), WITHIN * 100)).toBe('Food and Fun need a look')
  })
})

describe('badges, the recap and this release', () => {
  it('announces a badge when it was earned', () => {
    const feed = collectNotifications({
      badges: [
        { key: 'debt-cleared', earnedAt: at(9, 22) },
        { key: 'nope', earnedAt: at(9, 22) },
      ],
      now: NOW,
    })
    expect(feed).toHaveLength(1)
    expect(feed[0]).toMatchObject({
      id: 'badge:debt-cleared',
      kind: 'badge',
      title: 'New badge: Debt cleared',
      url: '/achievements?tab=badges',
    })
    expect(feed[0].quiet).toBeUndefined()
  })

  /* Seven Days is a level on the logging track now, under its old key - so
     it keeps its old id, and a feed that already recorded it does not show
     it again as news. */
  it('announces a milestone as one, under the id it always had', () => {
    const feed = collectNotifications({ badges: [{ key: 'seven-days', earnedAt: at(9, 22) }], now: NOW })
    expect(feed[0]).toMatchObject({
      id: 'badge:seven-days',
      kind: 'milestone',
      title: 'Milestone: 7-day streak',
      url: '/achievements?tab=milestones',
    })
  })

  it('announces a challenge won, and not one missed', () => {
    const challenges = [
      { key: 'no-spend-weekend', status: 'won', finishedAt: at(9, 21), syncId: 'a' },
      { key: 'log-seven', status: 'lost', finishedAt: at(9, 21), syncId: 'b' },
    ] as ChallengeRow[]
    const feed = collectNotifications({ challenges, now: NOW })
    expect(feed).toHaveLength(1)
    expect(feed[0]).toMatchObject({ id: 'challenge:a', kind: 'challenge', title: 'Challenge won: No-spend weekend' })
  })

  it('keeps a badge that was already true quiet', () => {
    const feed = collectNotifications({ badges: [{ key: 'seven-days', earnedAt: at(9, 22), silent: true }], now: NOW })
    expect(feed[0]).toMatchObject({ id: 'badge:seven-days', quiet: true })
  })

  /* The first run of achievements against months of history writes every
     level at once. One quiet entry per track, not a screenful. */
  it('lists only the highest of the levels a track reached quietly', () => {
    const quiet = (key: string) => ({ key, earnedAt: at(9, 22), silent: true })
    const badges = [
      quiet('logging-3'),
      quiet('seven-days'),
      quiet('logging-14'),
      quiet('first-peso'),
      quiet('entries-50'),
      quiet('limits-set'),
      { key: 'century', earnedAt: at(9, 24) },
    ]
    const ids = collectNotifications({ badges, now: NOW })
      .map(f => f.id)
      .sort()
    expect(ids).toEqual(['badge:century', 'badge:entries-50', 'badge:limits-set', 'badge:logging-14'])
  })

  it("offers last month's recap from 9 on the 1st", () => {
    const txs = [{ type: 'expense', category: 'Food', amount: 100, date: at(9, 3) }]
    const oct1 = new Date(2026, 9, 1, 9, 30)
    const recap = collectNotifications({ transactions: txs, now: oct1 }).find(f => f.kind === 'recap')
    expect(recap).toMatchObject({
      id: 'recap:2026-09',
      title: 'Your September Wrapped is ready',
      url: '/recap/2026-09',
    })
    const early = new Date(2026, 9, 1, 8)
    expect(collectNotifications({ transactions: txs, now: early }).find(f => f.kind === 'recap')).toBeUndefined()
  })

  it('makes December’s message the year’s on New Year’s Day, as the push does', () => {
    const txs = [{ type: 'expense', category: 'Food', amount: 100, date: new Date(2026, 11, 3).toISOString() }]
    const recap = collectNotifications({ transactions: txs, now: new Date(2027, 0, 1, 10) }).find(
      f => f.kind === 'recap',
    )
    expect(recap?.title).toBe('Your 2026 Wrapped is ready')
    expect(recap?.url).toBe('/wrapped/2026')
    // The id stays the month's: stored ids must not change.
    expect(recap?.id).toBe('recap:2026-12')
  })

  it('has no recap for a month with nothing in it', () => {
    expect(collectNotifications({ transactions: [], now: new Date(2026, 9, 1, 10) })).toEqual([])
  })

  it('announces a new version, dated when the device first had it', () => {
    const feed = collectNotifications({
      whatsNew: { version: '0.5.0', headline: 'Your month, in a recap', at: at(9, 20, 9) },
      now: NOW,
    })
    expect(feed[0]).toMatchObject({
      id: 'whats-new:0.5.0',
      kind: 'whats-new',
      at: at(9, 20, 9),
      title: "What's new in Spendr 0.5.0",
      url: null,
    })
    expect(collectNotifications({ whatsNew: null, now: NOW })).toEqual([])
  })

  it('leaves out anything older than the window', () => {
    const feed = collectNotifications({ badges: [{ key: 'seven-days', earnedAt: at(7, 1) }], now: NOW })
    expect(feed).toEqual([])
  })
})

describe('income, loans, investments and the forecast', () => {
  it('never says a salary is due or late', () => {
    const pay = {
      name: 'Salary',
      syncId: 'pay-1',
      type: 'inflow',
      amount: 25000,
      account: 'BPI',
      frequency: 'semimonthly',
      active: true,
    }
    expect(collectNotifications({ recurring: [{ ...pay, nextDate: '2026-09-25' }], now: NOW })).toEqual([])
    expect(collectNotifications({ recurring: [{ ...pay, nextDate: '2026-09-15' }], now: NOW })).toEqual([])
  })

  const LOAN = {
    id: 7,
    name: 'Car Loan',
    type: 'loan',
    syncId: 'loan-1',
    balance: -100000,
    minimumPayment: 5000,
    dueDate: 28,
    interestRate: 1,
  }
  const loansIn = (feed: FeedItem[]) => feed.filter(f => f.kind === 'loan-due')

  it('says a loan payment is coming three days before, with what to pay', () => {
    const feed = loansIn(collectNotifications({ accounts: [LOAN], now: NOW }))
    expect(feed.map(f => [f.id, f.title, f.body, f.url])).toEqual([
      ['loan:loan-1:2026-09-28:early', 'Car Loan due in 3 days', '₱5,000.00 to pay', '/accounts/7'],
    ])
  })

  it('says it on the day, and only that', () => {
    const feed = loansIn(collectNotifications({ accounts: [LOAN], now: new Date(2026, 8, 28, 10) }))
    expect(feed.map(f => f.id)).toEqual(['loan:loan-1:2026-09-28:due'])
  })

  /* August's was paid, so Spendr knows this loan is being paid through it -
     a loan it has never seen a payment for is never opened as overdue. */
  it('says it is overdue the day after, while it still is', () => {
    const aug = { type: 'transfer', fromAccount: 'BPI', toAccount: 'Car Loan', amount: 4000, date: at(8, 27) }
    const feed = loansIn(
      collectNotifications({ accounts: [LOAN], transactions: [aug], now: new Date(2026, 8, 29, 10) }),
    )
    expect(feed.map(f => [f.id, f.title, f.body])).toEqual([
      ['loan:loan-1:2026-09-28:overdue', 'Car Loan is overdue', '₱5,000.00 left to pay'],
    ])
  })

  it('goes quiet once this month is paid', () => {
    const paid = { type: 'transfer', fromAccount: 'BPI', toAccount: 'Car Loan', amount: 4000, date: at(9, 20) }
    expect(loansIn(collectNotifications({ accounts: [LOAN], transactions: [paid], now: NOW }))).toEqual([])
  })

  it('says nothing about a loan that is paid off', () => {
    expect(loansIn(collectNotifications({ accounts: [{ ...LOAN, balance: 0 }], now: NOW }))).toEqual([])
  })

  const MP2 = { id: 5, name: 'MP2', type: 'investment', syncId: 'inv-1', balance: 52000 }

  it('asks for a new value once the last one is old, dated the day it turned old', () => {
    const feed = collectNotifications({ accounts: [{ ...MP2, valuedAt: at(8, 1) }], now: NOW })
    expect(feed).toHaveLength(1)
    expect(feed[0]).toMatchObject({
      id: 'invest:inv-1:2026-08-01',
      kind: 'investment-stale',
      title: 'Time to update MP2',
      body: 'Its value is from Aug 1.',
      url: '/accounts/5',
    })
    // Aug 1 plus 46 days, at 9.
    expect(new Date(feed[0].at)).toEqual(new Date(2026, 8, 16, 9))
  })

  it('says nothing while the value is recent', () => {
    expect(collectNotifications({ accounts: [{ ...MP2, valuedAt: at(9, 1) }], now: NOW })).toEqual([])
  })

  /* A fresh value makes a fresh id, so the old nudge does not linger as
     unread and the next one, 46 days on, is news again. */
  it('keys the nudge on the latest value', () => {
    const row = {
      type: 'inflow',
      account: 'MP2',
      amount: 500,
      adjust: 'value',
      description: 'Value update',
      date: at(9, 24),
    }
    const feed = collectNotifications({ accounts: [{ ...MP2, valuedAt: at(8, 1) }], transactions: [row], now: NOW })
    expect(feed.filter(f => f.kind === 'investment-stale')).toEqual([])
  })

  const day = (m: number, d: number) => ({ date: new Date(2026, m - 1, d), iso: '', balance: 0 })

  it('warns once a month that money runs short, and says when', () => {
    const feed = collectNotifications({
      forecast: { firstNegative: day(10, 3), firstBelowFloor: day(9, 30) } as unknown as Forecast,
      now: NOW,
    })
    expect(feed.map(f => [f.id, f.kind, f.title, f.url])).toEqual([
      ['forecast:short:2026-09', 'forecast-short', 'Money could run short on Oct 3', '/insights/forecast'],
    ])
    expect(new Date(feed[0].at)).toEqual(new Date(2026, 8, 25, 9))
  })

  it('warns about the floor when the money itself holds', () => {
    const feed = collectNotifications({
      forecast: { firstNegative: null, firstBelowFloor: day(10, 9) } as unknown as Forecast,
      now: NOW,
    })
    expect(feed.map(f => [f.id, f.title])).toEqual([['forecast:floor:2026-09', 'Below your floor on Oct 9']])
  })

  it('says nothing when the next 30 days are fine', () => {
    expect(
      collectNotifications({
        forecast: { firstNegative: null, firstBelowFloor: null } as unknown as Forecast,
        now: NOW,
      }),
    ).toEqual([])
  })

  it('dates a warning worked out before 9 to now, not to later today', () => {
    const early = new Date(2026, 8, 25, 7)
    const feed = collectNotifications({
      forecast: { firstNegative: day(10, 3), firstBelowFloor: null } as unknown as Forecast,
      now: early,
    })
    expect(new Date(feed[0].at)).toEqual(early)
  })
})

describe('the list', () => {
  it('heads each day the way people say it', () => {
    expect(dayHeading(new Date(2026, 8, 25, 9), NOW)).toBe('Today')
    expect(dayHeading(new Date(2026, 8, 24, 23), NOW)).toBe('Yesterday')
    expect(dayHeading(new Date(2026, 8, 21, 9), NOW)).toBe('Monday')
    expect(dayHeading(new Date(2026, 8, 12, 9), NOW)).toBe('Sep 12')
    expect(dayHeading(new Date(2025, 11, 30, 9), NOW)).toBe('Dec 30, 2025')
  })

  it('groups newest first', () => {
    const items = [{ at: at(9, 24, 9) }, { at: at(9, 25, 9) }, { at: at(9, 25, 13) }]
    const groups = groupByDay(items, NOW)
    expect(groups.map(g => [g.heading, g.items.length])).toEqual([
      ['Today', 2],
      ['Yesterday', 1],
    ])
    expect(groups[0].items[0].at).toBe(at(9, 25, 13))
    expect(timeOf(at(9, 25, 13))).toBe('1:00 PM')
  })
})

describe('backups', () => {
  const entries = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      type: 'expense',
      category: 'Food',
      account: 'Cash',
      amount: 100,
      date: new Date(2026, 7, 1 + i, 12).toISOString(),
    }))
  const backups = (lastBackup: string | null | undefined, over = {}) =>
    collectNotifications({ transactions: entries(20), lastBackup, now: NOW, ...over }).filter(
      n => n.kind === 'backup-stale',
    )

  it('asks for one when the last backup is two weeks old', () => {
    const [n] = backups(new Date(2026, 8, 5, 10).toISOString())
    expect(n.title).toBe('Time for a backup')
    expect(n.body).toBe('Your last one was Sep 5.')
    expect(n.url).toBe('/settings/backup')
  })

  it('stays quiet about a backup that is recent', () => {
    expect(backups(new Date(2026, 8, 20, 10).toISOString())).toHaveLength(0)
  })

  it('asks once a month when there has never been one', () => {
    const [n] = backups(null)
    expect(n.body).toBe('You have not saved one yet.')
    expect(n.id).toBe('backup:never:2026-09')
    // Dated when it is said, so it is news rather than filed under the 1st.
    expect(n.at).toBe(NOW.toISOString())
  })

  it('gives the year of a backup from another year', () => {
    const [n] = backups(new Date(2025, 7, 25, 10).toISOString())
    expect(n.body).toBe('Your last one was Aug 25, 2025.')
  })

  it('says nothing for a ledger too small to back up, or when the caller has no date to give', () => {
    expect(
      collectNotifications({ transactions: entries(3), lastBackup: null, now: NOW }).some(
        n => n.kind === 'backup-stale',
      ),
    ).toBe(false)
    expect(collectNotifications({ transactions: entries(20), now: NOW }).some(n => n.kind === 'backup-stale')).toBe(
      false,
    )
  })
})

describe('the bell, for pay that came in', () => {
  const payday = {
    landed: { date: new Date(2026, 11, 15), amount: 24000 },
    period: {
      from: new Date(2026, 11, 15),
      until: new Date(2026, 11, 30),
      days: 15,
      kind: 'payday' as const,
      landed: { date: new Date(2026, 11, 15), amount: 24000 },
      planned: false,
    },
  }
  const pays = (feed: FeedItem[]) => feed.filter(n => n.kind === 'payday')

  it('offers the plan once for each payday, and opens it', () => {
    const today = new Date(2026, 11, 15, 8)
    const [first, ...rest] = pays(collectNotifications({ payday, now: today }))
    expect(rest).toEqual([])
    expect(first).toMatchObject({
      id: 'payday:2026-12-15',
      at: today.toISOString(),
      title: 'Your pay is in',
      body: 'Plan the ₱24,000 until Dec 30',
      url: '/?plan=payday',
    })
    // The same id two days on, so the list does not get it twice.
    const [later] = pays(collectNotifications({ payday, now: new Date(2026, 11, 17, 10) }))
    expect(later.id).toBe(first.id)
  })

  it('says nothing without any', () => {
    expect(pays(collectNotifications({ payday: null, now: new Date(2026, 11, 15, 8) }))).toEqual([])
  })

  it('is worth a toast on the day, and only then', () => {
    const now = new Date(2026, 11, 15, 20)
    const found = collectNotifications({ payday, now: new Date(2026, 11, 15, 8) })
    expect(freshPayday(found, now)?.id).toBe('payday:2026-12-15')
    expect(freshPayday(found, new Date(2026, 11, 16, 8))).toBeNull()
    expect(freshPayday([], now)).toBeNull()
  })
})

describe('the bell, for transfers to move', () => {
  const move = (over: Partial<Recurring> = {}): Recurring => ({
    id: 1,
    syncId: 'move-1',
    name: 'To BPI savings',
    type: 'transfer',
    amount: 10000,
    account: 'Payroll',
    toAccount: 'BPI savings',
    frequency: 'monthly',
    nextDate: '2026-12-15',
    active: true,
    ...over,
  })
  const moves = (feed: FeedItem[]) => feed.filter(n => n.kind === 'transfer-due')

  it('says nothing before 9 on the day, then one item for all of them', () => {
    const two = [move(), move({ id: 2, syncId: 'move-2', toAccount: 'GCash', amount: 2000 })]
    expect(moves(collectNotifications({ recurring: two, now: new Date(2026, 11, 15, 8) }))).toEqual([])
    const feed = moves(collectNotifications({ recurring: two, now: new Date(2026, 11, 15, 10) }))
    expect(feed).toHaveLength(1)
    expect(feed[0]).toMatchObject({ title: '2 transfers to make', url: '/recurring?move=1' })
  })

  it('is never a bill, and stays until it is moved', () => {
    const feed = collectNotifications({ recurring: [move()], now: new Date(2026, 11, 17, 10) })
    expect(feed.some(n => n.kind === 'bill-due' || n.kind === 'bill-overdue')).toBe(false)
    expect(moves(feed)).toHaveLength(1)
  })
})

describe('the bell, for the week that just ended', () => {
  const look = {
    from: new Date(2026, 11, 14),
    to: new Date(2026, 11, 20),
    spent: 6240,
    usual: 5140,
    size: 'more' as const,
    rows: [],
    apart: [],
    tried: null,
    idea: null,
  }
  const weeks = (now: Date, on = new Date(2026, 11, 21)) =>
    collectNotifications({ week: { look, on }, now }).filter(n => n.kind === 'week')

  it('is said once, from 9 on Monday, and opens the week', () => {
    expect(weeks(new Date(2026, 11, 21, 8, 59))).toEqual([])
    const [first, ...rest] = weeks(new Date(2026, 11, 21, 9, 1))
    expect(rest).toEqual([])
    expect(first).toMatchObject({
      id: 'week:2026-12-14',
      title: 'Your week, Dec 14 to 20',
      body: '₱6,240 spent, ₱1,100 more than usual.',
      url: '/?week=2026-12-14',
    })
    // The same one all week, so it is only ever recorded once.
    expect(weeks(new Date(2026, 11, 26, 20))[0].id).toBe(first.id)
  })

  it('waits for the morning it was given', () => {
    const tuesday = new Date(2026, 11, 22)
    expect(weeks(new Date(2026, 11, 21, 20), tuesday)).toEqual([])
    expect(weeks(new Date(2026, 11, 22, 9, 1), tuesday)).toHaveLength(1)
  })

  it('is not there when it is turned off', () => {
    expect(collectNotifications({ week: null, now: new Date(2026, 11, 21, 10) })).toEqual([])
  })
})
