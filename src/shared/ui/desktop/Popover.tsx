import {
  cloneElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

import { useKept, usePresent } from '@/shared/hooks/useLeaving'

import { focusables, trapTab } from './useFocusTrap'

/** How long a mouse rests on a hover trigger before it opens: long enough to tell passing from meaning it. */
const HOVER_OPEN_MS = 120

/** How long it takes to leave: quicker than its 160ms entrance (pro.css `.d-pop[data-leaving]`). */
const EXIT_MS = 120

/** What a menu item needs from the menu it is in: a way to close it - and,
 *  for a popover opened from inside this one, whose it is (`owner`). */
const PopoverCtx = createContext<{ close: () => void; owner: string | null }>({ close: () => {}, owner: null })
export const usePopover = () => useContext(PopoverCtx)

/**
 * Something that opens from a trigger and floats over the page: a menu, a
 * filter, a picker, a small form.
 *
 * Portalled to the body and placed from the trigger's rect - below it, or
 * above when there is no room - so no panel's overflow or stacking clips it.
 * Closes on Escape (focus goes back to the trigger), on a press outside, and
 * on Tab out of a menu. A popover opened from inside another (a date field in
 * a filter) is portalled too, so is not inside the outer one's box: a press
 * in it is still not "outside" the outer, which stays open under it. A menu's items move with the arrow keys, Home and End.
 *
 * `trigger` is an element (a Btn, usually); it gets the ref, the click and
 * the aria attributes. `children` is the content, or a function of `close`.
 * Or, for a picker its caller opens itself (a phone sheet's `open`, shown as
 * a menu on a computer): no trigger, an `anchor` element to drop from, and
 * `open` and `onOpenChange` from the caller.
 *
 * A menu's checked item (or else its first) has the focus as it opens - a
 * frame later, since the popover is drawn hidden for its first frame, to be
 * measured, and nothing hidden takes focus. A dialog's first control has it
 * (or the panel, when it has none), and Tab stays inside it: it is portalled
 * to the end of the body, so Tab from the trigger would never reach it.
 * Closing a popover that had the focus hands it back to the trigger, and it
 * fades where it stood, showing what it last showed; opened again on the way
 * out, it turns round. Nothing in it can be pressed by then.
 *
 * It grows from the corner nearest its trigger: `place()` marks the side it
 * opened on and the edge it lines up with (`data-side`, `data-align`), and
 * pro.css turns those into its transform-origin and the way it rises.
 *
 * `hover`: a mouse resting on the trigger opens it, with no click - after a
 * short beat, so a mouse passing over on its way elsewhere does not drop a
 * menu over the page - and leaving the trigger and the popover both closes
 * it after a beat (long enough to cross the gap between them). A click on the trigger while it is open that way
 * keeps it open - the click meant to open it - and the click after that
 * closes it as usual. A touch has no hover, so it still opens on a tap, and
 * a popover opened by hover does not take the focus from where it was.
 */
/** What a popover drops from: an element, or a point standing in for one (it is measured, asked whether it holds a press, and given the focus back). */
export type PopoverAnchor = Pick<HTMLElement, 'getBoundingClientRect' | 'contains' | 'focus'>

/** What the popover reads from, and hands to, its trigger element. */
interface TriggerProps {
  onClick?: (e: React.MouseEvent) => void
  onPointerEnter?: (e: React.PointerEvent) => void
  onPointerLeave?: (e: React.PointerEvent) => void
  ref?: React.Ref<HTMLElement>
  'aria-expanded'?: boolean
  'aria-haspopup'?: 'menu' | 'listbox' | 'dialog'
}

export interface PopoverProps {
  trigger?: React.ReactElement<TriggerProps>
  anchor?: PopoverAnchor | null
  children: React.ReactNode | ((close: () => void) => React.ReactNode)
  align?: 'start' | 'end'
  width?: number
  role?: 'menu' | 'dialog' | 'listbox'
  label?: string
  className?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  offset?: number
  focusFirst?: boolean
  hover?: boolean
}

export default function Popover({
  trigger,
  anchor = null,
  children,
  align = 'start',
  width,
  role = 'dialog',
  label,
  className = '',
  open: openProp,
  onOpenChange,
  offset = 6,
  focusFirst = role === 'menu',
  hover = false,
}: PopoverProps) {
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  /** Opened by a hover - so it does not take the focus - and not clicked since: leaving it closes it. */
  const byHover = useRef(false)
  const leaveCloses = useRef(false)
  const leaveTimer = useRef(0)
  const enterTimer = useRef(0)
  const setOpen = useCallback(
    (v: boolean) => {
      setOpenState(v)
      onOpenChange?.(v)
    },
    [onOpenChange],
  )
  const close = useCallback(() => setOpen(false), [setOpen])
  const present = usePresent(open, EXIT_MS)
  const shown = useKept(open, children)
  useEffect(() => {
    if (!open) {
      byHover.current = false
      leaveCloses.current = false
    }
  }, [open])
  useEffect(
    () => () => {
      window.clearTimeout(leaveTimer.current)
      window.clearTimeout(enterTimer.current)
    },
    [],
  )
  // Only a mouse hovers; a pen or a finger passing over is not a wish to open.
  const hoverIn = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(leaveTimer.current)
    if (open) return
    // Intent, not a mouse crossing the top bar: it opens only once the mouse has rested on it.
    window.clearTimeout(enterTimer.current)
    enterTimer.current = window.setTimeout(() => {
      byHover.current = true
      leaveCloses.current = true
      setOpen(true)
    }, HOVER_OPEN_MS)
  }
  const hoverOut = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(enterTimer.current)
    window.clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => {
      if (leaveCloses.current) close()
    }, 160)
  }
  const triggerRef = useRef<PopoverAnchor | null>(null)
  const setTrigger = useCallback((node: HTMLElement | null) => {
    triggerRef.current = node
  }, [])
  // An anchor stands where a trigger would: it is what the popover drops from and returns focus to.
  useLayoutEffect(() => {
    if (anchor) triggerRef.current = anchor
  }, [anchor])
  const popRef = useRef<HTMLDivElement | null>(null)
  const popId = `d-pop-${useId().replace(/[^a-z0-9]/gi, '')}`
  const { owner } = useContext(PopoverCtx)
  const [pos, setPos] = useState<{ top: number; left: number; side: 'top' | 'bottom' } | null>(null)

  const place = useCallback(() => {
    const r = triggerRef.current?.getBoundingClientRect()
    const pop = popRef.current
    if (!r || !pop) return
    const w = pop.offsetWidth
    const h = pop.offsetHeight
    let left = align === 'end' ? r.right - w : r.left
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8))
    let top = r.bottom + offset
    let side: 'top' | 'bottom' = 'bottom'
    if (top + h > window.innerHeight - 8 && r.top - offset - h > 8) {
      top = r.top - offset - h
      side = 'top'
    }
    setPos({ top: Math.round(top), left: Math.round(left), side })
  }, [align, offset])

  // Placed before the first paint; until then it is drawn hidden at 0,0 to be measured.
  useLayoutEffect(() => {
    if (open) place()
  }, [open, place])

  // Into it as it opens - not when a hover opened it, which leaves the focus where it was.
  useEffect(() => {
    if (!open || byHover.current || (!focusFirst && role !== 'dialog')) return
    const raf = requestAnimationFrame(() => {
      const pop = popRef.current
      if (!pop) return
      let first = focusFirst
        ? (pop.querySelector<HTMLElement>('[role^="menuitem"][aria-checked="true"]:not([disabled])') ??
          pop.querySelector<HTMLElement>('[role^="menuitem"]:not([disabled]), [role="option"]'))
        : null
      if (!first && role === 'dialog') first = focusables(pop)[0] ?? pop
      first?.focus({ preventScroll: true })
      first?.scrollIntoView?.({ block: 'nearest' })
    })
    return () => cancelAnimationFrame(raf)
  }, [open, focusFirst, role])

  /* Back to the trigger as it closes, when the focus was in it: otherwise
     the popover leaves with the focus and drops it on the body. Not when
     the focus has gone on somewhere else (a press on another field). What
     had it may be gone by the time this runs, so "in it" is remembered. */
  const hadFocus = useRef(false)
  useEffect(() => {
    if (!open) return
    const pop = popRef.current
    return () => {
      if (!hadFocus.current) return
      hadFocus.current = false
      const at = document.activeElement
      if (!at || at === document.body || pop?.contains(at)) triggerRef.current?.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (popRef.current?.contains(t) || triggerRef.current?.contains(t)) return
      // In a popover opened from this one, or from one opened from it: still inside.
      let pop = (t as Partial<Element>).closest?.<HTMLElement>('.d-pop') ?? null
      while (pop && pop !== popRef.current) {
        const up = pop.dataset.owner
        pop = up ? document.getElementById(up) : null
      }
      if (pop) return
      close()
    }
    const onReflow = () => place()
    document.addEventListener('mousedown', onDown)
    window.addEventListener('resize', onReflow)
    window.addEventListener('scroll', onReflow, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('resize', onReflow)
      window.removeEventListener('scroll', onReflow, true)
    }
  }, [open, close, place])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
      triggerRef.current?.focus()
      return
    }
    // A dialog keeps Tab inside it. Not a Tab from a popover opened inside this one: React hands its keys up here too.
    if (role === 'dialog') {
      trapTab(e, popRef.current)
      return
    }
    if (role !== 'menu') return
    const items = [...(popRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled])') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const go = (i: number) => {
      e.preventDefault()
      items[(i + items.length) % items.length]?.focus()
    }
    if (e.key === 'ArrowDown') go(at + 1)
    else if (e.key === 'ArrowUp') go(at < 0 ? items.length - 1 : at - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(items.length - 1)
    else if (e.key === 'Tab') close()
  }

  const t: TriggerProps = trigger?.props ?? {}
  // The callbacks handed to the trigger read refs when they run, not now.
  /* eslint-disable react-hooks/refs */
  const triggerEl =
    trigger &&
    cloneElement(trigger, {
      /* eslint-enable react-hooks/refs */
      // The trigger's own ref, if it had one, is not kept: none of the callers set one.
      ref: setTrigger,
      onClick: (e: React.MouseEvent) => {
        t.onClick?.(e)
        // A click before the hover's beat is up opens it as a click: leaving will not close it.
        window.clearTimeout(enterTimer.current)
        // The click that was meant to open it: it stays open, and the next click closes it.
        if (hover && leaveCloses.current) {
          leaveCloses.current = false
          return
        }
        setOpen(!open)
      },
      ...(hover
        ? {
            onPointerEnter: (e: React.PointerEvent) => {
              t.onPointerEnter?.(e)
              hoverIn(e)
            },
            onPointerLeave: (e: React.PointerEvent) => {
              t.onPointerLeave?.(e)
              hoverOut(e)
            },
          }
        : {}),
      'aria-expanded': open,
      'aria-haspopup': role === 'menu' ? 'menu' : role === 'listbox' ? 'listbox' : 'dialog',
    })

  return (
    <>
      {triggerEl}
      {present &&
        createPortal(
          <PopoverCtx.Provider value={{ close, owner: popId }}>
            <div
              ref={popRef}
              id={popId}
              data-owner={owner ?? undefined}
              data-leaving={open ? undefined : ''}
              aria-hidden={open ? undefined : true}
              role={role}
              aria-label={label}
              // A dialog with nothing to focus takes the focus itself, so Tab and Escape still reach it.
              tabIndex={role === 'dialog' ? -1 : undefined}
              data-side={pos?.side ?? 'bottom'}
              data-align={align}
              onKeyDown={onKey}
              onFocus={() => {
                hadFocus.current = true
              }}
              {...(hover ? { onPointerEnter: hoverIn, onPointerLeave: hoverOut } : {})}
              className={`d-pop fixed z-[260] outline-none ${role === 'menu' ? 'd-menu' : ''} ${className}`}
              style={{
                width,
                ...(pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' as const }),
              }}
            >
              {typeof shown === 'function' ? shown(close) : shown}
            </div>
          </PopoverCtx.Provider>,
          document.body,
        )}
    </>
  )
}

