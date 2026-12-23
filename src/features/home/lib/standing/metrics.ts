import { BUDGET_NEAR_AT, isBudgeted } from '@/features/budget/lib/budgetLevels'

import { daysBetween, num } from './format'

import type { BillFact, MonthFact, StandingFacts } from './facts'

/**
 * What the facts add up to: the pace of the month, what is left, what is
 * close to full, what is due soon. Worked out once, so the level of the note
 * (level.ts) and every sentence (sentences.ts) read the same figures and
 * cannot disagree about whether the month is running warm.
 *
 * Pure and total: any facts, however thin or odd, give metrics - with null
 * for anything there was not enough to say.
 */

/** A budgeted category against its limit. */
export interface CatRatio {
  name: string
  budget: number
  spent: number
  ratio: number
}

export interface Metrics {
  day: number
  days: number
  /** Counting today, as Budget does. */
  daysLeft: number
  /** How much of the month has gone, 0-100. */
  elapsedPct: number
  spent: number
  earned: number
  /** Earned less spent. */
  net: number
  spentToday: number
  hasBudget: boolean
  budgetTotal: number
  /** Of the budgeted categories. */
  budgetSpent: number
  /** What the budget has left; negative when it is past. */
  remaining: number
  usedPct: number
  /** What can be spent a day for the rest of the month. */
  allowance: number | null
  /** The one category that is already done and is most of the month's spending. */
  anchor: { name: string; spent: number; budget: number } | null
  /** The budget's used share, leaving the anchor out. */
  flexUsedPct: number | null
  /** Points ahead (+) or behind (-) the month, once there are days enough to say. */
  paceGap: number | null
  /** How far under the pace the budget is, in money, when it is. */
  cushion: number | null
  /** Spending against the same days last month, in per cent. */
  vsPrev: number | null
  /** At or over their limit, worst first. */
  fullCats: CatRatio[]
  /** The closest to full that is not. */
  closeCat: CatRatio | null
  /** Due in the next two weeks. */
  bills: BillFact[]
  billsTotal: number
  /** The first thing due within three days, or overdue. */
  dueSoon: BillFact | null
  /** Days to the next pay. */
  payIn: number | null
  payToday: boolean
  /** The first days of the month. */
  monthStart: boolean
  /** The last days of it. */
  monthEnd: boolean
}

const BILL_DAYS = 14

export function metricsOf(f: StandingFacts): Metrics {
  // Any part of the facts may be missing (facts.ts), the month included.
  const mo: Partial<MonthFact> = f.month ?? {}
  const now = f.now
  const days = Math.max(1, Math.round(num(mo.days, 30)))
  const day = Math.min(days, Math.max(1, Math.round(num(mo.day, 1))))
  const daysLeft = days - day + 1
  const elapsedPct = (day / days) * 100
  const spent = Math.max(0, num(mo.spent))
  const earned = Math.max(0, num(mo.earned))

  // ── The budget ──
  // Budgeted categories only (features/budget/lib/budgetLevels.ts): an expense category with a limit.
  const rows = (f.budget?.rows ?? [])
    .filter(isBudgeted)
    .map(r => ({ name: r.name, budget: num(r.budget), spent: Math.max(0, num(r.spent)), fixed: !!r.fixed, forBill: !!r.forBill }))
  const budgetTotal = rows.reduce((t, r) => t + r.budget, 0)
  const hasBudget = budgetTotal > 0
  const budgetSpent = rows.reduce((t, r) => t + r.spent, 0)
  const remaining = budgetTotal - budgetSpent
  const usedPct = hasBudget ? (budgetSpent / budgetTotal) * 100 : 0
  const allowance = hasBudget && remaining > 0 ? remaining / daysLeft : null

  /* The category that is already done and is most of what has gone: rent, paid
     on the 1st. Leave it out and the rest of the month's pace is honest -
     with it in, 48% used on day 7 reads as alarm when it is one bill. */
  let anchor: Metrics['anchor'] = null
  let flexUsedPct: number | null = null
  if (hasBudget && day <= 20) {
    const done = rows
      .filter(r => r.spent > 0 && (r.fixed || r.spent >= r.budget * 0.9) && r.spent >= budgetSpent * 0.4)
      .sort((a, b) => b.spent - a.spent)[0]
    if (done && budgetTotal - done.budget > 0) {
      anchor = { name: done.name, spent: done.spent, budget: done.budget }
      flexUsedPct = ((budgetSpent - done.spent) / (budgetTotal - done.budget)) * 100
    }
  }

  // A pace over the first two days is one purchase; say nothing until there is more.
  const paceGap = hasBudget && day >= 3 ? (flexUsedPct ?? usedPct) - elapsedPct : null
  const cushion =
    hasBudget && paceGap != null && paceGap < 0
      ? (-paceGap / 100) * (anchor ? budgetTotal - anchor.budget : budgetTotal)
      : null

  const prev = mo.prevSpent
  const vsPrev = typeof prev === 'number' && prev > 0 && day >= 4 ? ((spent - prev) / prev) * 100 : null

  const ratioRows = rows.map(r => ({ ...r, ratio: r.spent / r.budget }))
  /* Over its limit is news. Exactly at it is the budget working - rent
     reaching its limit on the 1st - and is not. */
  const fullCats = ratioRows.filter(r => Math.round(r.spent - r.budget) > 0).sort((a, b) => b.ratio - a.ratio)
  /* "Close" is the app's one near-the-limit line (features/budget/lib/budgetLevels.ts), so the
     note calls a category close exactly when the meter and the bell do - it
     had its own 0.75 and spoke up on a category every other screen called calm. */
  const closeCat =
    ratioRows
      .filter(r => r.ratio >= BUDGET_NEAR_AT && r.ratio < 1 && !r.forBill && r.name !== anchor?.name)
      .sort((a, b) => b.ratio - a.ratio)[0] ?? null

  // ── What is coming ──
  const plan = f.plan
  const bills = (plan?.bills ?? []).filter(b => b.overdue || daysBetween(now, b.date) <= BILL_DAYS)
  const billsTotal = bills.reduce((t, b) => t + Math.abs(num(b.amount)), 0)
  const dueSoon = bills.find(b => b.overdue || daysBetween(now, b.date) <= 3) ?? null
  const payIn = plan?.payDate ? daysBetween(now, plan.payDate) : null
  const payToday = payIn === 0

  return {
    day,
    days,
    daysLeft,
    elapsedPct,
    spent,
    earned,
    net: earned - spent,
    spentToday: Math.max(0, num(mo.spentToday)),
    hasBudget,
    budgetTotal,
    budgetSpent,
    remaining,
    usedPct,
    allowance,
    anchor,
    flexUsedPct,
    paceGap,
    cushion,
    vsPrev,
    fullCats,
    closeCat,
    bills,
    billsTotal,
    dueSoon,
    payIn,
    payToday,
    monthStart: day <= 3,
    monthEnd: daysLeft <= 3,
  }
}
