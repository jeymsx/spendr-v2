import { useCallback } from 'react'

import { moveToTrash, restoreFromTrash } from '@/db/trash'
import { recategorize } from '@/db/txHelpers'
import { unfoldLoanPayment } from '@/features/accounts/lib/loans'
import { findInstallmentGroup, isInstallmentRow } from '@/features/transactions/lib/installments'
import { othersLike } from '@/features/transactions/lib/othersLike'
import { announceRefile } from '@/features/transactions/lib/refileToast'
import { canRecategorize } from '@/features/transactions/lib/shared'

import type { Row } from '@/features/transactions/lib/webTxTable'
import type { useToast } from '@/shared/providers/ToastContext'
import type { Category, Transaction } from '@/types'
import type { Dispatch, SetStateAction } from 'react'

interface TxRowActionsInput {
  txAll: Transaction[] | undefined
  showToast: ReturnType<typeof useToast>['showToast']
  setSelected: Dispatch<SetStateAction<Set<string | number>>>
  setSheet: Dispatch<SetStateAction<{ tx: Row; startWith: 'detail' | 'delete' } | null>>
  setConfirmDelete: Dispatch<SetStateAction<Row[] | null>>
}

/** What the desktop table does to rows: delete with Undo, and refile. */
export function useTxRowActions({ txAll, showToast, setSelected, setSheet, setConfirmDelete }: TxRowActionsInput) {
  // The setters are the page's useState ones, stable across renders: listed
  // in the deps only because they arrive here as arguments.
  const trash = useCallback(
    async (list: Row[]) => {
      try {
        const moved = await moveToTrash(list.map(unfoldLoanPayment))
        if (!moved) return
        setSelected(new Set())
        const n = list.length
        showToast(
          n > 1
            ? `${n} transactions moved to Recently deleted`
            : moved.count > 1
              ? `Deleted with ${moved.count - 1} linked`
              : 'Moved to Recently deleted',
          'success',
          {
            actionLabel: 'Undo',
            onAction: async () => {
              try {
                const back = await restoreFromTrash(moved.id)
                showToast(back ? 'Put back' : 'Already put back', back ? 'success' : 'warning')
              } catch (e) {
                console.error('[WebTransactions] undo failed:', e)
                showToast('Could not undo that. It is in Recently deleted.', 'error')
              }
            },
          },
        )
      } catch (e) {
        console.error('[WebTransactions] delete failed:', e)
        showToast('Could not delete that. Try again.', 'error')
      }
    },
    [showToast, setSelected],
  )

  /** One row, or the selection: a plan's payment goes to the plan's own confirmation. */
  const askDelete = useCallback(
    (list: Row[]) => {
      if (list.length === 1 && isInstallmentRow(list[0])) {
        setSheet({ tx: list[0], startWith: 'delete' })
        return
      }
      setConfirmDelete(list)
    },
    [setSheet, setConfirmDelete],
  )

  const refileRows = useCallback(
    async (list: Row[], cat: Category) => {
      const todo = list.filter(t => canRecategorize(t) && t.category !== cat.name)
      if (!todo.length) return
      // A plan's months move together, as on the phone.
      const ids = new Set<number | undefined>()
      const rowsToFile: Transaction[] = []
      for (const t of todo) {
        for (const r of isInstallmentRow(t) ? findInstallmentGroup(t, txAll ?? []) : [t]) {
          if (!ids.has(r.id)) {
            ids.add(r.id)
            rowsToFile.push(r)
          }
        }
      }
      // One row refiled offers the rows like it, as on the phone; a selection was already a choice of rows.
      const others = todo.length === 1 ? othersLike(todo[0], txAll ?? [], [...ids]) : []
      try {
        const before = await recategorize(rowsToFile, cat.name)
        announceRefile(showToast, {
          message: rowsToFile.length > 1 ? `${rowsToFile.length} filed under ${cat.name}` : `Filed under ${cat.name}`,
          before,
          category: cat.name,
          from: todo[0].category,
          others,
          tag: 'WebTransactions',
        })
      } catch (e) {
        console.error('[WebTransactions] recategorize failed:', e)
        showToast('Could not change the category. Try again.', 'error')
      }
    },
    [txAll, showToast],
  )

  return { trash, askDelete, refileRows }
}
