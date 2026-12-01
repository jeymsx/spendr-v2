import { isoToDateInput, txMonthKey } from '../utils/txDate'
import { txBase } from './fxContext'
import { roundMoney } from './currency'
import { isFlowRow, isSpend } from './flows'
import { spendingRows } from '../utils/installments'
import {
  MONTH_NAMES, biggestPurchase, buildRecap, foldLabel, goToPlace, isPurchase, monthKeyOf, purchasesIn,
} from './recap'

/**
 * A year, looked back on: every figure the yearly Wrapped shows.
 *
 * ── Twelve months, then the year ──
 *
 * The month is already worked out, carefully, in lib/recap.js: refunds,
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

/** @param {number} n */
const pad = (n) => String(n).padStart(2, '0')

/** The usual month: the median of the months with anything in them. @param {number[]} xs */
export function median(xs) {
  const s = xs.filter(Number.isFinite).slice().sort((a, b) => a - b)
  if (!s.length) return 0
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/**
 * @typedef {object} YearMonth
 * @property {string} month   "2026-03"
 * @property {string} label   "March"
 * @property {number} spent
 * @property {number} income
 * @property {boolean} active anything in it at all
 * @property {boolean|null} onBudget  inside every limit; null with no budgets or nothing bought
 * @property {number|null} netWorthEnd
 *
 * @typedef {object} YearCategory
 * @property {string} name
 * @property {number} amount
 * @property {number} share
 * @property {string|null} icon
 * @property {string|null} color
 * @property {number[]} byMonth  spent in each month, January first
 *
 * @typedef {object} RepeatCharge
 * @property {string} label    as typed most often
 * @property {string} category
 * @property {number} months   how many months it turned up in
 * @property {number} usual    its usual amount
 * @property {number} yearly   what a year of it comes to
 *
 * @typedef {object} YearRecap
 * @property {number} year
 * @property {YearMonth[]} months           all twelve; months not over yet are inactive
 * @property {string} firstMonth            the first month with anything in it
 * @property {boolean} partial              the year started after January
 * @property {number} activeMonths
 * @property {number} spent
 * @property {number} income
 * @property {number} net
 * @property {number|null} savingsRate
 * @property {number} purchases             before refunds
 * @property {number} purchaseCount
 * @property {number} transactionCount
 * @property {number} usualMonth            median spent of the active months
 * @property {{month: string, label: string, spent: number}|null} peak
 * @property {{month: string, label: string, spent: number}|null} lightest
 * @property {number} firstHalfAvg          average spent per active month, January to June
 * @property {number} secondHalfAvg
 * @property {YearCategory[]} categories
 * @property {{name: string, pct: number}|null} grew   the top category that grew most after June
 * @property {{description: string, category: string, icon: string|null, amount: number, month: string, day: number}|null} biggest
 * @property {{label: string, count: number, amount: number, icon: string|null}|null} goTo
 * @property {number} daysLogged
 * @property {number} trackedDays           from the first day logged to the year's last finished day
 * @property {number} noSpendDays
 * @property {{days: number, from: string, to: string}|null} longestNoSpend
 * @property {{date: string, count: number, amount: number}|null} busiestDay
 * @property {{tracked: number, onBudget: number}|null} budgets   months with budgets, and those inside every one
 * @property {{start: number, end: number, change: number, pct: number|null, monthsUp: number}|null} netWorth
 * @property {Array<{key: string, name: string}>} badges
 * @property {number} weekendShare          of spending, on Saturdays and Sundays
 * @property {RepeatCharge[]} repeats
 */

/**
 * @param {object} input
 * @param {number} input.year
 * @param {Array<Record<string, any>>} [input.transactions]
 * @param {Array<Record<string, any>>} [input.categories]
 * @param {Array<{key: string, earnedAt?: string}>} [input.badges]
 * @param {number|null} [input.netWorthNow]
 * @param {string} [input.currency]
 * @param {(tx: any) => number} [input.priceOf]
 * @param {boolean} [input.globalRollover]
 * @param {Date} [input.now]
 * @param {Array<Record<string, any>>} [input.debts]
 * @param {boolean} [input.includeDebts]
 * @returns {YearRecap|null}  null when nothing in the year is over and logged
 */
export function buildYearRecap({
  year, transactions = [], categories = [], badges = [], netWorthNow = null,
  currency = 'PHP', priceOf = txBase, globalRollover = false, now = new Date(),
  debts = [], includeDebts = false,
}) {
  const money = (/** @type {number} */ v) => roundMoney(v, currency)
  const current = monthKeyOf(now)

  const recaps = Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${pad(i + 1)}`
    if (month >= current) return null
    return buildRecap({
      month, transactions, categories, badges, netWorthNow, currency, priceOf,
      globalRollover, now, debts, includeDebts,
    })
  })

  /** @type {YearMonth[]} */
  const months = recaps.map((r, i) => ({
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
  const pick = (/** @type {(a: YearMonth, b: YearMonth) => boolean} */ better) => {
    const m = fullMonths.reduce((best, x) => (!best || better(x, best) ? x : best), /** @type {YearMonth|null} */ (null))
    return m ? { month: m.month, label: m.label, spent: m.spent } : null
  }
  const peak = pick((a, b) => a.spent > b.spent)
  const lightest = active.length > 1 ? pick((a, b) => a.spent < b.spent) : null
  const half = (/** @type {number} */ from, /** @type {number} */ to) => {
    const ms = months.slice(from, to).filter(m => m.active)
    return ms.length ? money(ms.reduce((s, m) => s + m.spent, 0) / ms.length) : 0
  }
  const firstHalfAvg = half(0, 6)
  const secondHalfAvg = half(6, 12)

  // ── Categories ──
  /** @type {Map<string, YearCategory>} */
  const byCat = new Map()
  recaps.forEach((r, i) => {
    for (const c of r?.categories ?? []) {
      const e = byCat.get(c.name) ?? { name: c.name, amount: 0, share: 0, icon: c.icon, color: c.color, byMonth: new Array(12).fill(0) }
      e.amount += c.amount
      e.byMonth[i] += c.amount
      byCat.set(c.name, e)
    }
  })
  const catTotal = [...byCat.values()].reduce((s, c) => s + Math.max(0, c.amount), 0)
  const cats = [...byCat.values()]
    .filter(c => c.amount > 0)
    .map(c => ({ ...c, amount: money(c.amount), share: catTotal > 0 ? c.amount / catTotal : 0, byMonth: c.byMonth.map(money) }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))

  /* Grew: among the five biggest, the one whose months after June averaged
     the most above its months before - only when both halves have at least
     two months to average, so a ledger started in May cannot "grow" by 400%. */
  const activeIn = (/** @type {number} */ from, /** @type {number} */ to) => months.slice(from, to).filter(m => m.active).length
  let grew = null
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
  const goTo = goToPlace(purchasesIn(expenses, priceOf), money, (name) => catIcon.get(name) ?? null)

  /* The biggest buy: something chosen, not a bill. A bill from Recurring, or
     anything filed as rent or bills, is the year's biggest payment every time
     and says nothing about the year. Per month, so a refund only comes off
     the purchase it returned within that month, as the monthly Wrapped does. */
  const isBill = (/** @type {any} */ t) => t.recurringId != null || !!t.recurringSyncId || BILLS.test(String(t.category ?? ''))
  let biggest = /** @type {YearRecap['biggest']} */ (null)
  for (let i = 0; i < 12; i++) {
    const key = `${year}-${pad(i + 1)}`
    const rows = expenses.filter(t => txMonthKey(t.date) === key && !isBill(t))
    const b = biggestPurchase(purchasesIn(rows, priceOf), money, (name) => catIcon.get(name) ?? null)
    if (b && (!biggest || b.amount > biggest.amount)) biggest = { ...b, month: key }
  }

  /** Local days, "2026-03-14". */
  const dayKey = (/** @type {any} */ t) => isoToDateInput(t.date)
  const logged = new Set(inYear.map(dayKey).filter(Boolean))
  /** @type {Map<string, {spent: number, count: number}>} */
  const perDay = new Map()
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
  const days = []
  if (firstDay) {
    const d = new Date(`${firstDay}T12:00:00`)
    while (d.getTime() <= yearEnd) {
      days.push(isoToDateInput(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString()))
      d.setDate(d.getDate() + 1)
    }
  }
  let noSpendDays = 0
  let run = 0, runStart = '', best = /** @type {{days: number, from: string, to: string}|null} */ (null)
  for (const k of days) {
    const quiet = !((perDay.get(k)?.spent ?? 0) > 0)
    if (quiet) {
      noSpendDays++
      if (!run) runStart = k
      run++
      if (!best || run > best.days) best = { days: run, from: runStart, to: k }
    } else run = 0
  }
  let busiestDay = null
  for (const [date, e] of perDay) {
    if (e.count > 0 && (!busiestDay || e.count > busiestDay.count || (e.count === busiestDay.count && e.spent > busiestDay.amount))) {
      busiestDay = { date, count: e.count, amount: money(e.spent) }
    }
  }

  // ── Budgets, net worth, badges ──
  const budgetMonths = months.filter(m => m.onBudget !== null)
  const budgets = budgetMonths.length ? { tracked: budgetMonths.length, onBudget: budgetMonths.filter(m => m.onBudget).length } : null

  const worth = recaps.filter(r => r?.hasActivity && r.netWorth)
  let netWorth = null
  if (worth.length) {
    const start = /** @type {any} */ (worth[0]).netWorth.start
    const end = /** @type {any} */ (worth[worth.length - 1]).netWorth.end
    netWorth = {
      start, end, change: money(end - start),
      pct: start > 0 ? Math.round(((end - start) / start) * 100) : null,
      monthsUp: worth.filter(r => /** @type {any} */ (r).netWorth.change > 0).length,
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
 * @param {any[]} expenses  the year's
 * @param {(tx: any) => number} priceOf
 * @param {(v: number) => number} money
 * @returns {RepeatCharge[]}
 */
export function repeatCharges(expenses, priceOf, money) {
  /** @type {Map<string, {spellings: Map<string, number>, category: string, months: Set<string>, amounts: number[]}>} */
  const seen = new Map()
  for (const t of expenses) {
    if (!isPurchase(t)) continue
    const typed = String(t.description ?? '').trim()
    const key = foldLabel(typed)
    if (!key) continue
    const e = seen.get(key) ?? { spellings: new Map(), category: t.category || '', months: new Set(), amounts: /** @type {number[]} */ ([]) }
    e.spellings.set(typed, (e.spellings.get(typed) ?? 0) + 1)
    e.months.add(txMonthKey(t.date))
    e.amounts.push(priceOf(t))
    seen.set(key, e)
  }
  /** @type {RepeatCharge[]} */
  const out = []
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

/** The year's Wrapped is shown from the 1st of January after it. @param {Date} now */
export function wrappedYear(now = new Date()) {
  return now.getFullYear() - 1
}

/** How many days the yearly Wrapped stays on Home after New Year. */
export const YEAR_WRAPPED_HOME_DAYS = 14

/** Whether Home shows the yearly Wrapped card: the first two weeks of January. @param {Date} now */
export function yearWrappedOnHome(now = new Date()) {
  return now.getMonth() === 0 && now.getDate() <= YEAR_WRAPPED_HOME_DAYS
}
