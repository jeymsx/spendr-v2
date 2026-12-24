import { isBudgeted } from '@/features/budget/lib/budgetLevels'
import { effectiveLimit } from '@/features/budget/lib/rollover'
import { plainMoney, shortDay } from '@/features/payday/lib/leftWords'
import { addMonths, monthKeyOf, monthLabel } from '@/features/recap/lib/recap'
import { isIncome, isLimitSpend, isSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { txBase } from '@/shared/lib/money/fxContext'
import { txMonthKey } from '@/shared/lib/txDate'

import type { Category, Transaction } from '@/types'

/**
 * Why a month went over: the two or three categories that did it, and the one
 * thing in each that was different.
 *
 * Worked out from the ledger, here, with no guessing. A month is over its
 * limits when what was spent where there are limits is more than they add up
 * to; without that, it is over its usual when it is well past the average of
 * the three full months before it. A month that is still running is only over
 * once it has already spent more than a whole one.
 *
 * Every figure is in whole pesos and they add up: the rows and `rest` are
 * `over`, so nobody reading it has to wonder where the difference went.
 */

/** The full months that make a usual one, and the fewest that can. */
const USUAL_MONTHS = 3
const LEAST_MONTHS = 2
/** How far past it is worth explaining: a month is never the average exactly, and a limit is a line somebody drew. */
const PAST_USUAL = 0.05
const PAST_LIMITS = 0.01
/** The categories named, at most, and the share of it that earns one its place. */
const MOST_ROWS = 3
const LEAST_SHARE = 0.05
/** Days after payday that count as just after it. */
const AFTER_PAY_DAYS = 3

export interface WhyRow {
  name: string
  category: Category | null
  /** How far past its limit, or its usual month, in whole pesos. */
  over: number
  /** What was different, in a few words. */
  reason: string
}

export interface WhyOver {
  month: string
  /** Still running. */
  running: boolean
  over: number
  than: 'limits' | 'usual'
  rows: WhyRow[]
  /** What everything else adds to it, or takes off it. */
  rest: number
  /** Most of the rows' spending came in the days after payday. */
  afterPay: boolean
}

export interface WhyInput {
  /** Every row, scheduled ones too. */
  transactions: Transaction[]
  categories: Category[]
  /** "2026-11" */
  month: string
  globalRollover?: boolean
  priceOf?: (t: Transaction) => number
  now?: Date
}

const sum = (list: readonly number[]): number => list.reduce((s, n) => s + n, 0)
const dayKey = (t: Transaction): string => new Date(t.date).toDateString()

export function whyOver({
  transactions,
  categories,
  month,
  globalRollover = false,
  priceOf = txBase,
  now = new Date(),
}: WhyInput): WhyOver | null {
  const upTo = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString()
  /* An installment plan is spent in full the day it was bought, as every
     other figure on the page has it. */
  const spent = spendingRows(transactions).filter(t => isSpend(t) && !!t.date && t.date < upTo)
  if (!spent.length) return null

  // ── The months, and each category's rows in them ──
  const firstMonth = spent.reduce((m, t) => (txMonthKey(t.date) < m ? txMonthKey(t.date) : m), month)
  /* Whole months only: the one a ledger starts in is usually part of one. */
  const before = Array.from({ length: USUAL_MONTHS }, (_, i) => addMonths(month, -1 - i)).filter(m => m > firstMonth)
  const known = before.length >= LEAST_MONTHS
  const byName = new Map<string, { now: Transaction[]; past: Transaction[] }>()
  for (const t of spent) {
    const name = String(t.category ?? '')
    let c = byName.get(name)
    if (!c) byName.set(name, (c = { now: [], past: [] }))
    const m = txMonthKey(t.date)
    if (m === month) c.now.push(t)
    else if (known && before.includes(m)) c.past.push(t)
  }
  const cost = (rows: Transaction[]): number => sum(rows.map(priceOf))
  const catOf = new Map(categories.filter(c => c.type === 'expense').map(c => [c.name, c]))

  // ── Over what ──
  const limited = categories.filter(isBudgeted).map(cat => {
    // The stored rows, as the Budget page gives it: it adds up installments itself.
    const { effective } = effectiveLimit({ cat, txs: transactions, month, globalDefault: globalRollover })
    return { name: cat.name, spent: cost((byName.get(cat.name)?.now ?? []).filter(isLimitSpend)), line: effective }
  })
  const usual = known
    ? [...byName].map(([name, c]) => ({ name, spent: cost(c.now), line: cost(c.past) / before.length }))
    : []
  const past = (list: typeof limited, share: number): boolean => {
    const line = sum(list.map(x => x.line))
    return line > 0 && sum(list.map(x => x.spent)) - line >= line * share
  }
  const than = past(limited, PAST_LIMITS) ? 'limits' : past(usual, PAST_USUAL) ? 'usual' : null
  if (!than) return null
  const list = than === 'limits' ? limited : usual
  const over = Math.round(sum(list.map(x => x.spent - x.line)))
  if (over < 1) return null

  /* A trip kept out of the limits did not break them. Against a usual month
     it counts, as it does in every total. */
  const nowOf = (name: string) => {
    const now = byName.get(name)?.now ?? []
    return than === 'limits' ? now.filter(isLimitSpend) : now
  }

  // ── Who did it ──
  const rows = list
    .map(x => ({ ...x, over: Math.round(x.spent - x.line) }))
    .sort((a, b) => b.over - a.over || a.name.localeCompare(b.name))
    .filter((x, i) => x.over > 0 && (i === 0 || x.over >= over * LEAST_SHARE))
    .slice(0, MOST_ROWS)
    .map((x): WhyRow => {
      const past = byName.get(x.name)?.past ?? []
      return {
        name: x.name || 'No category',
        category: catOf.get(x.name) ?? null,
        over: x.over,
        reason: reasonFor(nowOf(x.name), past, known ? before.length : 0, x.over, priceOf),
      }
    })

  const named = rows.flatMap(r => nowOf(r.category?.name ?? (r.name === 'No category' ? '' : r.name)))
  return {
    month,
    running: month === monthKeyOf(now),
    over,
    than,
    rows,
    rest: over - sum(rows.map(r => r.over)),
    afterPay: soonAfterPay(named, transactions, month, priceOf, now),
  }
}

/**
 * The one thing that was different in a category this month.
 *
 * One day that stands out, first, because it is the one people remember. Then
 * whichever did more of it: buying more often, or paying more each time.
 *
 * Also what the weekly summary says of a week (features/week/lib/weekLook.ts),
 * where `past` is weeks.
 *
 * @param months  how many months `past` covers; 0 when there is no usual yet
 */
export function reasonFor(
  now: Transaction[],
  past: Transaction[],
  months: number,
  over: number,
  priceOf: (t: Transaction) => number,
): string {
  const total = sum(now.map(priceOf))
  const top = biggestDay(now, priceOf)
  const day = !top
    ? ''
    : top.amount >= total * 0.995
      ? `All of it on ${shortDay(top.date)}`
      : `${whole(top.amount)} of it on ${shortDay(top.date)}`
  if (!top) return ''
  // Nothing to compare with: the biggest day, whatever it is.
  if (!months) return day

  const bought = (rows: Transaction[]) => rows.filter(t => priceOf(t) > 0).length
  const n = bought(now)
  const usualN = bought(past) / months
  if (!usualN) return top.amount >= total * 0.5 ? day : `Nothing in the ${months} months before`
  const usual = sum(past.map(priceOf)) / months
  const more = total - usual
  // The limit is lower than what this always comes to: that is the reason.
  if (more <= usual * 0.05) return `Usually about ${whole(usual)}`

  const usualTop = biggestDay(past, priceOf)?.amount ?? 0
  if (top.amount - usualTop >= Math.min(more, over) * 0.5 && n > 1) return day

  /* What more purchases at the usual price come to, against what the same
     purchases at the new price do. The two are all of the difference. */
  const each = total / n
  const usualEach = usual / usualN
  const extra = Math.round(n - usualN)
  const byCount = (n - usualN) * usualEach
  if (extra >= 1 && byCount >= more / 2) return `${extra} more ${extra === 1 ? 'purchase' : 'purchases'} than usual`
  if (each > usualEach)
    return n === 1
      ? `${whole(each)} this time, usually ${whole(usualEach)}`
      : `About ${whole(each)} each, usually ${whole(usualEach)}`
  return day
}

const whole = (v: number): string => plainMoney(Math.round(v))

/** The day the most was spent on, refunds taken off. */
function biggestDay(rows: Transaction[], priceOf: (t: Transaction) => number): { date: Date; amount: number } | null {
  const days = new Map<string, { date: Date; amount: number }>()
  for (const t of rows) {
    const key = dayKey(t)
    const day = days.get(key)
    if (day) day.amount += priceOf(t)
    else days.set(key, { date: new Date(t.date), amount: priceOf(t) })
  }
  return [...days.values()].reduce<{ date: Date; amount: number } | null>(
    (top, d) => (!top || d.amount > top.amount ? d : top),
    null,
  )
}

/**
 * Whether more than half of it went out within a few days of pay coming in.
 *
 * Pay is income of at least half the largest there was, so a small refund or
 * a sold shirt is not a payday. It only says something when those days are a
 * small part of the month: paid every week, nearly every day is one of them.
 */
function soonAfterPay(
  rows: Transaction[],
  transactions: Transaction[],
  month: string,
  priceOf: (t: Transaction) => number,
  now: Date,
): boolean {
  const income = transactions.filter(
    t => isIncome(t) && !Array.isArray(t.settles) && !!t.date && priceOf(t) > 0 && new Date(t.date) <= now,
  )
  const recent = income.filter(t => {
    const m = txMonthKey(t.date)
    return m === month || m === addMonths(month, -1)
  })
  const largest = Math.max(0, ...recent.map(priceOf))
  const soon = new Set<string>()
  for (const t of recent) {
    if (priceOf(t) < largest / 2) continue
    const d = new Date(t.date)
    for (let i = 0; i <= AFTER_PAY_DAYS; i++) {
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)
      if (monthKeyOf(day) === month) soon.add(day.toDateString())
    }
  }
  if (!soon.size || soon.size > 10) return false
  const total = sum(rows.map(priceOf))
  return total > 0 && sum(rows.filter(t => soon.has(dayKey(t))).map(priceOf)) > total / 2
}

// ── The words ──

/** "Why November went ₱4,300 over your limits". */
export function whyTitle(w: WhyOver, now: Date = new Date()): string {
  return `Why ${monthLabel(w.month, now)} ${w.running ? 'is' : 'went'} ${plainMoney(w.over)} over ${
    w.than === 'limits' ? 'your limits' : 'usual'
  }`
}

/** Under the rows: when it went out, and what the rest of the month did. Null when there is nothing to add. */
export function whyFoot(w: WhyOver): string | null {
  const out: string[] = []
  if (w.afterPay) out.push(`Most of this went out within ${AFTER_PAY_DAYS} days of payday.`)
  if (w.rest <= -1)
    out.push(
      w.than === 'limits'
        ? `Your other limits had ${plainMoney(-w.rest)} left.`
        : `Everything else was ${plainMoney(-w.rest)} less than usual.`,
    )
  if (w.rest >= 1)
    out.push(
      w.than === 'limits'
        ? `Your other limits went ${plainMoney(w.rest)} over.`
        : `Everything else was ${plainMoney(w.rest)} more than usual.`,
    )
  return out.join(' ') || null
}
