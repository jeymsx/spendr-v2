import { txBase } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { isoToDateInput } from '@/shared/lib/txDate'

import { isIncome, isSpend } from './flows'
import { planFactor } from './installments'

import type { PlanTx } from './installments'

/** What a set of rows spent and brought in, in the ledger's currency. */
export interface RowTotals {
  spent: number
  earned: number
  net: number
}

/**
 * Spent and came in, in the ledger's currency. An installment plan's row
 * counts at its whole price, which is the figure the row shows.
 */
export function totalsOf(rows: PlanTx[]): RowTotals {
  let spent = 0
  let earned = 0
  for (const t of rows) {
    if (isSpend(t)) spent += txBase(t) * planFactor(t)
    else if (isIncome(t)) earned += txBase(t)
  }
  return { spent, earned, net: earned - spent }
}

/**
 * Each day's totals, by its 'YYYY-MM-DD' in the reader's own zone.
 *
 * Hand it every row the filters leave rather than the ones drawn so far: the
 * list draws fifty at a time, and the day the fifty ends on would show half
 * of itself until the next page came in.
 */
export function totalsByDay(rows: PlanTx[]): Map<string, RowTotals> {
  const days = new Map<string, PlanTx[]>()
  for (const t of rows) {
    const key = isoToDateInput(t.date) || 'unknown'
    const day = days.get(key)
    if (day) day.push(t)
    else days.set(key, [t])
  }
  return new Map([...days].map(([key, day]) => [key, totalsOf(day)]))
}

/** Under half a centavo is nothing: what adding decimals leaves behind. */
const some = (n: number) => Math.abs(n) >= 0.005

/**
 * What a day's heading says at its end: "−₱850.00", "+₱25,000.00", or both.
 *
 * Empty for a day that only moved money between your own accounts, which
 * neither spent nor earned. A refund bigger than the day's spending came back
 * rather than went out, so it reads as money in.
 */
export function dayTotalWords(t: RowTotals | null | undefined): { out: string; in: string } {
  const spent = t?.spent ?? 0
  const back = spent < 0 ? -spent : 0
  const earned = (t?.earned ?? 0) + back
  return { out: spent > 0 && some(spent) ? `−${fmt(spent)}` : '', in: some(earned) ? `+${fmt(earned)}` : '' }
}
