import { useEffect, useLayoutEffect, useRef } from 'react'

/**
 * Calls `onEscape` when Escape is pressed, while `enabled`.
 *
 * Fifteen overlays each wrote this listener by hand. They differed in the
 * ways that matter (window or document, capture or bubble, whether the key
 * is swallowed), so those are options here rather than one guessed default:
 * moving a listener onto this hook keeps where it listens and when it runs.
 *
 * - `target`: `window` (the default) or `document`. A document listener
 *   runs before a window one in the bubble phase, so an overlay that relied
 *   on going first keeps `document`.
 * - `capture`: listen on the way down, ahead of every bubble-phase
 *   listener. The modal dialogs use it so their Escape is not also read by
 *   the drawer or page underneath.
 *
 * The handler gets the event, so a caller decides for itself whether to
 * `preventDefault()`, `stopPropagation()`, or step aside when a sheet above
 * it owns the key (`e.defaultPrevented`, `.sheet-panel`).
 *
 * The latest `onEscape` is read through a ref, so passing an inline arrow
 * does not tear the listener down and add it again on every render.
 *
 * Listeners that also handle arrows or Tab (the guide, the story, the note
 * menus, Sheet's focus trap) keep their own: one listener reading several
 * keys is clearer than two listeners racing for the same event.
 */
export interface UseEscapeOptions {
  enabled?: boolean
  capture?: boolean
  target?: 'window' | 'document'
}

export function useEscape(
  onEscape: (e: KeyboardEvent) => void,
  { enabled = true, capture = false, target = 'window' }: UseEscapeOptions = {},
) {
  const handler = useRef(onEscape)
  useLayoutEffect(() => {
    handler.current = onEscape
  })

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handler.current(e)
    }
    if (target === 'document') {
      document.addEventListener('keydown', onKey, capture)
      return () => document.removeEventListener('keydown', onKey, capture)
    }
    window.addEventListener('keydown', onKey, capture)
    return () => window.removeEventListener('keydown', onKey, capture)
  }, [enabled, capture, target])
}

export default useEscape
