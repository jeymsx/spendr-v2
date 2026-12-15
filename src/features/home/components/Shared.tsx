import { budgetLevel, canHaveBudget } from '@/features/budget/lib/budgetLevels'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { allocateGoals } from '@/features/goals/lib/goals'
import { isBillRecurring, isTransferRecurring } from '@/features/recurring/lib/recurring'
import { isSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { readyCount } from '@/features/wishlist/lib/wishes'
import { IconBank, IconCard, IconPhone, IconWallet, IconWarning, IconBell } from '@/shared/components/Icons'
import { txBase } from '@/shared/lib/money/fxContext'
import { baseSymbol, fmtCompact } from '@/shared/lib/money/money'
import { isoToDateInput } from '@/shared/lib/txDate'

import type { RateTable } from '@/shared/lib/money/fx'
import type { Account, Debt, Goal, Recurring, Transaction, WishRow } from '@/types'

/** A budgeted category as the hint reads it: its limit in force and what is spent. */
export interface HintCategory {
  name: string
  type?: string
  budget: number
  spent: number
  icon?: string
  color?: string
}

/** The line under the greeting (getContextHint). */
export interface ContextHintValue {
  cat?: HintCategory
  Icon?: React.ComponentType<{ size?: number; className?: string }>
  text: string
}

// ── Formatters ─────────────────────────────────────────────────────────────────

export function fmtDate(dateStr: string | null | undefined) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const now = new Date()
  const yest = new Date(now)
  yest.setDate(now.getDate() - 1)
  if (d.toDateString() === now.toDateString()) return 'Today'
  if (d.toDateString() === yest.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

/**
 * A figure for a chip or a line of Home's prose: the shared compact form from
 * a thousand up ("₱1.5K", "₱2.5M", "₱1.2B"), the whole figure below it
 * ("₱940"). The template chips and the "spent today" hint each wrote their
 * own, which stopped at K - a million read "₱1000.0K" - and the chips put the
 * ledger's mark on a template in another currency.
 *
 * @param v
 * @param code  the amount's currency; the base if omitted
 */
export function shortAmount(v: number, code?: string) {
  const n = Number.isFinite(v) ? v : 0
  if (Math.abs(n) >= 1000) return fmtCompact(n, code)
  const whole = Math.round(Math.abs(n))
  return (n < 0 && whole ? '−' : '') + baseSymbol(code) + whole
}

export function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

/**
 * The line under the greeting: {cat?, Icon?, text}.
 *
 * It used to return one string with the glyph interpolated into it, which is
 * why the home screen's first line of type carried a raw U+26A0 and U+1F514 -
 * OS-font emoji sitting directly under a drawn settings icon.
 *
 * A shape rather than a string, because a component cannot be interpolated
 * into a template literal. The budget cases pass the CATEGORY, so the line
 * renders whatever that category renders as everywhere else; the rest pass an
 * icon directly.
 *
 * @param txAll
 * @param budgetCategories  each with `spent` and `budget`,
 *   where `budget` is the limit IN FORCE this month - what was set plus what
 *   rollover carried in (features/budget/lib/rollover effectiveLimit), as the Budget page
 *   shows it. The greeting used to read the bare limit, so a category with a
 *   carried-in allowance was "over budget" here and comfortably within it there.
 * @param upcomingRecurring
 */
export function getContextHint(
  txAll: Transaction[] | null | undefined,
  budgetCategories: HintCategory[] | null | undefined,
  upcomingRecurring: Array<Pick<Recurring, 'name' | 'nextDate' | 'type' | 'toAccount'>> | null | undefined,
): ContextHintValue {
  const _d = new Date()
  const today = `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`
  const dow = new Date().getDay() // 0=Sun, 6=Sat

  /* Budget warnings take top priority. Spending only - an inflow category's
     stray budget is not a limit - and "near" is the shared 80%, the same line
     as the meter, the Budget page and the bell (features/budget/lib/budgetLevels.ts). */
  const limited = (budgetCategories ?? []).filter(canHaveBudget)
  const overBudget = limited.find(c => budgetLevel(c.spent, c.budget) === 'over')
  if (overBudget) return { cat: overBudget, Icon: IconWarning, text: `Over budget on ${overBudget.name.toLowerCase()}` }

  const nearBudget = limited.find(c => budgetLevel(c.spent, c.budget) === 'near')
  if (nearBudget)
    return { cat: nearBudget, Icon: IconWarning, text: `${nearBudget.name.toLowerCase()} budget almost full` }

  // Overdue bills first, then ones due today or tomorrow. The previous check
  // was `diff <= 1`, which is also true for anything long overdue — so a bill
  // three weeks late still read "due today".
  // Bills only: a salary is not "due", and never "overdue".
  const bills = (upcomingRecurring ?? []).filter(r => r.nextDate && r.type !== 'inflow')
  const daysAway = (r: Pick<Recurring, 'nextDate'>) => {
    const [y, mo, d] = String(r.nextDate).slice(0, 10).split('-').map(Number)
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    return Math.round((new Date(y, mo - 1, d).getTime() - start.getTime()) / 864e5)
  }
  /* A transfer is not "overdue" - nobody is owed - it is money still to
     move, and it says where. */
  const moving = bills.find(r => isTransferRecurring(r) && daysAway(r) <= 0)
  const overdue = bills.find(r => isBillRecurring(r) && daysAway(r) < 0)
  if (overdue) return { Icon: IconWarning, text: `${overdue.name} is overdue` }
  if (moving) return { Icon: IconBell, text: `Move money to ${moving.toAccount ?? moving.name} today` }
  const urgentBill = bills.find(r => isBillRecurring(r) && daysAway(r) <= 1)
  if (urgentBill)
    return { Icon: IconBell, text: `${urgentBill.name} due ${daysAway(urgentBill) === 0 ? 'today' : 'tomorrow'}` }

  // Today's spending
  const todayTotal = spendingRows(txAll ?? [])
    .filter(t => isSpend(t) && isoToDateInput(t.date) === today)
    .reduce((s, t) => s + txBase(t), 0)
  if (todayTotal > 0) return { text: `${shortAmount(todayTotal)} spent today` }

  // Day-of-week fallbacks
  if (dow === 1) return { text: 'New week, fresh start' }
  if (dow === 5) return { text: 'Almost the weekend' }
  if (dow === 0 || dow === 6) return { text: 'Enjoy your day off' }
  return { text: 'No spending yet today' }
}

export interface ContextHintProps {
  hint: ContextHintValue | null | undefined
}

export function ContextHint({ hint }: ContextHintProps) {
  const { cat, Icon, text }: Partial<ContextHintValue> = hint ?? {}
  return (
    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-1">
      {/* The budget cases carry the CATEGORY, so this line shows the same icon
          the Budget page and every transaction row show for it. It used to
          pass the raw emoji straight through, which left the first line of
          type on the home screen disagreeing with the rest of the app about
          what Food looks like. CategoryGlyph still falls back to the emoji for
          a category with no mapped icon. */}
      {cat ? (
        <CategoryGlyph cat={cat} size={13} className="shrink-0" />
      ) : Icon ? (
        <Icon size={12} className="shrink-0" />
      ) : null}
      <span className="truncate">{text}</span>
    </p>
  )
}

// ── Account type meta ──────────────────────────────────────────────────────────

export const ACCOUNT_ICON: Record<string, { icon: React.ReactNode; label: string }> = {
  cash: { icon: <IconWallet />, label: 'Cash' },
  savings: { icon: <IconBank />, label: 'Savings' },
  credit: { icon: <IconCard />, label: 'Credit' },
  ewallet: { icon: <IconPhone />, label: 'E-wallet' },
  bank: { icon: <IconBank />, label: 'Bank' },
  investment: { icon: <IconBank />, label: 'Investment' },
  loan: { icon: <IconBank />, label: 'Loan' },
}

// ── Date helpers ───────────────────────────────────────────────────────────────

export function monthPrefix() {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`
}

// ── Quick-action badges ──────────────────────────────────────────────────────

/**
 * How many days ahead a badge starts warning.
 *
 * Seven, because that is what the rest of the app already means by "soon":
 * `dueStatus()` in features/recurring/lib/recurring tones 1-7 days amber, and the Debts page
 * has a "Due this week" stat counting exactly this window.
 *
 * It used to be zero - overdue and due-today only - which made the badge mean
 * "late" while every other surface was already warning in amber a week out.
 * A bill you could see flagged on the Bills page had no dot on the home
 * screen until the morning it was due, which is the day it is least useful.
 */
export const DUE_SOON_DAYS = 7

/**
 * The three numbers on the quick-action row.
 *
 *   Bills  - an active bill due within the window, or already past it.
 *   Debts  - one with money still owed, due within the window or past it.
 *   Goals  - a goal whose target the real balance has already reached.
 *            Archiving or spending it clears it, and until you do, money is
 *            sitting there having quietly finished its job.
 *
 * Pure, and takes `today`, so the badge that told a user their debt was
 * invisible the day before it was due can be tested rather than reasoned
 * about. One boundary is computed for all three, so two badges cannot
 * disagree about what "today" is if the clock ticks over mid-render.
 *
 * @param input.wishes  the wishlist: the ones whose wait is over count
 * @param input.base   the ledger's currency, for goals funded by a
 *   foreign account. Omitted, no conversion happens - see allocateGoals.
 */
export function quickActionCounts({
  recurring = [],
  debts = [],
  goals = [],
  accounts = [],
  wishes = [],
  today = new Date(),
  base = '',
  rates = null,
}: {
  recurring?: Array<Partial<Recurring>>
  debts?: Array<Partial<Debt>>
  goals?: Goal[]
  accounts?: Account[]
  wishes?: WishRow[]
  today?: Date
  base?: string
  rates?: RateTable | null
} = {}): { bills: number; debts: number; goals: number; wishes: number } {
  const start = new Date(today)
  start.setHours(0, 0, 0, 0)
  const horizon = new Date(start)
  horizon.setDate(start.getDate() + DUE_SOON_DAYS)

  /** Due inside the window, or already past it. */
  const dueSoon = (iso: string | null | undefined) => {
    if (!iso) return false
    const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`)
    return !Number.isNaN(d.getTime()) && d <= horizon
  }

  /* A bill due soon or late. Income only once its day has passed without
     being marked received - that is something to do; a payday coming up in
     five days is not. */
  const passed = (iso: string | undefined) => {
    if (!iso) return false
    const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`)
    return !Number.isNaN(d.getTime()) && d < start
  }
  const bills = recurring.filter(
    r => r.active && (r.type === 'inflow' ? passed(r.nextDate) : dueSoon(r.nextDate)),
  ).length

  const debtCount = debts.filter(
    d => Math.max(0, (d.amount ?? 0) - (d.amountPaid ?? 0)) > 0 && dueSoon(d.dueDate),
  ).length

  const alloc = allocateGoals({ goals, accounts, base, rates })

  return {
    bills,
    debts: debtCount,
    goals: alloc.active.filter(g => g.complete).length,
    wishes: readyCount(wishes, today),
  }
}
