import { useMemo, useState } from 'react'

import { moveToTrash, restoreFromTrash } from '@/db/trash'
import { recategorize } from '@/db/txHelpers'
import { unfoldLoanPayment } from '@/features/accounts/lib/loans'
import { findInstallmentGroup, isInstallmentRow } from '@/features/transactions/lib/installments'
import { announceRefile } from '@/features/transactions/lib/refileToast'
import { canRecategorize } from '@/features/transactions/lib/shared'
import { useBackGuard } from '@/shared/hooks/useBackGuard'

import type { Row } from '@/features/transactions/lib/webTxTable'
import type { ToastValue } from '@/shared/providers/ToastContext'
import type { Category, Transaction } from '@/types'

/**
 * Picking several rows of the phone's list, to do one thing to all of them.
 *
 * Holding a row starts it, with that row picked, and so does the button by the
 * page's title, with none. Cancel or Back ends it. A
 * row the filters hide is not among them, so nothing off the screen is ever
 * changed.
 *
 * @param shown  the rows listed
 * @param all    every transaction, for the rest of a plan
 */
export function usePickRows(shown: Row[], all: Transaction[], showToast: ToastValue['showToast']) {
  const [ids, setIds] = useState<ReadonlySet<number> | null>(null)
  const picking = ids !== null
  const end = () => setIds(null)
  useBackGuard(picking, end)

  const rows = useMemo(() => (ids ? shown.filter(t => ids.has(t.id!)) : []), [ids, shown])

  const toggle = (id: number) =>
    setIds(was => {
      const next = new Set(was)
      if (!next.delete(id)) next.add(id)
      return next
    })

  /** What a row stands for: every month of a plan, both halves of a loan payment. */
  const whole = (list: Row[]) => {
    const out = new Map<number, Transaction>()
    for (const row of list) {
      const t = unfoldLoanPayment(row)
      for (const r of isInstallmentRow(t) ? findInstallmentGroup(t, all) : [t]) out.set(r.id!, r)
    }
    return [...out.values()]
  }

  async function remove() {
    try {
      const moved = await moveToTrash(whole(rows))
      const n = rows.length
      end()
      if (!moved) return
      showToast(n > 1 ? `${n} moved to Recently deleted` : 'Moved to Recently deleted', 'success', {
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            const back = await restoreFromTrash(moved.id)
            showToast(back ? 'Put back' : 'Already put back', back ? 'success' : 'warning')
          } catch (e) {
            console.error('[usePickRows] undo failed:', e)
            showToast('Could not undo that. It is in Recently deleted.', 'error')
          }
        },
      })
    } catch (e) {
      console.error('[usePickRows] delete failed:', e)
      showToast('Could not delete those. Try again.', 'error')
    }
  }

  async function refile(cat: Category) {
    const todo = whole(rows.filter(canRecategorize)).filter(t => t.category !== cat.name)
    end()
    if (!todo.length) return
    try {
      const before = await recategorize(todo, cat.name)
      announceRefile(showToast, {
        message: todo.length > 1 ? `${todo.length} filed under ${cat.name}` : `Filed under ${cat.name}`,
        before,
        category: cat.name,
        from: todo[0].category,
        others: [],
        tag: 'usePickRows',
      })
    } catch (e) {
      console.error('[usePickRows] recategorize failed:', e)
      showToast('Could not change the category. Try again.', 'error')
    }
  }

  return {
    picking,
    rows,
    has: (id: number) => !!ids?.has(id),
    /** What the line between two rows sits between (shared/ui/Presence RowDivider). */
    between: (a: number, b?: number): 'picked' | 'edge' | undefined => {
      const n = Number(!!ids?.has(a)) + Number(b != null && !!ids?.has(b))
      return n === 2 ? 'picked' : n === 1 ? 'edge' : undefined
    },
    start: (id?: number) => setIds(new Set(id == null ? [] : [id])),
    toggle,
    end,
    remove,
    refile,
  }
}
