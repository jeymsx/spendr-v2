import { isFlowRow, isSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { roundMoney } from '@/shared/lib/money/currency'
import { txBase } from '@/shared/lib/money/fxContext'
import { isoToDateInput, txMonthKey } from '@/shared/lib/txDate'

import {
  MONTH_NAMES,
  biggestPurchase,
  buildRecap,
  foldLabel,
  goToPlace,
  isPurchase,
  monthKeyOf,
  purchasesIn,
} from './recap'

import type { EarnedBadge, PriceOf, Recap } from './recap'
import type { Category, Debt, Transaction } from '@/types'

/**
 * A year, looked back on: every figure the yearly Wrapped shows.
 *
 * ── Twelve months, then the year ──
 *
 * The month is already worked out, carefully, in features/recap/lib/recap.ts: refunds,
 * splits, installments, scheduled rows, budgets with rollover, net worth
 * walked back from today. So the year does not do any of that again. It runs
 * buildRecap for each finished month and adds them up, which keeps every
 * figure here equal to the sum of the monthly Wrappeds someone has already
 * seen. What a month cannot answer - the place you went most across the
 * year, the days you logged, the longest run without spending - is read from
 * the year's rows directly, with the same rules.
 *
 * Like buildRecap: no clock, no database, no DOM. `now` decides which months
 * are over.
 */

/** Payments that come every month whatever happens: never a year's biggest buy. */
const BILLS = /rent|bill|utilit|mortgage|insurance|tuition|loan|amortization/i

const pad = (n: number) => String(n).padStart(2, '0')

/** The usual month: the median of the months with anything in them. */
export function median(xs: number[]) {
  const s = xs
    .filter(Number.isFinite)
    .slice()
    .sort((a, b) => a - b)
  if (!s.length) return 0
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export interface YearMonth {
  /** "2026-03" */
  month: string
  /** "March" */
  label: string
  spent: number
  income: number
  /** anything in it at all */
  active: boolean
  /** inside every limit; null with no budgets or nothing bought */
  onBudget: boolean | null
  netWorthEnd: number | null
}

export interface YearCategory {
  name: string
  amount: number
  share: number
  icon: string | null
  color: string | null
  /** spent in each month, January first */
  byMonth: number[]
}

export interface RepeatCharge {
  /** as typed most often */
  label: string
  category: string
  /** how many months it turned up in */
  months: number
  /** its usual amount */
  usual: number
  /** what a year of it comes to */
  yearly: number
}

export interface YearRecap {
  year: number
  /** all twelve; months not over yet are inactive */
  months: YearMonth[]
  /** the first month with anything in it */
  firstMonth: string
  /** the year started after January */
  partial: boolean
  activeMonths: number
  spent: number
  income: number
  net: number
  savingsRate: number | null
  /** before refunds */
  purchases: number
  purchaseCount: number
  transactionCount: number
  /** median spent of the active months */
  usualMonth: number
  peak: { month: string; label: string; spent: number } | null
  lightest: { month: string; label: string; spent: number } | null
  /** average spent per active month, January to June */
  firstHalfAvg: number
  secondHalfAvg: number
  categories: YearCategory[]
  /** the top category that grew most after June */
  grew: { name: string; pct: number } | null
  biggest: {
    description: string
    category: string
    icon: string | null
    amount: number
    month: string
    day: number
  } | null
  goTo: { label: string; count: number; amount: number; icon: string | null } | null
  daysLogged: number
  /** from the first day logged to the year's last finished day */
  trackedDays: number
  noSpendDays: number
  longestNoSpend: { days: number; from: string; to: string } | null
  busiestDay: { date: string; count: number; amount: number } | null
  /** months with budgets, and those inside every one */
  budgets: { tracked: number; onBudget: number } | null
  netWorth: { start: number; end: number; change: number; pct: number | null; monthsUp: number } | null
  badges: Array<{ key: string; name: string }>
  /** of spending, on Saturdays and Sundays */
  weekendShare: number
  repeats: RepeatCharge[]
}

/**
 * Returns null when nothing in the year is over and logged.
 */
export function buildYearRecap({
  year,
  transactions = [],
  categories = [],
  badges = [],
  netWorthNow = null,
  currency = 'PHP',
  priceOf = txBase,
  globalRollover = false,
  now = new Date(),
  debts = [],
  includeDebts = false,
}: {
  year: number
  transactions?: Transaction[]
  categories?: Category[]
  badges?: EarnedBadge[]
  netWorthNow?: number | null
  currency?: string
  priceOf?: PriceOf
  globalRollover?: boolean
  now?: Date
  debts?: Debt[]
  includeDebts?: boolean
}): YearRecap | null {
  const money = (v: number) => roundMoney(v, currency)
  const current = monthKeyOf(now)

  const recaps = Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${pad(i + 1)}`
    if (month >= current) return null
    return buildRecap({
      month,
      transactions,
      categories,
      badges,
      netWorthNow,
      currency,
      priceOf,
      globalRollover,
      now,
      debts,
      includeDebts,
    })
  })

  const months: YearMonth[] = recaps.map((r, i) => ({
    month: `${year}-${pad(i + 1)}`,
    label: MONTH_NAMES[i],
    spent: r?.spent ?? 0,
    income: r?.income ?? 0,
    active: !!r?.hasActivity,
    onBudget: r?.budgets && r.purchaseCount > 0 ? r.budgets.under === r.budgets.tracked : null,
    netWorthEnd: r?.netWorth?.end ?? null,
  }))
  const active = months.filter(m => m.active)
  if (!active.length) return null
  const firstIdx = months.findIndex(m => m.active)

  const spent = money(active.reduce((s, m) => s + m.spent, 0))
  const income = money(active.reduce((s, m) => s + m.income, 0))
  const net = money(income - spent)

  // ── Months against each other ──
  /* The first month is often half a month - a ledger started on the 20th - so
     it is not allowed to be the lightest, or every first year would end on
     "January cost the least". */
  const first = recaps[firstIdx]
  const firstWasPartial = !!first?.firstMonth && first.trackedDays < first.days
  const fullMonths = active.filter(m => !(firstWasPartial && m.month === months[firstIdx].month && active.length > 1))
  const usualMonth = money(median(active.map(m => m.spent)))
  const pick = (better: (a: YearMonth, b: YearMonth) => boolean) => {
    const m = fullMonths.reduce<YearMonth | null>((best, x) => (!best || better(x, best) ? x : best), null)
    return m ? { month: m.month, label: m.label, spent: m.spent } : null
  }
  const peak = pick((a, b) => a.spent > b.spent)
  const lightest = active.length > 1 ? pick((a, b) => a.spent < b.spent) : null
  const half = (from: number, to: number) => {
    const ms = months.slice(from, to).filter(m => m.active)
    return ms.length ? money(ms.reduce((s, m) => s + m.spent, 0) / ms.length) : 0
  }
  const firstHalfAvg = half(0, 6)
  const secondHalfAvg = half(6, 12)

  // ── Categories ──
  const byCat = new Map<string, YearCategory>()
  recaps.forEach((r, i) => {
    for (const c of r?.categories ?? []) {
      const e = byCat.get(c.name) ?? {
        name: c.name,
        amount: 0,
        share: 0,
        icon: c.icon,
        color: c.color,
        byMonth: new Array(12).fill(0),
      }
      e.amount += c.amount
      e.byMonth[i] += c.amount
      byCat.set(c.name, e)
    }
  })
  const catTotal = [...byCat.values()].reduce((s, c) => s + Math.max(0, c.amount), 0)
  const cats = [...byCat.values()]
    .filter(c => c.amount > 0)
    .map(c => ({
      ...c,
      amount: money(c.amount),
      share: catTotal > 0 ? c.amount / catTotal : 0,
      byMonth: c.byMonth.map(money),
    }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))

  /* Grew: among the five biggest, the one whose months after June averaged
     the most above its months before - only when both halves have at least
     two months to average, so a ledger started in May cannot "grow" by 400%. */
  const activeIn = (from: number, to: number) => months.slice(from, to).filter(m => m.active).length
  let grew: YearRecap['grew'] = null
  if (activeIn(0, 6) >= 2 && activeIn(6, 12) >= 2) {
    for (const c of cats.slice(0, 5)) {
      const a = c.byMonth.slice(0, 6).reduce((s, v) => s + v, 0) / activeIn(0, 6)
      const b = c.byMonth.slice(6).reduce((s, v) => s + v, 0) / activeIn(6, 12)
      if (!(a > 0)) continue
      const pct = Math.round((b / a - 1) * 100)
      if (pct >= 10 && (!grew || pct > grew.pct)) grew = { name: c.name, pct }
    }
  }

  // ── The year's own rows ──
  const lastDone = new Date(now.getFullYear(), now.getMonth(), 1).getTime() - 1
  const yearEnd = Math.min(new Date(year + 1, 0, 1).getTime() - 1, lastDone)
  const posted = spendingRows(transactions).filter(t => t && isFlowRow(t) && (t.date ?? '') <= now.toISOString())
  const inYear = posted.filter(t => {
    const k = txMonthKey(t.date)
    return k && k.startsWith(`${year}-`) && k < current
  })
  const expenses = inYear.filter(isSpend)
  const catIcon = new Map(categories.map(c => [c.name, c.icon ?? null]))
  const goTo = goToPlace(purchasesIn(expenses, priceOf), money, name => catIcon.get(name) ?? null)

  /* The biggest buy: something chosen, not a bill. A bill from Recurring, or
     anything filed as rent or bills, is the year's biggest payment every time
     and says nothing about the year. Per month, so a refund only comes off
     the purchase it returned within that month, as the monthly Wrapped does. */
  const isBill = (t: Transaction) =>
    t.recurringId != null || !!t.recurringSyncId || BILLS.test(String(t.category ?? ''))
  let biggest: YearRecap['biggest'] = null
  for (let i = 0; i < 12; i++) {
    const key = `${year}-${pad(i + 1)}`
    const rows = expenses.filter(t => txMonthKey(t.date) === key && !isBill(t))
    const b = biggestPurchase(purchasesIn(rows, priceOf), money, name => catIcon.get(name) ?? null)
    if (b && (!biggest || b.amount > biggest.amount)) biggest = { ...b, month: key }
  }

  /** Local days, "2026-03-14". */
  const dayKey = (t: Transaction) => isoToDateInput(t.date)
  const logged = new Set(inYear.map(dayKey).filter(Boolean))
  const perDay = new Map<string, { spent: number; count: number }>()
  let weekend = 0
  for (const t of expenses) {
    const k = dayKey(t)
    if (!k) continue
    const e = perDay.get(k) ?? { spent: 0, count: 0 }
    e.spent += priceOf(t)
    if (isPurchase(t)) e.count += 1
    perDay.set(k, e)
    const dow = new Date(`${k}T12:00:00`).getDay()
    if (dow === 0 || dow === 6) weekend += priceOf(t)
  }

  // Every day from the first one logged to the last day of the last finished month.
  const firstDay = [...logged].sort()[0]
  const days: string[] = []
  if (firstDay) {
    const d = new Date(`${firstDay}T12:00:00`)
    while (d.getTime() <= yearEnd) {
      days.push(isoToDateInput(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString()))
      d.setDate(d.getDate() + 1)
    }
  }
  let noSpendDays = 0
  let run = 0,
    runStart = ''
  let best: { days: number; from: string; to: string } | null = null
  for (const k of days) {
    const quiet = !((perDay.get(k)?.spent ?? 0) > 0)
    if (quiet) {
      noSpendDays++
      if (!run) runStart = k
      run++
      if (!best || run > best.days) best = { days: run, from: runStart, to: k }
    } else run = 0
  }
  let busiestDay: YearRecap['busiestDay'] = null
  for (const [date, e] of perDay) {
    if (
      e.count > 0 &&
      (!busiestDay || e.count > busiestDay.count || (e.count === busiestDay.count && e.spent > busiestDay.amount))
    ) {
      busiestDay = { date, count: e.count, amount: money(e.spent) }
    }
  }

  // ── Budgets, net worth, badges ──
  const budgetMonths = months.filter(m => m.onBudget !== null)
  const budgets = budgetMonths.length
    ? { tracked: budgetMonths.length, onBudget: budgetMonths.filter(m => m.onBudget).length }
    : null

  const worth = recaps.filter(
    (r): r is Recap & { netWorth: NonNullable<Recap['netWorth']> } => !!(r?.hasActivity && r.netWorth),
  )
  let netWorth: YearRecap['netWorth'] = null
  if (worth.length) {
    const start = worth[0].netWorth.start
    const end = worth[worth.length - 1].netWorth.end
    netWorth = {
      start,
      end,
      change: money(end - start),
      pct: start > 0 ? Math.round(((end - start) / start) * 100) : null,
      monthsUp: worth.filter(r => r.netWorth.change > 0).length,
    }
  }
  const yearBadges = recaps.flatMap(r => r?.badges ?? [])

  return {
    year,
    months,
    firstMonth: months[firstIdx].month,
    partial: firstIdx > 0,
    activeMonths: active.length,
    spent,
    income,
    net,
    savingsRate: income > 0 ? net / income : null,
    purchases: money(recaps.reduce((s, r) => s + (r?.purchases ?? 0), 0)),
    purchaseCount: recaps.reduce((s, r) => s + (r?.purchaseCount ?? 0), 0),
    transactionCount: inYear.length,
    usualMonth,
    peak,
    lightest,
    firstHalfAvg,
    secondHalfAvg,
    categories: cats,
    grew,
    biggest,
    goTo,
    daysLogged: logged.size,
    trackedDays: days.length,
    noSpendDays,
    longestNoSpend: best && best.days >= 2 ? best : null,
    busiestDay,
    budgets,
    netWorth,
    badges: yearBadges,
    weekendShare: spent > 0 ? weekend / Math.max(spent, 1) : 0,
    repeats: repeatCharges(expenses, priceOf, money),
  }
}

/**
 * Charges that come back every month at about the same price: a streaming
 * plan, cloud storage, a gym. Found by what was typed, in six or more
 * different months, each within 15% of its usual price, and small enough to
 * be a subscription rather than rent - up to ₱3,000 a time.
 *
 * expenses: the year's
 */
export function repeatCharges(expenses: Transaction[], priceOf: PriceOf, money: (v: number) => number): RepeatCharge[] {
  const seen = new Map<
    string,
    { spellings: Map<string, number>; category: string; months: Set<string>; amounts: number[] }
  >()
  for (const t of expenses) {
    if (!isPurchase(t)) continue
    const typed = String(t.description ?? '').trim()
    const key = foldLabel(typed)
    if (!key) continue
    const e = seen.get(key) ?? {
      spellings: new Map<string, number>(),
      category: t.category || '',
      months: new Set<string>(),
      amounts: [] as number[],
    }
    e.spellings.set(typed, (e.spellings.get(typed) ?? 0) + 1)
    e.months.add(txMonthKey(t.date))
    e.amounts.push(priceOf(t))
    seen.set(key, e)
  }
  const out: RepeatCharge[] = []
  for (const e of seen.values()) {
    if (e.months.size < 6) continue
    const usual = median(e.amounts)
    if (!(usual > 0) || usual > 3000) continue
    if (e.amounts.some(a => Math.abs(a - usual) > usual * 0.15)) continue
    const label = [...e.spellings].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]
    out.push({ label, category: e.category, months: e.months.size, usual: money(usual), yearly: money(usual * 12) })
  }
  return out.sort((a, b) => b.yearly - a.yearly || a.label.localeCompare(b.label))
}

/** The year's Wrapped is shown from the 1st of January after it. */
export function wrappedYear(now: Date = new Date()) {
  return now.getFullYear() - 1
}

/** How many days the yearly Wrapped stays on Home after New Year. */
export const YEAR_WRAPPED_HOME_DAYS = 14

/** Whether Home shows the yearly Wrapped card: the first two weeks of January. */
export function yearWrappedOnHome(now: Date = new Date()) {
  return now.getMonth() === 0 && now.getDate() <= YEAR_WRAPPED_HOME_DAYS
}
