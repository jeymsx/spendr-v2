/**
 * Left to spend: what is still yours until the next payday.
 *
 * ── The sum ──
 *
 *     the money in the accounts you spend from
 *   − what you keep out of it
 *   − bills, loan payments and debts due before the next payday
 *   − what each card is owed
 *   − savings still to be moved
 *   − anything else you set aside
 *
 * Every line is read off the ledger as it stands, so the number keeps itself:
 * a coffee in cash takes the money down, the same coffee on a card takes what
 * the card is owed up, and either way it is ₱180 less. Paying a bill, a card
 * or your savings moves money from one line to another and changes nothing,
 * which is what makes the number safe to read any time of the month.
 *
 * ── How it differs from the forecast's low point ──
 *
 * What Home gave before this, "Safe to spend", was the lowest your money was
 * heading for, with your usual spending already taken out and your savings
 * still in it: what you could spend on top of an ordinary fortnight. This is
 * the whole of what is left for the days until payday, ordinary days
 * included, and it leaves savings alone. Pay is not counted until it lands,
 * in either.
 *
 * ── With a plan ──
 *
 * The same sum. A plan (paydayPlan.ts) only answers what the app cannot know:
 * how much of a card this salary pays, what goes to savings, what is set
 * aside. Without one, cards are paid in full and nothing else is taken.
 */

import { bucketOf, isLoan } from '@/features/accounts/lib/accountMeta'
import { buildForecast, isEverydaySpend } from '@/features/insights/lib/forecast'
import {
  advanceNextDate,
  isBillRecurring,
  isTransferRecurring,
  parseDateLocal,
} from '@/features/recurring/lib/recurring'
import { isIncome } from '@/features/transactions/lib/flows'
import { convert } from '@/shared/lib/money/fx'
import { txBase } from '@/shared/lib/money/fxContext'

import { cardsNow, owedThrough } from './cardNow'
import { addDays, dayOf, daysBetween, isoDay, startOfDay } from './days'
import { nextPlan } from './paydayPlan'
import { payPeriod } from './payPeriod'

import type { CardNow } from './cardNow'
import type { PaydayPlan, PlanAnswers, PlanLine } from './paydayPlan'
import type { PayPeriod } from './payPeriod'
import type { ForecastEvent, ForecastInput } from '@/features/insights/lib/forecast'
import type { RateTable } from '@/shared/lib/money/fx'
import type { Account, Debt, Recurring, Transaction } from '@/types'

const round2 = (n: number): number => {
  const r = Math.round(n * 100) / 100
  return r === 0 ? 0 : r
}
const sum = (list: readonly number[]): number => round2(list.reduce((s, n) => s + n, 0))

/** One thing due before the next payday. */
export interface DueItem {
  key: string
  name: string
  /** In the ledger's currency. */
  amount: number
  date: Date
  overdue: boolean
  category: string | null
  to: string | null
}

/** A card, as the sum takes it. */
export interface CardTaken extends CardNow {
  /** What comes off, in the ledger's currency. Below zero, the card owes you. */
  taken: number
  /** Left for a later payday, in the card's currency. */
  putOff: number
}

/** A line you added, and how much of it is still to be spent. */
export interface LineTaken extends PlanLine {
  left: number
}

/** An account money is spent from, or paid into, that counts as savings. */
export interface Uncounted {
  account: Account
  /** Whether your pay lands in it, or you only spend from it. */
  pay: boolean
}

/** Pay that is expected, and not in yet. */
export interface Coming {
  name: string
  amount: number
  date: Date
}
/** How far ahead it is listed. */
const COMING_DAYS = 30

