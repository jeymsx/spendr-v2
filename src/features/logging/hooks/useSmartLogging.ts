import { useCallback } from 'react'

import db from '@/db/db'
import { SMART_LOGGING_KEY } from '@/features/logging/lib/smart/smartLogging'
import { useMeta } from '@/shared/hooks/useTable'
import { useAuthIfAny } from '@/shared/providers/AuthContext'
import { isSupabaseConfigured } from '@/sync/supabase'

export interface SmartLogging {
  /** This copy of the app has a server at all. */
  possible: boolean
  /** The server answers only somebody signed in. */
  signedIn: boolean
  /** Chosen, and signed in: things may be sent. */
  on: boolean
  /** Turned on or off at least once. */
  answered: boolean
  set: (on: boolean) => Promise<unknown>
}

/** Whether smart logging may be used, and its switch (lib/smart/smartLogging.ts). */
export function useSmartLogging(): SmartLogging {
  const chosen = useMeta<boolean>(SMART_LOGGING_KEY)
  const signedIn = !!useAuthIfAny()?.user
  const set = useCallback(
    (on: boolean) => db.meta.put({ key: SMART_LOGGING_KEY, value: on, updatedAt: new Date().toISOString() }),
    [],
  )
  return {
    possible: isSupabaseConfigured,
    signedIn,
    on: isSupabaseConfigured && signedIn && chosen === true,
    answered: typeof chosen === 'boolean',
    set,
  }
}
