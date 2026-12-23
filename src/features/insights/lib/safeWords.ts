import { dayName } from '@/shared/lib/dayWords'

import type { BudgetDay } from '@/features/budget/lib/budgetDay'

/** The parts of the forecast Safe to spend is read from. */
interface SafeReading {
  safeToSpend: number
  safePerDay: number | null
  safeUntil: Date | null
}

/**
 * Safe to spend, as every screen says it: Home, Insights and the Forecast
 * page, on the phone and on a computer.
 *
 * A day's worth when there is a usual day to go by ("₱664.00 a day"), and the
 * whole amount for a ledger too new to have one.
 */
export function safeFigure(f: SafeReading): { value: number; unit: string } {
  return f.safePerDay == null ? { value: f.safeToSpend, unit: '' } : { value: f.safePerDay, unit: 'a day' }
}

/** Safe to spend once the budget has had its say. */
export interface ToSpend {
  value: number
  unit: string
  /** Which of the two it is: what the money allows, or what the budget leaves. */
  from: 'money' | 'budget'
  /** The line under it: how far it looks, and that it is the budget's when it is. */
  line: string
  /** What the money allows a day, when the budget leaves less. */
  money: number | null
}

/**
 * Safe to spend as a person means it: the lower of what the money allows and
 * what the budget leaves, a day.
 *
 * Budget said ₱500 a day and Home said ₱1,000, and both were right about
 * their own half. Nobody should have to work out which one to believe, so the
 * tighter one is the figure and its line says where it comes from.
 *
 * The budget only counts when most of the spending is under a limit
 * (BudgetDay.covers), and only against a daily figure: a ledger too new to have
 * a usual day has a whole amount, which is not the same kind of number.
 */
export function toSpend(f: SafeReading, budget: BudgetDay | null): ToSpend {
  const money = safeFigure(f)
  if (!money.unit || !budget?.covers || budget.perDay >= money.value)
    return { ...money, from: 'money', line: safeUntilWords(f), money: null }
  return {
    value: budget.perDay,
    unit: money.unit,
    from: 'budget',
    line:
      budget.left > 0
        ? `Left in your budget until ${budget.until.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}`
        : `Your ${budget.until.toLocaleDateString('en-PH', { month: 'long' })} budget is used up`,
    money: money.value,
  }
}

/** How far it looks: "Until payday, Dec 29", or two weeks with no payday to look to. */
export function safeUntilWords(f: SafeReading): string {
  if (!f.safeUntil) return 'For the next 2 weeks'
  const day = dayName(f.safeUntil)
  return `Until payday, ${day === 'Tomorrow' || day === 'Today' ? day.toLowerCase() : day}`
}
