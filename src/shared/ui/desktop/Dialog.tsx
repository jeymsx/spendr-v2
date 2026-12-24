import { useRef } from 'react'
import { createPortal } from 'react-dom'

import { useEscape } from '@/shared/hooks/useEscape'
import { useKept, usePresent } from '@/shared/hooks/useLeaving'

import { cx } from '../cx'

import useFocusTrap from './useFocusTrap'

/** Only what asks for it: a confirm should not land on its destructive button by itself. */
const AUTOFOCUS = ['[data-autofocus]'] as const

/** How long it takes to leave: a phone sheet shown as a dialog takes the same (pro.css `.d-modal[data-leaving]`). */
const EXIT_MS = 140

/**
 * A small centred dialog: a question and its answers. For a confirm before
 * something destructive, or a short form.
 *
 * Escape and the scrim cancel. Focus moves to the dialog's first element
 * marked `data-autofocus`, or the dialog itself; Tab stays inside; and focus
 * goes back on close (ui/useFocusTrap). It enters as a phone sheet shown as
 * a dialog does (pro.css `.d-modal`), and leaves as one does, so every modal
 * on a computer comes and goes the same way. The page behind can be pressed
 * from the moment it starts to leave.
 */
export interface DialogProps {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  children?: React.ReactNode
  actions?: React.ReactNode
  width?: number
}

export default function Dialog({ open, onClose, title, children, actions, width = 420 }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref, open, AUTOFOCUS)
  useEscape(
    e => {
      e.preventDefault()
      e.stopPropagation()
      onClose()
    },
    { enabled: open, capture: true },
  )
  const present = usePresent(open, EXIT_MS)
  const shown = {
    title: useKept(open, title),
    children: useKept(open, children),
    actions: useKept(open, actions),
  }
  if (!present) return null
  const leaving = open ? undefined : ''
  return createPortal(
    <div
      className={cx('fixed inset-0 z-[290] flex items-center justify-center p-6', !open && 'pointer-events-none')}
      aria-hidden={open ? undefined : true}
    >
      <div className="d-scrim absolute inset-0" data-leaving={leaving} onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={typeof shown.title === 'string' ? shown.title : undefined}
        tabIndex={-1}
        data-leaving={leaving}
        className="d-pop d-modal relative w-full outline-none"
        style={{ maxWidth: width }}
      >
        <div className="px-5 pt-5 pb-1">
          <h2 className="text-[15px] font-semibold text-[var(--d-text)]">{shown.title}</h2>
          {shown.children && (
            <div className="mt-2 text-13 text-[var(--d-text-2)] leading-relaxed">{shown.children}</div>
          )}
        </div>
        {shown.actions && <div className="flex justify-end gap-2 px-5 pt-4 pb-5">{shown.actions}</div>}
      </div>
    </div>,
    document.body,
  )
}
