import type { Transaction } from '@/types'

/**
 * What counts as income and what counts as spending - one definition.
 *
 * ── Why this file exists ──
 *
 * Eighteen screens total up "what came in" and "what went out": Insights,
 * Home, the budget, the recap, the PDF, badges, challenges, notifications.
 * Each one used to write its own `type === 'expense'`. That was fine while
 * every expense row was a purchase, and it stops being fine the moment the app
 * writes a row that moves a balance WITHOUT being a purchase.
 *
 * Two such rows exist:
 *
 *   'correction'  You told an account its real balance. The difference is
 *                 written as an ordinary inflow or expense so the ledger still
 *                 explains the balance - but you didn't earn it or spend it.
 *   'value'       An investment's value moved. The market did that, not you.
 *
 * Both stay ordinary inflow/expense rows on purpose, for the reason
 * features/transactions/lib/txMoney.ts gives for refunds: every balance, trend, net-worth sweep, sync
 * mapper and trash path already handles those two types correctly, and a new
 * type would have to be taught to all of them - silently wrong wherever one
 * was missed. The meaning travels on `adjust` instead, and only the TOTALS
 * need to know about it. They ask here.
 *
 * Older corrections were written before `adjust` existed. They all carry the
 * description the app gave them, so that is matched too.
 */

/** The description the app writes on a balance correction. */
export const CORRECTION_DESC = 'Balance adjustment'
/** The description the app writes on an investment value update. */
export const VALUE_DESC = 'Value update'

/** A row, or any part of one: these read only its type, `adjust` and description,
 *  so a bare literal in a test fits as well as a whole Transaction. */
export type FlowRow = Partial<Transaction>

/**
 * True for a row the app wrote to move a balance, not money you earned or
 * spent. It still moves balances and net worth; it just isn't income or
 * spending.
 */
export function isAdjustment(tx?: FlowRow | null): boolean {
  if (!tx) return false
  if (tx.adjust) return true
  return tx.description === CORRECTION_DESC || tx.description === VALUE_DESC
}

/**
 * Spending: an expense row that is a real outflow. Refunds (negative expenses)
 * are included, so they net against what they refund, exactly as before.
 */
export function isSpend(tx?: FlowRow | null): boolean {
  return tx?.type === 'expense' && !isAdjustment(tx)
}

/**
 * Spending that a monthly limit is measured against: all of it, except what
 * belongs to a trip that was kept out of the limits (041, db/tags.ts). Every
 * screen that compares spending with a limit asks this one, so the Budget
 * page, Home, the alerts and Wrapped cannot disagree. Totals of what was spent
 * still ask isSpend: a trip is money spent.
 */
export function isLimitSpend(tx?: FlowRow | null): boolean {
  return isSpend(tx) && !tx?.outsideLimits
}

/**
 * Income: an inflow row that is money you actually received.
 */
export function isIncome(tx?: FlowRow | null): boolean {
  return tx?.type === 'inflow' && !isAdjustment(tx)
}

/**
 * Either of the above - a row that belongs in an income or spending total.
 */
export function isFlowRow(tx?: FlowRow | null): boolean {
  return isSpend(tx) || isIncome(tx)
}
