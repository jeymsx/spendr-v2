import { useRef, useState } from 'react'

import { anchorAt, anchorOf } from '@/shared/ui/Menu'

import type { MenuAnchor } from '@/shared/ui/Menu'
import type { NoteFolderRow } from '@/types'

/** Longest a finger holds before it means a menu, in ms, and how far it may drift while it does, in px. */
const HOLD_MS = 480
const HOLD_SLOP = 10

interface OpenMenu {
  folder: NoteFolderRow
  at: MenuAnchor
  align: 'start' | 'end'
}

/**
 * A folder's menu - Rename, Delete - and every way to reach it: a right click,
 * the context-menu key, holding a finger on it (what a phone has instead of a
 * right click), and the options button beside an open folder.
 *
 * `bind(folder)` is what goes on a chip or a row; `openFrom(folder, element)`
 * is for a button; `open` is what <FolderMenu> draws.
 */
export function useFolderMenu() {
  const [open, setOpen] = useState<OpenMenu | null>(null)
  const hold = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  /** A hold that opened the menu: the click that may follow its release is not a tap on the folder. */
  const held = useRef(false)

  const stop = () => {
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
  }

  const bind = (folder: NoteFolderRow) => ({
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      stop()
      setOpen({ folder, at: anchorAt(e.clientX, e.clientY), align: 'start' })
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
          // From the folder itself: the finger is still over the point it held.
          setOpen({ folder, at: anchorOf(el), align: 'start' })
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
      setOpen({ folder, at: anchorOf(e.currentTarget), align: 'start' })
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
  const openFrom = (folder: NoteFolderRow, el: HTMLElement) => setOpen({ folder, at: anchorOf(el), align: 'end' })

  return { open, bind, openFrom, close: () => setOpen(null) }
}

/** What opens a folder's menu, on a chip or a row (useFolderMenu). */
export type FolderMenuBind = (folder: NoteFolderRow) => ReturnType<ReturnType<typeof useFolderMenu>['bind']>
