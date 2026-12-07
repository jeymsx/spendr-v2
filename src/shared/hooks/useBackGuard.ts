import { useCallback, useEffect, useRef, useState } from 'react'

import { createGuard, leaveThen } from '@/shared/lib/backGuard'

/**
 * Answer system Back while `active` (shared/lib/backGuard.ts). `onBack` runs when
 * Back is pressed with this on top; return 'stay' to keep answering it - a
 * sheet that cannot be dismissed while it saves.
 *
 * Arming waits a tick, so StrictMode's rehearsal mount in development, which
 * runs every effect twice, cannot push two entries for one sheet.
 */
export function useBackGuard(active: boolean, onBack: () => 'stay' | void, { form = false }: { form?: boolean } = {}) {
  const onBackRef = useRef(onBack)
  useEffect(() => {
    onBackRef.current = onBack
  })
  const guardRef = useRef<ReturnType<typeof createGuard> | null>(null)

  useEffect(() => {
    const g: ReturnType<typeof createGuard> = createGuard({
      form,
      onBack: () => {
        if (onBackRef.current?.() === 'stay') g.set(true)
      },
    })
    guardRef.current = g
    return () => {
      g.drop()
      guardRef.current = null
    }
  }, [form])

  useEffect(() => {
    const g = guardRef.current
    if (!g) return
    if (!active) {
      g.set(false)
      return
    }
    const t = setTimeout(() => g.set(true), 0)
    return () => clearTimeout(t)
  }, [active])
}

/**
 * Whether a form's fields have moved since it was filled in - for a form
 * that loads its values (an edit) or sets defaults a moment after it opens.
 * The first `values` seen once `ready` is true are the baseline; anything
 * different from them after is a change. `ready` going false starts over.
 */
export function useChangedSince(values: unknown[], ready: boolean) {
  const key = JSON.stringify(values)
  const [base, setBase] = useState<string | null>(null)
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!ready) {
      setBase(null)
      /* eslint-enable react-hooks/set-state-in-effect */
      return
    }
    setBase(b => (b === null ? key : b))
  }, [ready, key])
  return ready && base !== null && key !== base
}

/**
 * A page-sized form that asks before its input is thrown away - by its Back
 * button, the edge swipe (which presses that button) or system Back.
 *
 * `tryLeave()` goes back at once when nothing would be lost, and otherwise
 * asks (render <DiscardSheet open={asking} onKeep={keep} onDiscard={discard}>).
 * `leave(fn)` is for leaving on purpose, after a save: it takes the guard's
 * history entry off first, so the navigation that follows leaves the page
 * rather than spending that entry - or replacing it, which left the form in
 * the history for Back to reopen.
 *
 * @param dirty   whether anything would be lost
 * @param goBack  the form's own way back
 */
export function useLeaveGuard(dirty: boolean, goBack: () => void) {
  const [asking, setAsking] = useState(false)
  const goBackRef = useRef(goBack)
  useEffect(() => {
    goBackRef.current = goBack
  })

  // System Back, with something typed: the question, not the page behind.
  useBackGuard(
    dirty && !asking,
    () => {
      setAsking(true)
    },
    { form: true },
  )

  const leave = useCallback((fn: () => void) => leaveThen(fn), [])

  const tryLeave = useCallback(() => {
    if (dirty) setAsking(true)
    else leaveThen(() => goBackRef.current?.())
  }, [dirty])

  const keep = useCallback(() => setAsking(false), [])
  const discard = useCallback(() => {
    setAsking(false)
    leaveThen(() => goBackRef.current?.())
  }, [])

  return { asking, tryLeave, leave, keep, discard }
}
