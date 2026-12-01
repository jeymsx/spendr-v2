import { roundMoney } from './currency'

/**
 * Next year's game plan: three moves, picked from this year's own numbers.
 *
 * ── Rules, not a model ──
 *
 * Every candidate move is a rule with a reason in pesos. Each is scored by
 * what it is worth over a year times how sure the numbers are that it is
 * real - a category that grew for six months is surer than one big month -
 * and the three best show, one of each kind at most. Every move says why in
 * the person's own figures, so nothing here is advice from nowhere; it is
 * the year, read back with a suggestion attached.
 *
 * ── What a move does when it is taken ──
 *
 *   cap      sets that category's monthly budget
 *   fund     starts a goal for the heavy month, to fill a little every month
 *   repeats  nothing written: the charges are listed to look at
 *   save     starts a goal to keep a set amount each month
 *
 * The plan is stored (lib/yearPlanStore.js) so each month of the new year
 * can say how it is going (planProgress).
 *
 * @typedef {'cap'|'fund'|'repeats'|'save'} MoveKind
 *
 * @typedef {object} PlanMove
 * @property {MoveKind} kind
 * @property {string} title
 * @property {string} why
 * @property {number} worth        pesos a year, for the line under it and the score
 * @property {string} worthLabel
 * @property {string} art          a glass picture
 * @property {string} [category]   cap: which category
 * @property {number} [limit]      cap: the monthly budget
 * @property {number} [monthly]    fund, save: the amount a month
 * @property {number} [target]     fund: the goal's total
 * @property {string} [goalName]
 * @property {Array<{label: string, usual: number}>} [charges]  repeats
 */

/** The meta key a taken plan is kept under (lib/yearPlanStore.js). */
export const YEAR_PLAN_KEY = 'yearPlan'

const KINDS = ['cap', 'fund', 'repeats', 'save']

/**
 * A stored plan, checked on the way in: a row from a newer version, or
 * written by hand, cannot break the monthly Wrapped.
 *
 * @param {unknown} value
 * @returns {import('./yearPlanStore').YearPlan|null}
 */
export function readYearPlan(value) {
  const v = /** @type {Record<string, any>} */ (value && typeof value === 'object' ? value : {})
  if (!Number.isInteger(v.year) || !Array.isArray(v.moves)) return null
  const moves = v.moves
    .filter((/** @type {any} */ m) => m && KINDS.includes(m.kind) && typeof m.title === 'string')
    .slice(0, 3)
    .map((/** @type {any} */ m) => ({ ...m, on: m.on !== false }))
  return { year: v.year, moves, acceptedAt: String(v.acceptedAt ?? '') }
}

/** Down to a round figure people would choose themselves. @param {number} v @param {number} step */
const roundDown = (v, step) => Math.floor(v / step) * step
/** @param {number} v @param {number} step */
const roundUp = (v, step) => Math.ceil(v / step) * step

/**
 * The candidates, scored, best first. Exported for the tests; the story uses
 * gamePlan.
 *
 * @param {import('./yearRecap').YearRecap} y
 * @param {(v: number) => string} fmt
 * @param {{budgets?: Record<string, number>}} [opts]  categories' current monthly budgets, by name
 * @returns {Array<PlanMove & {score: number}>}
 */
