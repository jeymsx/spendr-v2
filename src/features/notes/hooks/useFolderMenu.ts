import { useRef, useState } from 'react'

import type { NoteFolderRow } from '@/types'

/** Longest a finger holds before it means a menu, in ms, and how far it may drift while it does, in px. */
const HOLD_MS = 480
const HOLD_SLOP = 10

/** Whether a press is a finger's, whose menu is a sheet and not a pop-up. */
const touchy = (e?: { pointerType?: string } | null) =>
  e?.pointerType === 'touch' || (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches)

/**
 * A folder's menu - Rename, Delete - and every way to reach it: a right click,
 * the context-menu key, holding a finger on it (what a phone has instead of a
 * right click), and the options button beside an open folder.
 *
 * `bind(folder)` is what goes on a chip or a row; `openFrom(folder, element)`
 * is for a button; `open` is what <FolderMenu> draws.
 */
export function useFolderMenu() {
  const [open, setOpen] = useState<{ folder: NoteFolderRow; x: number; y: number; sheet: boolean } | null>(null)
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
      // A browser's contextmenu event is a PointerEvent where it has pointers; elsewhere pointerType is just absent.
      setOpen({ folder, x: e.clientX, y: e.clientY, sheet: touchy(e.nativeEvent as PointerEvent) })
    },
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return
      stop()
      const at = { x: e.clientX, y: e.clientY }
      hold.current = {
        ...at,
        timer: setTimeout(() => {
          hold.current = null
          held.current = true
          navigator.vibrate?.(8)
          setOpen({ folder, ...at, sheet: true })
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
      const r = e.currentTarget.getBoundingClientRect()
      setOpen({ folder, x: r.left + 12, y: r.bottom, sheet: false })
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
  const openFrom = (folder: NoteFolderRow, el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    setOpen({ folder, x: r.right - 200, y: r.bottom + 6, sheet: touchy(null) })
  }

  return { open, bind, openFrom, close: () => setOpen(null) }
}

/** What opens a folder's menu, on a chip or a row (useFolderMenu). */
export type FolderMenuBind = (folder: NoteFolderRow) => ReturnType<ReturnType<typeof useFolderMenu>['bind']>
