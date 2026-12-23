import { useState, useCallback } from 'react'

import { payLoan } from '@/db/accountWrites'
import { fmt } from '@/shared/lib/money/money'
import { useToast } from '@/shared/providers/ToastContext'

import type { LoanDue } from '@/features/recurring/lib/recurringList'
import type { Account } from '@/types'

/**
 * The loan pay sheet on the Recurring page: which loan it is for, whether it
 * is open, and recording the payment.
 *
 * @param {LoanDue[]} loanDues
 */
export function useLoanPay(loanDues: LoanDue[]) {
  const { showToast } = useToast()
  /* Which loan the sheet is for outlives the sheet being open, so it still
     has its loan while it animates away. */
  const [payingLoanId, setPayingLoanId] = useState<number | null | undefined>(null)
  const [loanPayOpen, setLoanPayOpen] = useState(false)
  const [loanSaving, setLoanSaving] = useState(false)
  const payingDue = loanDues.find(l => l.account.id === payingLoanId) ?? null
  const handleLoanPay = useCallback(
    async ({ amount, from }: { amount: number; from: Account | null }) => {
      const loan = payingDue?.account
      if (!loan || !from || !(amount > 0)) return
      setLoanSaving(true)
      try {
        const { interest } = await payLoan({ loan, from: from.name, amount, dateIso: new Date().toISOString() })
        setLoanPayOpen(false)
        showToast(
          interest > 0.005
            ? `Paid ${fmt(amount, loan.currency)}, ${fmt(interest, loan.currency)} of it interest`
            : `Paid ${fmt(amount, loan.currency)} to ${loan.name}`,
        )
      } catch (e) {
        console.error('[Recurring] loan payment failed:', e)
        showToast('Could not record the payment. Try again.', 'error')
      } finally {
        setLoanSaving(false)
      }
    },
    [payingDue, showToast],
  )

  return { setPayingLoanId, loanPayOpen, setLoanPayOpen, loanSaving, payingDue, handleLoanPay }
}
