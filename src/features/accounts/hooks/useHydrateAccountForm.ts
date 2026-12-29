/** Fills the account form's fields each time it opens. Part of ../components/form/AccountFormSheet.tsx. */

import { useLayoutEffect } from 'react'

import { PALETTE, defaultRole } from '@/features/accounts/lib/accountMeta'
import { getBaseCurrency } from '@/shared/lib/money/money'
import { numToMoneyStr } from '@/shared/lib/money/moneyInput'

import type { AccountPrefill } from '@/features/accounts/components/form/AccountFormSheet'
import type { AccountFormState } from '@/features/accounts/hooks/useAccountFormState'
import type { Account } from '@/types'

/**
 * @param open whether the form is up
 * @param account the account being edited; none to create one
 * @param prefill what a new account starts from
 * @param f the form's fields, from useAccountFormState
 */
export function useHydrateAccountForm(
  open: boolean,
  account: Account | null | undefined,
  prefill: AccountPrefill | null,
  f: AccountFormState,
) {
  /* Before the first paint, not after it: what it fills in is already held, and
     a form drawn empty and then filled moves everything under what appeared. */
  useLayoutEffect(() => {
    if (!open) return
    // Hydrate-on-open. The sheet renders null when closed but stays
    // mounted through its own exit animation, so the parent can neither
    // unmount nor re-key it to reset these fields for the next record.
    f.setMode('form')
    f.setDeleteBlocked(null)
    f.setSaving(false)
    f.setNameError(false)
    f.setBankOpen(false)
    if (account?.id) {
      const t = account.type ?? 'cash'
      f.setName(account.name ?? '')
      f.setBank(account.bank || null)
      f.setType(t)
      f.setRole(account.role ?? defaultRole(t))
      f.setColor(account.color ?? PALETTE[0])
      // A loan's balance is stored negative; the field is what you owe.
      f.setStartingBal(numToMoneyStr(t === 'loan' ? -(account.balance ?? 0) : (account.balance ?? 0)))
      f.setKind(account.kind ?? 'other')
      f.setInvestedStart(account.investedStart ? numToMoneyStr(account.investedStart) : '')
      f.setLoanMonths('')
      /* Rows written before the picker existed all say PHP, which was the
         literal, not a choice - but it is still what their figures are in,
         so it is honoured rather than second-guessed. */
      f.setCurrency(account.currency || getBaseCurrency())
      f.setCreditLimit(numToMoneyStr(account.creditLimit ?? 0))
      f.setStatementDay(account.statementDate != null ? String(account.statementDate) : '')
      f.setDueDay(account.dueDate != null ? String(account.dueDate) : '')
      f.setCutoffDay(account.cutoffDate != null ? String(account.cutoffDate) : '')
      f.setMinPayment(numToMoneyStr(account.minimumPayment ?? 0))
      f.setInterestRate(account.interestRate != null ? String(account.interestRate) : '')
      f.setLateFee(numToMoneyStr(account.lateFee ?? 0))
      f.setOwedNow(null)
      f.setQrImage(account.qrImage ?? null)
      f.setParentName(account.parentName ?? null)
      f.setScheme(account.scheme ?? '')
      f.setDesign(account.design ?? '')
      f.setCustomColor(!!account.customColor)
    } else {
      const t = prefill?.type ?? 'cash'
      f.setName(prefill?.name ?? '')
      f.setBank(prefill?.bank || null)
      f.setType(t)
      f.setRole(prefill?.role ?? defaultRole(t))
      f.setColor(prefill?.color ?? PALETTE[Math.floor(Math.random() * PALETTE.length)])
      f.setStartingBal('0')
      f.setCurrency(prefill?.currency || getBaseCurrency())
      f.setCreditLimit('0')
      f.setStatementDay('')
      f.setDueDay('')
      f.setCutoffDay('')
      f.setMinPayment('0')
      f.setInterestRate('')
      f.setOwedNow(null)
      f.setKind(prefill?.kind ?? 'fund')
      f.setInvestedStart('')
      f.setLoanMonths('')
      f.setQrImage(null)
      f.setParentName(prefill?.parentName ?? null)
      f.setScheme('')
      f.setDesign('')
      f.setCurrencyOpen(false)
      // A preset hands over its house colour, which is not an override.
      f.setCustomColor(false)
    }
    f.setFilledFor(account?.id ?? 'new')
    // Hydrates the form when the sheet opens. Listing every field would
    // re-run the effect that SETS them and clobber edits in progress;
    // `open` plus the record id is what actually means "something else is
    // being edited now".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, account?.id])
}