export interface LeftToSpend {
  period: PayPeriod
  /** The answers used: the plan's, or what the next one starts from. */
  answers: PlanAnswers
  /** In the accounts you spend from. */
  money: number
  keep: number
  bills: DueItem[]
  billsTotal: number
  /** Pay expected in the next 30 days. Never part of `left`. */
  coming: Coming[]
  cards: CardTaken[]
  /** Still to be moved to savings. */
  savings: number
  /** Moved to savings since the pay came in. */
  saved: number
  lines: LineTaken[]
  /** What the floor holds back that savings do not already cover. */
  floor: number
  /** The number. Below zero when more is spoken for than there is. */
  left: number
  /** What each day can cost until then. Never below zero. */
  perDay: number
  /** Everyday spending since the pay came in. */
  spent: number
  /** How much of what there was to spend is gone, 0 to 100. */
  pct: number
  /** Money there before the last pay came in. */
  before: number
  /** Currencies that could not be converted, so are not in it. */
  missing: string[]
  uncounted: Uncounted[]
  /** Whether there is any account to spend from. */
  hasSpending: boolean
}

export interface LeftInput {
  accounts: Account[]
  transactions: Transaction[]
  recurring: Recurring[]
  debts: Debt[]
  /** The ledger's currency. */
  base: string
  rates?: RateTable | null
  now?: Date
  priceOf?: (t: Transaction) => number
  /** The balance you do not want to go below. */
  floor?: number
  /** Where pay is read from (forecastSettings.ts forecastOptions). */
  options?: Pick<ForecastInput, 'income' | 'incomeLookbackDays' | 'ignoredStreams' | 'countSavings'>
  plan?: PaydayPlan | null
  /** Answers not saved yet: what the plan sheet has on it. */
  trying?: PlanAnswers | null
  /** And the payday picked there. */
  until?: string | null
}

