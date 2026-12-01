import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import useFocusTrap from './useFocusTrap'

/** Only what asks for it: a confirm should not land on its destructive button by itself. */
const AUTOFOCUS = /** @type {const} */ (['[data-autofocus]'])

/**
 * A small centred dialog: a question and its answers. For a confirm before
 * something destructive, or a short form.
 *
 * Escape and the scrim cancel. Focus moves to the dialog's first element
 * marked `data-autofocus`, or the dialog itself; Tab stays inside; and focus
 * goes back on close (ui/useFocusTrap). It enters as a phone sheet shown as
 * a dialog does (pro.css `.d-modal`), so every modal on a computer arrives
 * the same way.
 *
 * @param {{open: boolean, onClose: () => void, title: import('react').ReactNode, children?: import('react').ReactNode,
 *          actions?: import('react').ReactNode, width?: number}} props
 */
export default function Dialog({ open, onClose, title, children, actions, width = 420 }) {
  const ref = useRef(/** @type {HTMLDivElement|null} */ (null))
  useFocusTrap(ref, open, AUTOFOCUS)
  useEffect(() => {
    if (!open) return
    const onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose() }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[290] flex items-center justify-center p-6">
      <div className="d-scrim absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
        className="d-pop d-modal relative w-full outline-none"
        style={{ maxWidth: width }}
      >
        <div className="px-5 pt-5 pb-1">
          <h2 className="text-[15px] font-semibold text-[var(--d-text)]">{title}</h2>
          {children && <div className="mt-2 text-13 text-[var(--d-text-2)] leading-relaxed">{children}</div>}
        </div>
        {actions && <div className="flex justify-end gap-2 px-5 pt-4 pb-5">{actions}</div>}
      </div>
    </div>,
    document.body,
  )
}
