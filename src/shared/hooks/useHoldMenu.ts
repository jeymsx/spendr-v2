import { useRef, useState } from 'react'

import { anchorAt, anchorOf } from '@/shared/ui/Menu'

import type { MenuAnchor } from '@/shared/ui/Menu'

/** Longest a finger holds before it means a menu, in ms, and how far it may drift while it does, in px. */
const HOLD_MS = 480
const HOLD_SLOP = 10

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
  const hold = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  /** A hold that opened the menu: the click that may follow its release is not a tap on the row. */
  const held = useRef(false)

  const stop = () => {
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
  }

  const bind = (item: T) => ({
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      stop()
      setOpen({ item, at: anchorAt(e.clientX, e.clientY), align: 'start' })
    },
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return
      stop()
      const el = e.currentTarget
      hold.current = {
        x: e.clientX,
        y: e.clientY,
        timer: setTimeout(() => {
          hold.current = null
          held.current = true
          navigator.vibrate?.(8)
          // From the row itself: the finger is still over the point it held.
          setOpen({ item, at: anchorOf(el), align: 'start' })
        }, HOLD_MS),
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const h = hold.current
      if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > HOLD_SLOP) stop()
    },
    onPointerUp: () => {
      stop()
      if (held.current)
        setTimeout(() => {
          held.current = false
        }, 450)
    },
    onPointerCancel: stop,
    onPointerLeave: stop,
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return
      e.preventDefault()
      setOpen({ item, at: anchorOf(e.currentTarget), align: 'start' })
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!held.current) return
      held.current = false
      e.preventDefault()
      e.stopPropagation()
    },
    className: 'select-none [-webkit-touch-callout:none]',
  })

  /** el: the button it hangs from. */
  const openFrom = (item: T, el: HTMLElement) => setOpen({ item, at: anchorOf(el), align: 'end' })

  return { open, bind, openFrom, close: () => setOpen(null) }
}

/** What opens a row's menu, for a component that is handed it. */
export type HoldMenuBind<T> = (item: T) => ReturnType<ReturnType<typeof useHoldMenu<T>>['bind']>
