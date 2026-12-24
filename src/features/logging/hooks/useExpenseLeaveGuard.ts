import { useLeaveGuard } from '@/shared/hooks/useBackGuard'
import { parseMoney } from '@/shared/lib/money/moneyInput'
import { isoToDateInput } from '@/shared/lib/txDate'

import type { Account, Category, Transaction } from '@/types'

/**
 * Whether leaving would lose something: on a new entry anything typed or
 * picked (a quick log or a template counts - you asked for it), on an edit
 * anything changed from the row. Asked before Back, the edge swipe or
 * system Back throws it away (shared/hooks/useBackGuard.ts).
 */
export function useExpenseLeaveGuard({
  isEdit,
  editTx,
  account,
  category,
  amountStr,
  description,
  date,
  catChosen,
  splitLegs,
  people,
  installMonths,
  tagsChanged,
  goBack,
}: {
  isEdit: boolean
  editTx: Transaction | null
  account: Account | null
  category: Category | null
  amountStr: string
  description: string
  date: string
  catChosen: boolean
  splitLegs: unknown[] | null
  people: unknown[] | null
  installMonths: number
  tagsChanged: boolean
  goBack: () => void
}) {
  const dirty = isEdit
    ? !!account &&
      (tagsChanged ||
        parseMoney(amountStr) !== Math.abs(editTx!.amount ?? 0) ||
        description.trim() !== String(editTx!.description ?? '').trim() ||
        (!!category && category.name !== editTx!.category) ||
        account.name !== editTx!.account ||
        date !== isoToDateInput(editTx!.date))
    : parseMoney(amountStr) > 0 ||
      description.trim() !== '' ||
      catChosen ||
      !!splitLegs?.length ||
      !!people?.length ||
      installMonths > 0 ||
      tagsChanged
  return useLeaveGuard(dirty, goBack)
}
