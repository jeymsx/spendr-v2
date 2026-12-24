import { useEffect, useState } from 'react'

/**
 * Whether something that opens and closes is still drawn: while it is open,
 * and for `ms` after, so it is seen leaving. Opened again inside that time it
 * is the same element, and its transition turns round from where it is.
 */
export function usePresent(open: boolean, ms: number): boolean {
  const [gone, setGone] = useState(!open)
  if (open && gone) setGone(false)
  useEffect(() => {
    if (open) return
    const t = window.setTimeout(() => setGone(true), ms)
    return () => window.clearTimeout(t)
  }, [open, ms])
  return open || !gone
}

/**
 * What it showed while it was open, kept for as long as it leaves: by then
 * its caller has let go of it, and a question would lose its words on the
 * way out.
 */
export function useKept<T>(open: boolean, value: T): T {
  // Wrapped, since a value here can be a function, which a setter would call.
  const [kept, setKept] = useState<{ value: T }>({ value })
  if (open && kept.value !== value) setKept({ value })
  return open ? value : kept.value
}
