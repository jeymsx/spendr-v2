import { useState } from 'react'

import { anchorAt, anchorOf } from '@/shared/ui/Menu'

import { useHold } from './useHold'

import type { MenuAnchor } from '@/shared/ui/Menu'

export interface HeldMenu<T> {
  item: T
  at: MenuAnchor
  align: 'start' | 'end'
}

/**
 * The menu of one row in a list, and every way to reach it: a right click, the
 * context-menu key, holding a finger on it (what a phone has instead of a
 * right click), and an options button.
 *
 * `bind(item)` is what goes on the row, `openFrom(item, element)` is for a
 * button, and `open` is what the <Menu> draws from. What holding does is only
 * ever a shortcut: whatever is in the menu can be reached with a tap as well,
 * because nothing on the screen says a row can be held.
 */
export function useHoldMenu<T>() {
  const [open, setOpen] = useState<HeldMenu<T> | null>(null)
  // From the row itself: the finger is still over the point it held.
  const hold = useHold<T>((item, el) => setOpen({ item, at: anchorOf(el), align: 'start' }))

  const bind = (item: T) => ({
    ...hold.bind(item),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      hold.stop()
      setOpen({ item, at: anchorAt(e.clientX, e.clientY), align: 'start' })
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return
      e.preventDefault()
      setOpen({ item, at: anchorOf(e.currentTarget), align: 'start' })
    },
  })

  /** el: the button it hangs from. */
  const openFrom = (item: T, el: HTMLElement) => setOpen({ item, at: anchorOf(el), align: 'end' })

  return { open, bind, openFrom, close: () => setOpen(null) }
}

/** What opens a row's menu, for a component that is handed it. */
export type HoldMenuBind<T> = (item: T) => ReturnType<ReturnType<typeof useHoldMenu<T>>['bind']>
