import { useCallback } from 'react'

import db from '@/db/db'
import { ADVICE_KEY } from '@/features/ask/lib/advice/advice'
import { useSmartLogging } from '@/features/logging/hooks/useSmartLogging'
import { useMeta } from '@/shared/hooks/useTable'

export interface Advice {
  possible: boolean
  signedIn: boolean
  /** Chosen on this device, with smart reading on: totals may be sent. */
  on: boolean
  /** Turned on or off here at least once. */
  answered: boolean
  /** Turning it on turns smart reading on, which reads the question first. */
  set: (on: boolean) => Promise<unknown>
}

/** Whether Ask Spendr may send totals for advice, and its switch (lib/advice/advice.ts). */
export function useAdvice(): Advice {
  const chosen = useMeta<boolean>(ADVICE_KEY)
  const { possible, signedIn, on: reading, set: setReading } = useSmartLogging()
  const set = useCallback(
    async (on: boolean) => {
      if (on && !reading) await setReading(true)
      await db.meta.put({ key: ADVICE_KEY, value: on, updatedAt: new Date().toISOString() })
    },
    [reading, setReading],
  )
  return { possible, signedIn, on: reading && chosen === true, answered: typeof chosen === 'boolean', set }
}
