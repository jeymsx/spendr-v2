import { useNavigate } from 'react-router-dom'

import { decideWish, undoDecision, deleteWish, restoreWish, updateWish } from '@/db/wishes'
import { coolDaysFor, coolUntilFrom } from '@/features/wishlist/lib/wishes'
import { fmt } from '@/shared/lib/money/money'
import { useToast } from '@/shared/providers/ToastContext'

import type { WishRow } from '@/types'

/**
 * What can be done to a wish, the same on the phone and the computer
 * (features/wishlist/components/Wishlist.tsx, features/wishlist/components/desktop/WebWishlist.tsx, features/wishlist/components/WishForm.tsx):
 *
 *   buy      Add expense with the price and name filled in; the wish is marked
 *            when that expense is saved (AddExpense), not before
 *   skip     its price counts as kept, with Undo
 *   putBack  waiting again, for as long as its price says
 *   remove   gone, with Undo
 */
export function useWishActions({ base }: { base?: string } = {}) {
  const navigate = useNavigate()
  const { showToast } = useToast()

  function buy(wish: WishRow) {
    navigate('/expense', { state: { prefill: { amount: wish.price, description: wish.name }, wish: wish.syncId } })
  }

  async function skip(wish: WishRow) {
    if (wish.id == null) return
    try {
      const before = await decideWish(wish.id, 'skipped')
      showToast(`${fmt(wish.price, wish.currency || undefined)} kept`, 'success', {
        actionLabel: 'Undo',
        onAction: () => {
          if (before) undoDecision(wish.id!, before).catch(e => console.error('[Wishlist] undo failed:', e))
        },
      })
    } catch (e) {
      console.error('[Wishlist] skip failed:', e)
      showToast('Could not save the wish. Try again.', 'error')
    }
  }

  async function putBack(wish: WishRow) {
    if (wish.id == null) return
    await updateWish(wish.id, {
      status: 'waiting',
      decidedAt: null,
      txId: null,
      goalName: null,
      coolUntil: coolUntilFrom(coolDaysFor(wish.price, wish.currency || base)),
    })
    showToast('Back on your wishlist')
  }

  async function remove(wish: WishRow) {
    if (wish.id == null) return
    try {
      const row = await deleteWish(wish.id)
      showToast('Wish deleted', 'success', {
        actionLabel: 'Undo',
        onAction: () => {
          if (row) restoreWish(row).catch(e => console.error('[Wishlist] restore failed:', e))
        },
      })
    } catch (e) {
      console.error('[Wishlist] delete failed:', e)
      showToast('Could not delete the wish. Try again.', 'error')
    }
  }

  return { buy, skip, putBack, remove }
}
