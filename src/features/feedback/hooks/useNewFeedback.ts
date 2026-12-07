import { useEffect, useState } from 'react'

import { countNewFeedback } from '@/features/feedback/lib/feedback'
import { useIsDeveloper } from '@/shared/hooks/useIsDeveloper'
import { useAuth } from '@/shared/providers/AuthContext'
import { isSupabaseConfigured } from '@/sync/supabase'

/**
 * How many reports are waiting to be read, for the developer's Settings row -
 * looked up when Settings opens and when the app comes back to the front.
 * Null for everyone else, and while it is not known.
 */
export function useNewFeedback(): number | null {
  const developer = useIsDeveloper()
  const { user } = useAuth()
  const [count, setCount] = useState<number | null>(null)
  const able = developer && !!user && isSupabaseConfigured

  useEffect(() => {
    if (!able) return
    let live = true
    const look = () =>
      countNewFeedback().then(
        n => {
          if (live) setCount(n)
        },
        () => {},
      )
    look()
    const onVisible = () => {
      if (document.visibilityState === 'visible') look()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [able])

  return able ? count : null
}
