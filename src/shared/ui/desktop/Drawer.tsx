import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { useEscape } from '@/shared/hooks/useEscape'

import { EASE_OUT, prefersReducedMotion } from '../motion'

import Btn from './Button'
import { IX } from './Icons'
import useFocusTrap from './useFocusTrap'

/** How long the drawer takes to leave: quicker than its 220ms entrance (pro.css `.d-drawer.is-exiting`). */
const EXIT_MS = 150

/** A form's first field takes the focus as the drawer opens; a field marked data-autofocus first of all. */
const FIRST_FIELD = [
  '[data-autofocus]',
  '.d-drawer-body input:not([type="hidden"]):not([disabled]):not([type="checkbox"]):not([type="radio"]), .d-drawer-body textarea:not([disabled])',
] as const

/**
 * A detail panel docked to the right of the window, over the page: a row's
 * details beside the table it came from, without leaving it.
 *
 * Escape and the scrim close it. Focus moves into it on open (a form's
 * first field, or the panel), Tab stays inside, and focus goes back to
 * where it was on close (ui/useFocusTrap). A phone sheet opened from inside
 * it (a confirm, a picker) sits above it, and Escape there closes only that.
 *
 * It stays on screen for a short exit after `open` goes false. One that is
 * taken off the page while open - a form at its own address, closed by Back or
 * by saving - leaves the same way: see `leaveBehind`.
 */
/**
 * The panel and its scrim, put back for as long as they take to leave. React
 * has let go of them by the time this runs, so they are only a picture: out
 * of reach of a pointer, the keyboard and a screen reader, and under any
 * panel that has taken their place. Each starts from how it looked when it
 * was taken away, so one closed while it was still sliding in turns round.
 */
function leaveBehind(parts: Array<{ el: HTMLElement; opacity: string; transform: string; to: string }>) {
  // Only in the computer's layout: the phone's has no rules for it.
  if (!document.documentElement.classList.contains('web')) return
  for (const { el, opacity, transform, to } of parts) {
    // Still there: React checking its effects in development, or hiding the page while part of it loads.
    if (el.isConnected || typeof (el as Partial<HTMLElement>).animate !== 'function') continue
    el.inert = true
    el.setAttribute('aria-hidden', 'true')
    el.style.pointerEvents = 'none'
    el.style.zIndex = '179'
    document.body.appendChild(el)
    const go = el.animate(
      [
        { opacity, transform },
        { opacity: 0, transform: to },
      ],
      { duration: EXIT_MS, easing: EASE_OUT, fill: 'forwards' },
    )
    const done = () => el.remove()
    go.finished.then(done, done)
  }
}

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  actions?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  width?: number
  label?: string
}

export default function Drawer({ open, onClose, title, actions, footer, children, width, label }: DrawerProps) {
  const ref = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  /* 'open' | 'exiting' | 'closed', a phase rather than a flag, as in
     shared/ui/Sheet.tsx: the render where `open` turns false must still
     draw the panel, or there is nothing left for the exit to animate. */
  const [phase, setPhase] = useState<'open' | 'exiting' | 'closed'>(open ? 'open' : 'closed')
  useEffect(() => {
    if (open) {
      // The phase has to outlive `open` by the exit's length; nothing known at render time says when that ends.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhase('open')
      return
    }
    setPhase(prev => (prev === 'closed' ? 'closed' : 'exiting'))
    const t = window.setTimeout(() => setPhase('closed'), EXIT_MS)
    return () => window.clearTimeout(t)
  }, [open])

  // How it looked is read before it is taken off the page, and it is put back once React is done.
  const openNow = useRef(open)
  useLayoutEffect(() => {
    openNow.current = open
  }, [open])
  useLayoutEffect(
    () => () => {
      if (!openNow.current || prefersReducedMotion()) return
      const parts = [
        { el: scrim.current, to: 'none' },
        { el: ref.current, to: 'translateX(12px)' },
      ].flatMap(({ el, to }) => {
        if (!el) return []
        const { opacity, transform } = getComputedStyle(el)
        return [{ el, opacity, transform, to }]
      })
      queueMicrotask(() => leaveBehind(parts))
    },
    [],
  )

  useFocusTrap(ref, open, FIRST_FIELD)

  useEscape(
    e => {
      if (e.defaultPrevented) return
      // A modal (a phone sheet) above the drawer owns Escape.
      if (document.querySelector('.sheet-panel')) return
      e.preventDefault()
      onClose()
    },
    { enabled: open },
  )

  if (!open && phase === 'closed') return null
  const exiting = !open
  return createPortal(
    <>
      <div
        ref={scrim}
        className={`d-drawer-scrim d-scrim${exiting ? ' is-exiting' : ''}`}
        onClick={exiting ? undefined : onClose}
        aria-hidden="true"
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label ?? (typeof title === 'string' ? title : undefined)}
        aria-hidden={exiting || undefined}
        tabIndex={-1}
        className={`d-drawer outline-none${exiting ? ' is-exiting' : ''}`}
        style={width ? { width: `min(${width}px, calc(100vw - 32px))` } : undefined}
      >
        <div className="d-drawer-head">
          <div className="min-w-0 text-[15px] font-semibold text-[var(--d-text)] truncate">{title}</div>
          <div className="flex items-center gap-1 shrink-0">
            {actions}
            <Btn variant="ghost" size="sm" icon={<IX size={16} />} label="Close" onClick={onClose} />
          </div>
        </div>
        <div className="d-drawer-body">{children}</div>
        {footer && <div className="d-drawer-foot">{footer}</div>}
      </div>
    </>,
    document.body,
  )
}
