import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { useBackGuard } from '@/shared/hooks/useBackGuard'
import { leaveThen } from '@/shared/lib/backGuard'

import { cx } from './cx'
import { quietTaps } from './tapGuard'

/** Matches .menu-pop[data-leaving]'s time in index.css. */
const EXIT_MS = 120
/** Between the menu and what it opened from, and between it and the screen's edge. */
const GAP = 8
const EDGE = 12

/** What a menu grows out of: a button's box, or the point a finger held. */
export interface MenuAnchor {
  left: number
  right: number
  top: number
  bottom: number
}

/** The box of the button pressed: `onClick={e => setAt(anchorOf(e.currentTarget))}`. */
export function anchorOf(el: Element): MenuAnchor {
  const { left, right, top, bottom } = el.getBoundingClientRect()
  return { left, right, top, bottom }
}

export const anchorAt = (x: number, y: number): MenuAnchor => ({ left: x, right: x, top: y, bottom: y })

const MenuCtx = createContext<(then?: () => void) => void>(() => {})

export interface MenuProps {
  /** Where from; null is closed. */
  at: MenuAnchor | null
  onClose: () => void
  /** Its name, for a screen reader: "Note options". */
  label: string
  align?: 'start' | 'center' | 'end'
  width?: number
  children?: React.ReactNode
}

/**
 * A few things to do with what you pressed, in a small panel at your finger.
 *
 * ── A menu, or a sheet ──
 *
 * A sheet takes the whole screen: it dims the page, blurs it and rises from
 * the far end. That is right for something you read, search or fill in, and
 * far too much for five words. So a short list of actions is a menu: next to
 * the button that opened it, the page still there behind, gone at the first
 * touch anywhere else.
 *
 * It grows out of the corner nearest its button, below it, or above when
 * there is no room. Back, Escape and a press outside close it, and that press
 * does nothing else. The arrow keys move through it.
 */
export default function Menu({ at, onClose, label, align = 'end', width = 216, children }: MenuProps) {
  const open = !!at
  const box = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null)
  // What it showed is kept while it leaves: the caller has already let go of
  // it. Noted during the render and not after it, or the first render of a
  // closing menu has nothing to draw, and the panel is taken off the page
  // with the focus in it instead of fading.
  const [last, setLast] = useState<{ children: React.ReactNode; label: string } | null>(null)
  if (open && (last?.children !== children || last?.label !== label)) setLast({ children, label })
  const live = open ? { children, label } : last

  useBackGuard(open, onClose)

  useLayoutEffect(() => {
    if (!at) {
      const t = setTimeout(() => {
        setLast(null)
        setPos(null)
      }, EXIT_MS)
      return () => clearTimeout(t)
    }
    const el = box.current
    if (!el) return
    const h = el.offsetHeight
    const middle = (at.left + at.right) / 2
    const want = align === 'start' ? at.left : align === 'center' ? middle - width / 2 : at.right - width
    const left = Math.max(EDGE, Math.min(want, window.innerWidth - width - EDGE))
    const below = at.bottom + GAP + h <= window.innerHeight - EDGE
    const top = below ? at.bottom + GAP : Math.max(EDGE, at.top - GAP - h)
    setPos({ left, top, origin: `${Math.round(middle - left)}px ${below ? '0' : '100%'}` })
  }, [at, align, width])

  // Into it as it opens, and back to the button as it goes.
  useEffect(() => {
    if (!open) return
    const from = document.activeElement as HTMLElement | null
    const menu = box.current
    const raf = requestAnimationFrame(() => menu?.focus({ preventScroll: true }))
    return () => {
      cancelAnimationFrame(raf)
      quietTaps()
      if (menu?.contains(document.activeElement)) from?.focus?.({ preventScroll: true })
    }
  }, [open])

  /* Close, then act. What it does may leave the page, so the menu's own Back
     entry comes off first (shared/lib/backGuard.ts). */
  const pick = (then?: () => void) => {
    onClose()
    if (then) leaveThen(then)
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
      return
    }
    const items = [...(box.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled])') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const to =
      e.key === 'ArrowDown'
        ? i + 1
        : e.key === 'ArrowUp'
          ? (i < 0 ? items.length : i) - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? items.length - 1
              : null
    if (to === null) return
    e.preventDefault()
    items[(to + items.length) % items.length]?.focus()
  }

  if (!live) return null
  return createPortal(
    <div className="fixed inset-0 z-[260]" data-leaving={open ? undefined : ''}>
      {/* On the press, not the release: a menu opened by holding a finger down
          is let go of over this. */}
      <div className="absolute inset-0 touch-none" onPointerDown={onClose} onContextMenu={e => e.preventDefault()} />
      <div
        ref={box}
        role="menu"
        aria-label={live.label}
        tabIndex={-1}
        data-leaving={open ? undefined : ''}
        onKeyDown={onKey}
        className="menu-pop card-solid absolute p-1.5 rounded-2xl outline-none select-none"
        style={{
          width,
          ...(pos
            ? { left: pos.left, top: pos.top, transformOrigin: pos.origin }
            : { left: 0, top: 0, visibility: 'hidden' as const }),
        }}
      >
        <MenuCtx.Provider value={pick}>{live.children}</MenuCtx.Provider>
      </div>
    </div>,
    document.body,
  )
}

export interface MenuItemProps {
  icon?: React.ReactNode
  /** The icon keeps a colour of its own: money in, money out. */
  iconClass?: string
  danger?: boolean
  onSelect: () => void
  children: React.ReactNode
}

/** One thing to do. The menu closes first, then it is done. */
export function MenuItem({ icon, iconClass, danger = false, onSelect, children }: MenuItemProps) {
  const pick = useContext(MenuCtx)
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={() => pick(onSelect)}
      className={cx(
        'menu-item press press-fade w-full h-11 px-3 flex items-center gap-3 rounded-xl text-left text-15 font-medium outline-none',
        'hover:bg-slate-100 dark:hover:bg-white/[0.07] focus-visible:bg-slate-100 dark:focus-visible:bg-white/[0.07]',
        'active:bg-slate-200/70 dark:active:bg-white/[0.1]',
        danger ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-100',
      )}
    >
      {icon && (
        <span className={cx('shrink-0', iconClass ?? (danger ? '' : 'text-slate-500 dark:text-slate-400'))}>
          {icon}
        </span>
      )}
      <span className="flex-1 min-w-0 truncate">{children}</span>
    </button>
  )
}

/** Between the everyday and what cannot be taken back. */
export const MenuSep = () => <div role="separator" className="h-px mx-3 my-1.5 bg-slate-100 dark:bg-white/[0.08]" />
