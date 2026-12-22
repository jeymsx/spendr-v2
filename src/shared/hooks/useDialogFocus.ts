import { useEffect } from 'react'

import { keepTabInside } from '@/shared/ui/focus'

/**
 * A dialog's manners for the full-screen surfaces that are not a Sheet: focus
 * moves in when it opens, Tab stays inside, and focus goes back to whatever
 * opened it - unless something else has taken it by then, such as the page it
 * led to.
 */
export function useDialogFocus(
  ref: React.RefObject<HTMLElement | null>,
  active: boolean,
  /** False for one that focuses its own field. */
  { focusIn = true }: { focusIn?: boolean } = {},
) {
  useEffect(() => {
    if (!active) return
    const before = document.activeElement as HTMLElement | null
    const box = ref.current
    if (focusIn) box?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => keepTabInside(e, ref.current)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      const now = document.activeElement
      if (!now || now === document.body || box?.contains(now)) before?.focus?.({ preventScroll: true })
    }
  }, [ref, active, focusIn])
}
