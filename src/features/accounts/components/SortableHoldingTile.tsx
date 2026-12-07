import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import { HoldingTile } from './HoldingTile'

import type { HoldingTileProps } from './HoldingTile'
import type { Modifier } from '@dnd-kit/core'

/* Apart from HoldingTile, which Home's upcoming list reaches for its brand
   square: dnd-kit comes with these two, and only the Accounts page needs it. */

/**
 * A tile you can pick up and reorder, within its section.
 *
 * The same rule SortableAccountCard uses to tell a drag from a tap (the
 * page's sensors: 8px of travel, or 180ms held). A wrapper holds the ref and
 * the listeners, because Card is a plain function component and dnd-kit needs
 * the DOM node.
 */
export function SortableHoldingTile(props: HoldingTileProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.acct.id! })
  return (
    <div
      ref={setNodeRef}
      className={`min-w-0${isDragging ? ' relative z-10 rounded-2xl shadow-xl' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <HoldingTile {...props} dragProps={{ ...attributes, ...listeners }} />
    </div>
  )
}

/**
 * Keep a dragged tile inside its grid.
 *
 * A grid needs sideways movement, which the stacks pin away
 * (lockToVerticalAxis) - but <main> scrolls on both axes, so a tile dragged
 * past the edge widened the page and it could be panned. Held to the grid's
 * box instead: the parent of the node being dragged.
 */
export function withinGrid({ transform, containerNodeRect, draggingNodeRect }: Parameters<Modifier>[0]) {
  if (!containerNodeRect || !draggingNodeRect) return transform
  const minX = containerNodeRect.left - draggingNodeRect.left
  const maxX = containerNodeRect.right - draggingNodeRect.right
  return { ...transform, x: Math.min(maxX, Math.max(minX, transform.x)) }
}
