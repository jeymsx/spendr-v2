import { isLoan } from '@/features/accounts/lib/accountMeta'
import { loanStatus } from '@/features/accounts/lib/loans'
import { FREQ_ORDER, FREQ_LABEL, toMonthlyAmount, parseDateLocal, daysUntil } from '@/features/recurring/lib/recurring'
import { isBillRecurring, isIncomeRecurring } from '@/features/recurring/lib/recurringWrite'
import { txBase } from '@/shared/lib/money/fxContext'
import { fmtCompact } from '@/shared/lib/money/money'
import { CATEGORY_FALLBACK } from '@/shared/lib/tones'

import type { Account, Category, Recurring as RecurringRow, Transaction } from '@/types'

/** A recurring row with its category attached, which is all a row needs of it. */
export type EnrichedRecurring = RecurringRow & { _cat: Category | null; _catColor: string }

/** A loan with a payment set, and where it stands (features/accounts/lib/loans loanStatus). */
export interface LoanDue {
  account: Account
  status: ReturnType<typeof loanStatus>
}

/**
 * @param {RecurringRow[] | undefined} allRec
 * @param {Category[] | undefined} categories
 */
export function enrichRecurring(
  allRec: RecurringRow[] | undefined,
  categories: Category[] | undefined,
): EnrichedRecurring[] {
  const catMap = Object.fromEntries((categories ?? []).map(c => [c.name, c]))
  return (allRec ?? []).map((r): EnrichedRecurring => ({
    ...r,
    // The category itself, not a pre-resolved glyph: CategoryGlyph needs the
    // name to look up an icon, and a bare emoji string has thrown that away.
    _cat: catMap[r.category as string] ?? null,
    _catColor: catMap[r.category as string]?.color ?? CATEGORY_FALLBACK,
  }))
}

/** A bill's amount in the ledger's own currency: $20 a month is not ₱20 of the total. */
const inBase = (r: RecurringRow) => txBase({ type: 'expense', amount: r.amount ?? 0, account: r.account ?? undefined })

/**
 * The monthly figure for a set of recurring rows, in the ledger's currency.
 *
 * @param {RecurringRow[]} rows
 */
export function monthlyTotal(rows: RecurringRow[]): number {
  return rows.reduce((s, r) => s + toMonthlyAmount(inBase(r), r.frequency), 0)
}

/**
 * Loans with a payment set and something still owed, soonest first.
 *
 * @param {Account[] | undefined} accounts
 * @param {Transaction[] | undefined} transactions
 */
export function loanDuesOf(accounts: Account[] | undefined, transactions: Transaction[] | undefined): LoanDue[] {
  return (accounts ?? [])
    .filter(isLoan)
    .map(a => ({ account: a, status: loanStatus(a, transactions ?? []) }))
    .filter(l => l.status.owed > 0.005 && l.status.next && l.status.nextDue)
    .sort((x, y) => x.status.nextDue!.getTime() - y.status.nextDue!.getTime())
}

/**
 * Active bills falling due in the next 30 days, soonest first.
 *
 * @param {EnrichedRecurring[]} active
 */
export function upcomingBills(active: EnrichedRecurring[]): EnrichedRecurring[] {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const limit = new Date(now)
  limit.setDate(now.getDate() + 30)
  return active
    .filter(r => {
      const d = parseDateLocal(r.nextDate)
      return d != null && d <= limit
    })
    .sort((a, b) => (a.nextDate ?? '').localeCompare(b.nextDate ?? ''))
}

/**
 * The three figures under the total.
 *
 * "Due now" is the same definition the home screen's badge uses - date
 * arrived, not yet posted - because two screens disagreeing about what needs
 * attention is worse than either number being slightly off.
 *
 * @param {EnrichedRecurring[]} activeBills
 * @param {EnrichedRecurring[]} active
 * @param {EnrichedRecurring[]} enriched
 */
export function billStats(
  activeBills: EnrichedRecurring[],
  active: EnrichedRecurring[],
  enriched: EnrichedRecurring[],
) {
  const dueNow = activeBills.filter(r => (daysUntil(r.nextDate) ?? 99) <= 0).length
  const thisWeek = activeBills.filter(r => {
    const n = daysUntil(r.nextDate)
    return n != null && n > 0 && n <= 7
  }).length
  return { dueNow, thisWeek, paused: enriched.length - active.length }
}

export type BillStats = ReturnType<typeof billStats>

/**
 * The All tab, grouped by how often each bill repeats.
 *
 * @param {EnrichedRecurring[]} enriched
 */
export function frequencyGroups(enriched: EnrichedRecurring[]) {
  return FREQ_ORDER.map(freq => ({
    freq,
    label: FREQ_LABEL[freq],
    items: enriched
      .filter(r => r.frequency === freq)
      // Paused sink to the bottom of their own group rather than being
      // hidden: they are still bills you own, just not running.
      .sort(
        (a, b) => (a.active === b.active ? 0 : a.active ? -1 : 1) || (a.nextDate ?? '').localeCompare(b.nextDate ?? ''),
      ),
  })).filter(g => g.items.length > 0)
}

export type FrequencyGroup = ReturnType<typeof frequencyGroups>[number]

/**
 * The figure beside a frequency group's heading.
 *
 * @param {EnrichedRecurring[]} items
 */
export function groupFigure(items: EnrichedRecurring[]): string {
  /* The group's bills, or - for a group of nothing but
     income, a payday on the cut-offs - what comes in. */
  const live = items.filter(r => r.active)
  const bills = live.filter(isBillRecurring).reduce((s, r) => s + inBase(r), 0)
  const inc = live.filter(isIncomeRecurring).reduce((s, r) => s + inBase(r), 0)
  return bills > 0 || inc <= 0 ? fmtCompact(bills) : `+${fmtCompact(inc)}`
}
