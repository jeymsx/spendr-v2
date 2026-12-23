import { IconTrash, IconUnarchive } from '@/shared/components/Icons'
import ActionList from '@/shared/ui/ActionList'
import Button from '@/shared/ui/Button'

import type { WishRow } from '@/types'

/**
 * The two answers to "Still want it?", on a wish whose wait is over.
 *
 * Skip is the filled one: it is the answer the wishlist exists to make easy.
 * Buy is plain - one tap, nothing in its way, but not where the eye lands
 * first.
 */
export interface AnswersProps {
  wish: WishRow
  onSkip: (w: WishRow) => void
  onBuy: (w: WishRow) => void
}

export function Answers({ wish, onSkip, onBuy }: AnswersProps) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button size="xs" onClick={() => onSkip(wish)}>
        Skip
      </Button>
      <Button size="xs" variant="outline" onClick={() => onBuy(wish)}>
        Buy
      </Button>
    </div>
  )
}

/**
 * What the wish's form offers below Save: putting a decided one back on the
 * list, and deleting it.
 */
export interface FormActionsProps {
  wish: WishRow
  onPutBack: (w: WishRow) => void
  onRemove: (w: WishRow) => void
}

export function FormActions({ wish, onPutBack, onRemove }: FormActionsProps) {
  const decided = (wish.status ?? 'waiting') !== 'waiting'
  return (
    <ActionList
      actions={[
        ...(decided
          ? [{ label: 'Put it back on the list', icon: <IconUnarchive size={18} />, onSelect: () => onPutBack(wish) }]
          : []),
        { label: 'Delete wish', icon: <IconTrash size={18} />, danger: true, onSelect: () => onRemove(wish) },
      ]}
    />
  )
}
