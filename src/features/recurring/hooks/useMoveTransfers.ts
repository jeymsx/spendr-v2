import { useCallback, useState } from 'react'

import db from '@/db/db'
import { deleteTxGroup, postRecurringTransfer, skipRecurring } from '@/db/txHelpers'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { useToast } from '@/shared/providers/ToastContext'

import type { OverdrawError } from '@/db/txHelpers'
import type { Recurring } from '@/types'

/** An account that would go below zero, by the transfer that would take it there. */
export interface MoveShortfall {
  id: number
  account: string
  balance: number
}

/**
 * Moving and skipping recurring transfers, with the toasts and the undo.
 *
 * Shared by the phone's check sheet and the desktop page, so a move reads
 * the same on both: "Moved ₱10,000 to BPI savings", with Undo.
 *
 * An account that would go below zero is not refused outright: the first
 * try comes back as a shortfall for that transfer, and moving it again
 * moves it anyway, the way every other write here asks once.
 */
export function useMoveTransfers() {
  const { showToast } = useToast()
  const [busy, setBusy] = useState<number | null>(null)
  const [short, setShort] = useState<MoveShortfall | null>(null)

  const move = useCallback(
    async (rec: Recurring, amount: number = rec.amount): Promise<boolean> => {
      setBusy(rec.id ?? null)
      const force = short?.id === rec.id
      try {
        const { tx, alreadyPaid } = await postRecurringTransfer(rec, { amount, allowOverdraw: force })
        setShort(null)
        if (alreadyPaid) {
          showToast(`${rec.name} is already moved for that date`)
          return true
        }
        showToast(
          `Moved ${fmt(amount, currencyOfAccountName(rec.account))} to ${rec.toAccount}`,
          'success',
          tx
            ? {
                actionLabel: 'Undo',
                onAction: async () => {
                  try {
                    await deleteTxGroup([tx])
                    showToast('Undone')
                  } catch (err) {
                    console.error('[useMoveTransfers] undo failed:', err)
                    showToast('Could not undo that. Try again.', 'error')
                  }
                },
              }
            : {},
        )
        return true
      } catch (e) {
        const err = e as (OverdrawError & Error) | null
        if (err?.name === 'OverdrawError') {
          setShort({ id: rec.id!, account: err.account, balance: err.balance })
          return false
        }
        if (err?.name === 'TransferSetupError') {
          showToast(err.message, 'error')
          return false
        }
        console.error('[useMoveTransfers] move failed:', e)
        showToast('Could not move it. Try again.', 'error')
        return false
      } finally {
        setBusy(null)
      }
    },
    [short, showToast],
  )

  const skip = useCallback(
    async (rec: Recurring): Promise<boolean> => {
      setBusy(rec.id ?? null)
      try {
        const was = rec.nextDate
        await skipRecurring(rec)
        if (short?.id === rec.id) setShort(null)
        showToast(`Skipped ${rec.name} this time`, 'success', {
          actionLabel: 'Undo',
          onAction: async () => {
            await db.recurring.update(rec.id!, { nextDate: was })
            showToast('Undone')
          },
        })
        return true
      } catch (e) {
        console.error('[useMoveTransfers] skip failed:', e)
        showToast('Could not skip it. Try again.', 'error')
        return false
      } finally {
        setBusy(null)
      }
    },
    [short, showToast],
  )

  return { move, skip, busy, short }
}
