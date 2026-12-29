/** Whether leaving the account form would lose something, and the guard that asks. Part of ../components/form/AccountFormSheet.tsx. */

import { useEffect } from 'react'

import { useChangedSince, useLeaveGuard } from '@/shared/hooks/useBackGuard'

import type { AccountFormState } from '@/features/accounts/hooks/useAccountFormState'

/**
 * @param open whether the form is up
 * @param isPage whether the form is a whole page rather than a sheet
 * @param f the form's fields, from useAccountFormState
 * @param close the page's Back, guarded against a save in flight
 */
export function useAccountFormLeave(open: boolean, isPage: boolean, f: AccountFormState, close: () => void) {
  const {
    name,
    bank,
    type,
    role,
    color,
    startingBal,
    currency,
    creditLimit,
    statementDay,
    dueDay,
    cutoffDay,
    minPayment,
    interestRate,
    lateFee,
    owedNow,
    kind,
    investedStart,
    loanMonths,
    parentName,
    scheme,
    design,
    customColor,
    qrImage,
    filledFor,
    setFilledFor,
    saving,
  } = f

  /* Whether leaving would lose something (shared/hooks/useBackGuard.ts): any field
     moved since the form was filled in. The QR image by its size and start,
     not its whole data URL, which would be a long string to compare on
     every keystroke. */
  useEffect(() => {
    if (!open) setFilledFor(null)
  }, [open, setFilledFor])
  const changed = useChangedSince(
    [
      name,
      bank,
      type,
      role,
      color,
      startingBal,
      currency,
      creditLimit,
      statementDay,
      dueDay,
      cutoffDay,
      minPayment,
      interestRate,
      lateFee,
      owedNow,
      kind,
      investedStart,
      loanMonths,
      parentName,
      scheme,
      design,
      customColor,
      qrImage ? `${String(qrImage).length}:${String(qrImage).slice(0, 48)}` : null,
    ],
    open && filledFor != null,
  )
  const dirty = changed && !saving
  const leaveGuard = useLeaveGuard(isPage && dirty, close)
  return { dirty, leaveGuard }
}
