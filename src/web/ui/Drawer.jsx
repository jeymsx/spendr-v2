import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Btn from './Button'
import { IX } from './icons'
import useFocusTrap from './useFocusTrap'

/** How long the drawer takes to leave: quicker than its 220ms entrance (pro.css `.d-drawer.is-exiting`). */
const EXIT_MS = 150

/** A form's first field takes the focus as the drawer opens; a field marked data-autofocus first of all. */
const FIRST_FIELD = /** @type {const} */ ([
  '[data-autofocus]',
  '.d-drawer-body input:not([type="hidden"]):not([disabled]):not([type="checkbox"]):not([type="radio"]), .d-drawer-body textarea:not([disabled])',
])

/**
 * A detail panel docked to the right of the window, over the page: a row's
 * details beside the table it came from, without leaving it.
 *
 * Escape and the scrim close it. Focus moves into it on open (a form's
 * first field, or the panel), Tab stays inside, and focus goes back to
 * where it was on close (ui/useFocusTrap). A phone sheet opened from inside
 * it (a confirm, a picker) sits above it, and Escape there closes only that.
 *
 * It stays on screen for a short exit after `open` goes false, so a caller
 * that keeps it rendered gets the slide out; one that unmounts it (a route
 * changing) closes at once.
 *
 * @param {{open: boolean, onClose: () => void, title?: import('react').ReactNode, actions?: import('react').ReactNode,
 *          footer?: import('react').ReactNode, children: import('react').ReactNode, width?: number, label?: string}} props
 */
export default function Drawer({ open, onClose, title, actions, footer, children, width, label }) {
  const ref = useRef(/** @type {HTMLDivElement|null} */ (null))
  /* 'open' | 'exiting' | 'closed', a phase rather than a flag, as in
     components/ui/Sheet.jsx: the render where `open` turns false must still
     draw the panel, or there is nothing left for the exit to animate. */
  const [phase, setPhase] = useState(open ? 'open' : 'closed')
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

  useFocusTrap(ref, open, FIRST_FIELD)

  useEffect(() => {
    if (!open) return
    const onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      // A modal (a phone sheet) above the drawer owns Escape.
      if (document.querySelector('.sheet-panel')) return
      e.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open && phase === 'closed') return null
  const exiting = !open
  return createPortal(
    <>
      <div className={`d-drawer-scrim d-scrim${exiting ? ' is-exiting' : ''}`} onClick={exiting ? undefined : onClose} aria-hidden="true" />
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