export function leftToSpend({
  accounts,
  transactions,
  recurring,
  debts,
  base,
  rates = null,
  now = new Date(),
  priceOf = txBase,
  floor = 0,
  options = {},
  plan: stored = null,
  trying = null,
  until = null,
}: LeftInput): LeftToSpend {
  const today = startOfDay(now)
  // Amounts typed in another currency mean nothing in this one.
  const plan = stored && stored.currency === base ? stored : null
  const missing = new Set<string>()
  const toBase = (v: number, currency: string | null | undefined): number => {
    const code = String(currency || base).toUpperCase()
    const out = convert(v, code, base, rates)
    if (out == null && v) missing.add(code)
    return out ?? 0
  }
  const byName = new Map(accounts.map(a => [a.name, a]))
  const bucketNamed = (name: string | null | undefined) => {
    const a = name ? byName.get(name) : undefined
    return a ? bucketOf(a) : null
  }
  const isPile = (name: string | null | undefined): boolean => {
    const b = bucketNamed(name)
    return b === 'savings' || b === 'invested'
  }

  /* The forecast already knows every bill, loan payment, debt and pay, and
     how late each one is. */
  const pickedUntil = dayOf(until) ?? dayOf(plan?.until)
  const ahead = Math.max(62, pickedUntil ? Math.min(400, daysBetween(today, pickedUntil)) : 0)
  const { events } = buildForecast({
    accounts,
    transactions,
    recurring,
    debts,
    base,
    rates,
    now,
    priceOf,
    horizonDays: ahead,
    ...options,
  })

  let period = payPeriod({ events, transactions, priceOf, now, plan })
  const picked = dayOf(until)
  if (picked && picked > today)
    period = { ...period, until: picked, kind: 'payday', days: Math.max(1, daysBetween(today, picked)) }
  // Everything before this day comes off; on payday itself, still today's.
  const end = period.until > today ? period.until : addDays(today, 1)

  // ── The money ──
  const spending = accounts.filter(a => bucketOf(a) === 'spending')
  const money = sum(spending.map(a => toBase(a.balance ?? 0, a.currency)))

  // ── Bills, loan payments and debts ──
  const isBillEvent = (e: ForecastEvent): boolean =>
    e.sign < 0 && e.counted && e.kind !== 'card' && e.date < end && !(e.kind === 'bill' && isPile(e.account))
  const bills: DueItem[] = events
    .filter(isBillEvent)
    .map(({ key, name, amount, date, overdue, category, to }) => ({ key, name, amount, date, overdue, category, to }))

  const coming: Coming[] = events
    .filter(e => e.kind === 'income' && e.sign > 0 && daysBetween(today, e.date) <= COMING_DAYS)
    .map(({ name, amount, date }) => ({ name, amount, date }))

  // ── Transfers that take money out of what you spend from ──
  const loansListed = new Set(events.filter(e => e.kind === 'loan').map(e => e.account))
  let toSavingsDue = 0
  for (const r of recurring) {
    if (!isTransferRecurring(r) || r.active === false || !(r.amount > 0)) continue
    if (bucketNamed(r.account) !== 'spending') continue
    const into = r.toAccount ? byName.get(r.toAccount) : undefined
    const loan = !!into && isLoan(into)
    if (!isPile(r.toAccount) && !(loan && !loansListed.has(into.name))) continue
    const amount = round2(toBase(r.amount, byName.get(r.account ?? '')?.currency))
    let date = String(r.nextDate ?? '').slice(0, 10)
    let first = true
    for (let i = 0; i < 400; i++) {
      const d = parseDateLocal(date)
      if (!d || d >= end) break
      // One that was missed is still to be made, once.
      if (first || d >= today) {
        if (loan)
          bills.push({
            key: `move:${r.syncId ?? r.id}:${date}`,
            name: r.name || into.name,
            amount,
            date: d < today ? today : d,
            overdue: d < today,
            category: null,
            to: r.id != null ? `/recurring/${r.id}` : '/recurring',
          })
        else toSavingsDue += amount
      }
      first = false
      const next = advanceNextDate(date, r.frequency, r.dueDay, r.semiDays)
      if (!next || next <= date) break
      date = next
    }
  }
  bills.sort((a, b) => a.date.getTime() - b.date.getTime() || a.name.localeCompare(b.name))
  const billsTotal = sum(bills.map(b => b.amount))

  // ── What has happened since the pay came in ──
  const from = period.from.getTime()
  const since = transactions.filter(t => {
    const at = Date.parse(t.date)
    return at >= from && at <= now.getTime()
  })
  /* Money put away since then. Taking some back is not taken off it: it is
     back in the accounts you spend from, where it counts again. */
  const saved = sum(
    since
      .filter(t => t.type === 'transfer' && bucketNamed(t.fromAccount) === 'spending' && isPile(t.toAccount))
      .map(priceOf),
  )

  // ── The money there before the pay came in ──
  let moved = 0
  if (period.landed) {
    for (const t of transactions) {
      if (!(Date.parse(t.date) >= period.landed.date.getTime())) continue
      const amount = priceOf(t)
      if (t.type === 'transfer') {
        if (bucketNamed(t.fromAccount) === 'spending') moved -= amount
        if (bucketNamed(t.toAccount) === 'spending') moved += amount
      } else if (bucketNamed(t.account) === 'spending') moved += t.type === 'inflow' ? amount : -amount
    }
  }
  const before = period.landed ? round2(Math.max(0, money - moved)) : 0

  /* Where a plan not made yet starts: the last one's answers, at least the
     transfers to savings already on Recurring, and no more kept back than was
     there when the pay came in. */
  const draft = (next: PlanAnswers): PlanAnswers => ({
    ...next,
    keep: period.landed ? Math.min(next.keep, before) : next.keep,
    savings: round2(Math.max(next.savings, toSavingsDue + saved)),
  })

  // ── Cards ──
  const cardList = cardsNow({ accounts, transactions, now, end })
  const answers = trying ?? (plan && period.planned ? plan : draft(nextPlan(plan, cardList, period.until)))
  const cards: CardTaken[] = cardList
    .map(c => {
      const planned = answers.cards[c.key]
      /* Never more than that bill still wants: pay more of it than planned
         and the rest of the money is gone, whatever was left for later. */
      const putOff = planned
        ? round2(Math.min(planned.putOff, Math.max(0, owedThrough(c.account.name, transactions, planned.through))))
        : 0
      return { ...c, putOff, taken: round2(toBase(c.owed - putOff, c.account.currency)) }
    })
    .filter(c => Math.abs(c.taken) > 0.005 || c.putOff > 0)

  const savings = round2(Math.max(0, answers.savings - saved))

  // ── Everyday spending, and the lines it belongs to first ──
  const billNames = new Set(
    recurring.filter(r => r.active !== false && isBillRecurring(r) && r.name).map(r => r.name.toLowerCase()),
  )
  const everyday = since.filter(t => {
    const b = bucketNamed(t.account)
    return (
      isEverydaySpend(t) &&
      b !== 'savings' &&
      b !== 'invested' &&
      !billNames.has(String(t.description ?? '').toLowerCase())
    )
  })
  const spentOn = new Map<string, number>()
  let spentFree = 0
  for (const t of everyday) {
    const line = lineFor(t, answers.lines)
    if (line) spentOn.set(line.id, (spentOn.get(line.id) ?? 0) + priceOf(t))
    else spentFree += priceOf(t)
  }
  const lines: LineTaken[] = answers.lines.map(l => ({
    ...l,
    left: round2(Math.max(0, l.amount - Math.max(0, spentOn.get(l.id) ?? 0))),
  }))

  // ── The floor ──
  const held =
    options.countSavings === false
      ? 0
      : sum(accounts.filter(a => bucketOf(a) === 'savings').map(a => toBase(a.balance ?? 0, a.currency)))
  const floorHeld = round2(Math.max(0, floor - Math.max(0, held)))

  const left = round2(
    money -
      answers.keep -
      billsTotal -
      sum(cards.map(c => c.taken)) -
      savings -
      sum(lines.map(l => l.left)) -
      floorHeld,
  )
  const spent = round2(Math.max(0, spentFree))
  const pct = left <= 0 ? 100 : Math.min(100, (spent / (spent + left)) * 100)

  return {
    period,
    answers,
    money,
    keep: answers.keep,
    bills,
    billsTotal,
    coming,
    cards,
    savings,
    saved,
    lines,
    floor: floorHeld,
    left,
    perDay: left > 0 ? Math.floor((left / period.days) * 100 + 1e-6) / 100 : 0,
    spent,
    pct,
    before,
    missing: [...missing].sort(),
    uncounted: findUncounted({ accounts, transactions, today, landed: period.landed?.date ?? null }),
    hasSpending: spending.length > 0,
  }
}

