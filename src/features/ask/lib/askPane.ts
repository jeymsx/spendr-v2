import { useSyncExternalStore } from 'react'

/** Whether the computer's Ask Spendr pane is open. This device's, and there again after a reload. */

const KEY = 'spendr-ask-open'
const listeners = new Set<() => void>()

function stored(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
let open = stored()

export function setAskOpen(next: boolean) {
  if (next === open) return
  open = next
  try {
    if (next) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    /* storage off */
  }
  for (const l of listeners) l()
}

export const useAskOpen = (): boolean =>
  useSyncExternalStore(
    fn => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => open,
    () => false,
  )
