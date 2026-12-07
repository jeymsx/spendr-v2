import { useMemo } from 'react'

import { foldLoanPayments, unfoldLoanPayment, interestCarried, isLoanPayment } from '@/features/accounts/lib/loans'
import { totalsOf } from '@/features/transactions/components/desktop/TxParts'
import { foldPlans, planFactor } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { txMatches } from '@/features/transactions/lib/search'
import { inDateRange } from '@/features/transactions/lib/shared'
import { txRowWords } from '@/features/transactions/lib/txRow'
import { dayLabel } from '@/features/transactions/lib/webTxTable'
import { txBase } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { isoToDateInput } from '@/shared/lib/txDate'
import { sortRows } from '@/shared/ui/desktop/DataTable'

import type { Filters, Row } from '@/features/transactions/lib/webTxTable'
import type { GroupRow } from '@/shared/ui/desktop/DataTable'
import type { Account, Category, Transaction } from '@/types'

interface TxTableRowsInput {
  txAll: Transaction[] | undefined
  categories: Category[] | undefined
  accounts: Account[] | undefined
  q: string
  filters: Filters
  sort: { key: string; dir: 'asc' | 'desc' }
}

/**
 * The ledger as the desktop table lists it: folded, filtered, sorted, and
 * headed by day when sorted by date, with the totals of what is left.
 */
export function useTxTableRows({ txAll, categories, accounts, q, filters, sort }: TxTableRowsInput) {
  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])
  const acctMap = useMemo(() => Object.fromEntries((accounts ?? []).map(a => [a.name, a])), [accounts])

  /* An installment plan as its purchase, once, its whole price - and its
     later payments, the card's, not listed (features/transactions/lib/installments). */
  const folded = useMemo(() => foldPlans(txAll ?? []), [txAll])

  const filtered = useMemo(() => {
    const cutoff = scheduledCutoff()
    const f = filters
    return folded.filter(tx => {
      // A charge dated ahead is committed, not spent: hidden unless searched for (as on the phone).
      if (!q && (tx.date ?? '') > cutoff) return false
      if (q && !txMatches(tx, q)) return false
      if (f.type !== 'all' && tx.type !== f.type) return false
      if (
        f.accounts.length &&
        !f.accounts.includes(tx.account as string) &&
        !f.accounts.includes(tx.fromAccount as string) &&
        !f.accounts.includes(tx.toAccount as string)
      )
        return false
      if (f.category && tx.category !== f.category) return false
      if (!inDateRange(tx, f.range, f.from, f.to)) return false
      return true
    })
  }, [folded, q, filters])

  // A loan payment as the one row it was; totals still read the halves.
  const shown = useMemo(() => foldLoanPayments(filtered), [filtered])
  const totals = useMemo(() => totalsOf(filtered), [filtered])

  const rows = useMemo(() => {
    const value =
      sort.key === 'date'
        ? (t: Row) => t.date
        : sort.key === 'amount'
          ? (t: Row) => Math.abs(txBase(unfoldLoanPayment(t))) * planFactor(t) + interestCarried(t)
          : sort.key === 'category'
            ? (t: Row) => (t.type === 'transfer' ? null : t.category || null)
            : sort.key === 'account'
              ? (t: Row) => t.account ?? t.fromAccount
              : (t: Row) => txRowWords(t, catMap[t.category as string]).title
    const sorted = sort.key === 'date' && sort.dir === 'desc' ? shown : sortRows(shown, value, sort.dir)
    if (sort.key !== 'date') return sorted
    // By date: a heading for each day, with what it spent and brought in.
    const out: Array<Row | GroupRow> = []
    let day = ''
    let head: GroupRow | null = null
    let dayRows: Row[] = []
    const close = () => {
      if (!head) return
      const t = totalsOf(dayRows.flatMap(r => (isLoanPayment(r) ? [unfoldLoanPayment(r)] : [r])))
      head.right = [t.spent ? `−${fmt(t.spent)}` : '', t.earned ? `+${fmt(t.earned)}` : ''].filter(Boolean).join('  ')
    }
    for (const t of sorted) {
      const k = isoToDateInput(t.date) || 'unknown'
      if (k !== day) {
        close()
        day = k
        head = { __group: true, key: k, label: dayLabel(k), right: '' }
        dayRows = []
        out.push(head)
      }
      dayRows.push(t)
      out.push(t)
    }
    close()
    return out
  }, [shown, sort, catMap])

  return { catMap, acctMap, folded, filtered, shown, totals, rows }
}