export function planCandidates(y, fmt, { budgets = {} } = {}) {
  const money = (/** @type {number} */ v) => roundMoney(v, 'PHP')
  const out = /** @type {Array<PlanMove & {score: number}>} */ ([])
  const next = y.year + 1
  const activeIdx = y.months.map((m, i) => (m.active ? i : -1)).filter(i => i >= 0)

  // ── Cap a category that kept growing ──
  for (const c of y.categories.slice(0, 5)) {
    const vals = activeIdx.map(i => c.byMonth[i])
    if (vals.length < 4) continue
    const usual = [...vals].sort((a, b) => a - b)[Math.floor(vals.length / 2)]
    const firstHalf = activeIdx.filter(i => i < 6).map(i => c.byMonth[i])
    const secondHalf = activeIdx.filter(i => i >= 6).map(i => c.byMonth[i])
    if (firstHalf.length < 2 || secondHalf.length < 2) continue
    const a = firstHalf.reduce((s, v) => s + v, 0) / firstHalf.length
    const b = secondHalf.reduce((s, v) => s + v, 0) / secondHalf.length
    const growth = a > 0 ? b / a - 1 : 0
    if (growth < 0.1 || usual < 1000) continue
    const limit = roundDown(usual * 0.92, usual >= 5000 ? 500 : 100)
    // Already budgeted at or under that, and it is working: nothing to add.
    if (budgets[c.name] > 0 && budgets[c.name] <= limit) continue
    const worth = money((b - limit) * 12)
    if (!(worth > 0)) continue
    out.push({
      kind: 'cap', category: c.name, limit, art: 'target',
      title: `Keep ${c.name} under ${fmt(limit)} a month`,
      why: `A usual month ran ${fmt(usual)}, and it grew ${Math.round(growth * 100)}% after June.`,
      worth, worthLabel: `About ${fmt(roundDown(worth, 100))} a year`,
      score: worth * 0.8,
    })
  }

  // ── Look again at what repeats ──
  const charges = y.repeats.slice(0, 8)
  if (charges.length >= 3) {
    const total = money(charges.reduce((s, c) => s + c.yearly, 0))
    const names = charges.slice(0, 2).map(c => c.label).join(', ')
    out.push({
      kind: 'repeats', art: 'repeat',
      charges: charges.map(c => ({ label: c.label, usual: c.usual })),
      title: `Look again at ${charges.length} repeat charges`,
      why: `${names} and ${charges.length - 2} more came to ${fmt(total)} this year.`,
      worth: total, worthLabel: `Up to ${fmt(total)} a year`,
      // People keep most of what they review; a third is a fair guess at what goes.
      score: total * 0.35,
    })
  }

  // ── Fill a fund for the heavy month ──
  if (y.peak && y.activeMonths >= 6 && y.usualMonth > 0 && y.peak.spent >= y.usualMonth * 1.3) {
    const extra = money(y.peak.spent - y.usualMonth)
    const monthly = roundUp(extra / 12, 100)
    out.push({
      kind: 'fund', art: 'piggy',
      monthly, target: roundUp(extra, 100), goalName: `${y.peak.label} fund`,
      title: `Put ${fmt(monthly)} aside a month for ${y.peak.label}`,
      why: `${y.peak.label} ran ${fmt(extra)} over a usual month.`,
      worth: extra, worthLabel: `A calmer ${y.peak.label}`,
      score: extra * 0.7,
    })
  }

  // ── Keep a little more ──
  if (y.income > 0 && (y.savingsRate ?? 0) < 0.2 && y.activeMonths >= 3) {
    const perMonthIncome = y.income / y.activeMonths
    const monthly = roundUp(perMonthIncome * 0.05, 100)
    out.push({
      kind: 'save', art: 'seedling',
      monthly, goalName: `Kept in ${next}`,
      title: `Keep ${fmt(monthly)} more each month`,
      why: `You kept ${Math.round(Math.max(0, y.savingsRate ?? 0) * 100)}% of what came in. Five points more is ${fmt(monthly)} a month.`,
      worth: money(monthly * 12), worthLabel: `${fmt(monthly * 12)} by next December`,
      score: monthly * 12 * 0.5,
    })
  }

  return out.sort((a, b) => b.score - a.score)
}

/**
 * The plan: the three best moves, one of each kind.
 *
 * @param {import('./yearRecap').YearRecap} y
 * @param {(v: number) => string} fmt
 * @param {{budgets?: Record<string, number>}} [opts]
 * @returns {PlanMove[]}
 */
export function gamePlan(y, fmt, opts) {
  const seen = new Set()
  /** @type {PlanMove[]} */
  const out = []
  for (const m of planCandidates(y, fmt, opts)) {
    if (seen.has(m.kind)) continue
    seen.add(m.kind)
    const { score: _score, ...move } = m
    out.push(move)
    if (out.length === 3) break
  }
  return out
}

/**
 * How a taken plan is doing in one month of the new year, for the slide that
 * ends that month's Wrapped.
 *
 *   cap      on track when the category stayed at or under its limit
 *   fund     on track when the month kept at least the amount to set aside -
 *   save     goals are filled from what is left, not by a transfer, so what
 *            the month kept is the honest measure
 *   repeats  nothing to measure: it stays a reminder to look
 *
 * @param {Array<PlanMove & {on?: boolean}>} moves   the stored plan
 * @param {{categories: Array<{name: string, amount: number}>, net: number}} month   that month's recap
 * @param {(v: number) => string} fmt
 * @returns {Array<{kind: MoveKind, title: string, ok: boolean|null, detail: string}>}
 */
export function planProgress(moves, month, fmt) {
  return moves.filter(m => m.on !== false).map(m => {
    if (m.kind === 'cap') {
      const spent = month.categories.find(c => c.name === m.category)?.amount ?? 0
      const limit = m.limit ?? 0
      const ok = spent <= limit
      return { kind: m.kind, title: m.title, ok, detail: ok ? `${fmt(spent)} spent, ${fmt(limit - spent)} to spare` : `${fmt(spent)} spent, ${fmt(spent - limit)} over` }
    }
    if (m.kind === 'fund' || m.kind === 'save') {
      const need = m.monthly ?? 0
      const kept = Math.max(0, month.net)
      const ok = kept >= need
      return { kind: m.kind, title: m.title, ok, detail: ok ? `Kept ${fmt(kept)}, enough for ${fmt(need)}` : `Kept ${fmt(kept)} of ${fmt(need)}` }
    }
    return { kind: m.kind, title: m.title, ok: /** @type {boolean|null} */ (null), detail: 'A reminder to look again' }
  })
}
