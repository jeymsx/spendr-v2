import db from '../db/db'
import { planLimitSave } from './rollover'
import { monthKeyOf } from './recap'
import { nextRank } from './goals'
import { YEAR_PLAN_KEY, readYearPlan } from './yearPlan'

export { YEAR_PLAN_KEY, readYearPlan }

/**
 * Where a taken game plan is kept, and what taking it writes.
 *
 * The plan is one object in meta, synced through user_preferences.year_plan
 * (038) like the Trend chart's settings, and carried by backups, so the
 * phone and the laptop show the same plan and every month of the new year
 * can say how it is going. Before 038 has run, sync leaves the column out
 * (OPTIONAL_COLS) and the plan stays on the device that took it.
 *
 * What a move writes is ordinary data that already syncs: a category's
 * budget, a goal. The plan only remembers which moves were taken.
 *
 * @typedef {import('./yearPlan').PlanMove & {on: boolean, goalId?: number|null}} StoredMove
 *
 * @typedef {object} YearPlan
 * @property {number} year        the year the plan is for (2027)
 * @property {StoredMove[]} moves
 * @property {string} acceptedAt
 */

/**
 * Take the plan: write what each move that is on sets up, then keep the plan.
 *
 * @param {object} input
 * @param {number} input.year                the year the plan is for
 * @param {Array<import('./yearPlan').PlanMove & {on: boolean}>} input.moves
 * @param {boolean} [input.globalRollover]
 * @param {Date} [input.now]
 * @returns {Promise<YearPlan>}
 */
export async function takeYearPlan({ year, moves, globalRollover = false, now = new Date() }) {
  const at = now.toISOString()
  const [categories, goals] = await Promise.all([db.categories.toArray(), db.goals.toArray()])
  /** @type {StoredMove[]} */
  const stored = []

  await db.transaction('rw', db.categories, db.goals, async () => {
    for (const m of moves) {
      if (!m.on) { stored.push({ ...m, on: false }); continue }
      if (m.kind === 'cap' && m.category && m.limit) {
        const cat = categories.find(c => c.name === m.category)
        if (cat) {
          // The same write the Budget page makes, so rollover and its start month stay right.
          const plan = planLimitSave({ categories: [cat], budgets: { [String(cat.id)]: m.limit }, carry: {}, globalDefault: globalRollover, month: monthKeyOf(now) })
          for (const { id, patch } of plan) await db.categories.update(id, { ...patch, updatedAt: at })
        }
        stored.push({ ...m, on: true })
      } else if ((m.kind === 'fund' || m.kind === 'save') && m.monthly) {
        const target = m.kind === 'fund' ? (m.target ?? m.monthly * 12) : m.monthly * 12
        const goalId = /** @type {number} */ (await db.goals.add({
          name: m.goalName ?? 'Kept',
          icon: m.kind === 'fund' ? '🎁' : '🪙',
          target,
          accounts: [],
          targetDate: `${year}-12-01`,
          priority: nextRank(goals),
          createdAt: at,
          updatedAt: at,
          archivedAt: null,
          synced: 0,
        }))
        stored.push({ ...m, on: true, goalId })
      } else {
        stored.push({ ...m, on: true })
      }
    }
  })

  /** @type {YearPlan} */
  const plan = { year, moves: stored, acceptedAt: at }
  await db.meta.put({ key: YEAR_PLAN_KEY, value: plan, updatedAt: at })
  return plan
}

/** The plan as it is kept, or null. */
export async function loadYearPlan() {
  return readYearPlan((await db.meta.get(YEAR_PLAN_KEY))?.value)
}
