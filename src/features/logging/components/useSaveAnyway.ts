import { useRef } from 'react'

/** A Sheet's exit, and a little over. */
const AFTER_EXIT = 260

/**
 * "Save anyway" on a warning: close it, then save once it has gone - once,
 * however many times the button is pressed on the way out.
 */
export function useSaveAnyway(onClose: () => void, onSaveAnyway: () => void) {
  const waiting = useRef(false)
  return () => {
    if (waiting.current) return
    waiting.current = true
    onClose()
    setTimeout(() => {
      waiting.current = false
      onSaveAnyway()
    }, AFTER_EXIT)
  }
}