/**
 * A row in a menu. Picking it closes the menu first, then acts.
 */
export interface MenuItemProps {
  icon?: React.ReactNode
  onSelect?: () => void
  danger?: boolean
  kbd?: string
  checked?: boolean
  keepOpen?: boolean
  disabled?: boolean
  children: React.ReactNode
  hint?: React.ReactNode
}

export function MenuItem({
  icon,
  onSelect,
  danger = false,
  kbd,
  checked,
  keepOpen = false,
  disabled = false,
  hint,
  children,
}: MenuItemProps) {
  const { close } = usePopover()
  return (
    <button
      type="button"
      role={checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={checked === undefined ? undefined : checked}
      disabled={disabled}
      onClick={() => {
        if (!keepOpen) close()
        onSelect?.()
      }}
      className={`d-menu-item${danger ? ' is-danger' : ''}`}
    >
      {icon}
      <span className="flex-1 min-w-0 truncate">{children}</span>
      {hint && <span className="text-12 d-cell-faint shrink-0">{hint}</span>}
      {checked && (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="text-[var(--d-accent)]"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      )}
      {kbd && <span className="d-kbd">{kbd}</span>}
    </button>
  )
}

export const MenuSep = () => <div className="d-menu-sep" role="separator" />
export interface MenuLabelProps {
  children: React.ReactNode
}
export const MenuLabel = ({ children }: MenuLabelProps) => <div className="d-menu-label">{children}</div>
