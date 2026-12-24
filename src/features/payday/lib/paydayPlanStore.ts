import db from '@/db/db'

import { isoDay } from './days'
import { PAYDAY_PLAN_KEY } from './paydayPlan'

import type { LeftToSpend } from './leftToSpend'
import type { PaydayPlan } from './paydayPlan'

/**
 * Keep the plan on screen as this payday's. Nothing is moved and nothing is
 * logged: it is only what left to spend goes by until the next payday, and
 * what the one after starts from.
 */
export async function savePaydayPlan(l: LeftToSpend, currency: string, now: Date = new Date()): Promise<PaydayPlan> {
  const at = now.toISOString()
  const { keep, savings, cards, lines } = l.answers
  const plan: PaydayPlan = {
    from: isoDay(l.period.from),
    until: isoDay(l.period.until),
    keep,
    savings,
    cards,
    lines,
    currency,
    madeAt: at,
  }
  await db.meta.put({ key: PAYDAY_PLAN_KEY, value: plan, updatedAt: at })
  return plan
}
