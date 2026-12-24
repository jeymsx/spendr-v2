import { useLayoutEffect, useRef } from 'react'

import { numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { isoToDateInput } from '@/shared/lib/txDate'

import type { Account, Category, Transaction } from '@/types'

/**
 * Filling the expense form from the row being edited.
 *
 * Waits for categories and accounts, because the pickers want the OBJECTS
 * and the row only stores names - the same reason useQuickPrefill waits.
 * Guarded by a ref rather than by "is the field still empty", so clearing
 * the note or zeroing the amount is not undone on the next render by a
 * hydration that thinks it has not run.
 */
export function useExpenseHydrate({
  isEdit,
  editTx,
  categories,
  accounts,
  setAmountStr,
  setDescription,
  setDate,
  setCategory,
  setAccount,
}: {
  isEdit: boolean
  editTx: Transaction | null
  categories: Category[] | undefined
  accounts: Account[] | undefined
  setAmountStr: (v: string) => void
  setDescription: (v: string) => void
  setDate: (v: string) => void
  setCategory: (v: Category | null) => void
  setAccount: (v: Account | null) => void
}) {
  const hydrated = useRef(false)
  /* Before the first paint, not after it: what it fills in is already held, and
     a form drawn empty and then filled moves everything under what appeared. */
  useLayoutEffect(() => {
    if (!isEdit || hydrated.current) return
    // Both default to [], so they are there from the first render.
    if (!categories!.length || !accounts!.length) return
    hydrated.current = true
    setAmountStr(numToMoneyStr(Math.abs(editTx!.amount ?? 0)))
    setDescription(editTx!.description ?? '')
    if (editTx!.date) setDate(isoToDateInput(editTx!.date))
    setCategory(categories!.find(c => c.name === editTx!.category) ?? null)
    setAccount(accounts!.find(a => a.name === editTx!.account) ?? null)
    // The setters are React's own, which never change, so listing them adds no re-runs.
  }, [isEdit, editTx, categories, accounts, setAmountStr, setDescription, setDate, setCategory, setAccount])
}