/** The line an expense comes off: its category has the line's name, or what it was says it. */
export function lineFor(t: Transaction, lines: readonly PlanLine[]): PlanLine | null {
  const category = String(t.category ?? '').toLowerCase()
  const what = String(t.description ?? '').toLowerCase()
  return (
    lines.find(l => {
      const name = l.name.trim().toLowerCase()
      return !!name && (category === name || (name.length > 2 && what.includes(name)))
    }) ?? null
  )
}

/** Purchases in the last 60 days that say an account is one you spend from. */
const USED = 3

/**
 * Savings accounts that are being lived on.
 *
 * A bank account counts as savings until somebody says otherwise, and for
 * many people it is where the salary lands. Left out in silence, the number
 * would be their bills against the cash in their pocket. So it is offered,
 * with one tap to count it, and never assumed: what an account is for is the
 * person's to say.
 */
function findUncounted({
  accounts,
  transactions,
  today,
  landed,
}: {
  accounts: readonly Account[]
  transactions: readonly Transaction[]
  today: Date
  landed: Date | null
}): Uncounted[] {
  const pays = new Set<string>()
  const used = new Map<string, number>()
  const since = addDays(today, -60).getTime()
  for (const t of transactions) {
    const at = Date.parse(t.date)
    if (!t.account || !(at >= since)) continue
    if (landed && isIncome(t) && isoDay(new Date(at)) === isoDay(landed)) pays.add(t.account)
    if (isEverydaySpend(t)) used.set(t.account, (used.get(t.account) ?? 0) + 1)
  }
  return (
    accounts
      .filter(a => bucketOf(a) === 'savings' && (a.balance ?? 0) > 0.005)
      .filter(a => pays.has(a.name) || (used.get(a.name) ?? 0) >= USED)
      .map(account => ({ account, pay: pays.has(account.name) }))
      // Where the pay lands first: the one to settle before any other.
      .sort((a, b) => Number(b.pay) - Number(a.pay))
  )
}
