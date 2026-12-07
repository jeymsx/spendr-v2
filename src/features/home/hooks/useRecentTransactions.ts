import { useMemo } from 'react'

import { foldLoanPayments } from '@/features/accounts/lib/loans'
import { foldPlans } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { useRowMotion } from '@/shared/ui/Presence'

import type { Transaction } from '@/types'

/**
 * Home's Recent list, and how its rows arrive and leave.
 * @param txAll Every transaction, or undefined while they load.
 * @param layout Which Home is asking: the desktop's column has room for more.
 */
export default function useRecentTransactions(txAll: Transaction[] | undefined, layout: 'phone' | 'desktop') {
  // Scheduled installments are deliberately excluded here but NOT from
  // Dashboard's creditStmtMap — what you owe includes them, what you've spent doesn't.
  // Without this they'd sort to the top of Recent and sit there for months.
  const recentTx = useMemo(() => {
    const cutoff = scheduledCutoff()
    // A loan payment is one of the five, not two (features/accounts/lib/loans.ts).
    // An installment plan as its purchase, once (features/transactions/lib/installments).
    return (
      foldLoanPayments(
        foldPlans(
          (txAll || [])
            .filter(t => (t.date ?? '') <= cutoff)
            .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
          txAll || [],
        ),
      )
        // Five. Ten was half a screen of scrolling for a list whose whole job
        // is "does anything here look wrong", and "See all" is right there. A
        // desktop column has the height for eight.
        .slice(0, layout === 'desktop' ? 8 : 5)
    )
  }, [txAll, layout])

  /* Rows that arrive and leave - see shared/ui/Presence.tsx. The scope is
     shared with Transactions: a row seen arriving here has been seen, and
     does not arrive again there. Above the skeleton's early return, as hooks
     have to be. */
  const allTxIds = useMemo(() => (txAll ?? []).map(t => t.id!), [txAll])
  const recentIds = useMemo(() => recentTx.map(t => t.id!), [recentTx])
  const recentRows = useRowMotion({
    scope: 'ledger',
    ready: txAll !== undefined,
    allIds: allTxIds,
    visibleIds: recentIds,
    viewKey: '',
  })

  return { recentTx, recentRows }
}
