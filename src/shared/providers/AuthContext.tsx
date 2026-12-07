import { createContext, useContext, useEffect, useState } from 'react'

import { rememberDeveloper } from '@/shared/lib/developer'
import { dropStaleCaches } from '@/shared/lib/staleCaches'
import { supabase } from '@/sync/supabase'

import type { Session, User } from '@supabase/supabase-js'

/** What useAuth() hands out. */
export interface AuthValue {
  /** undefined = still loading, null = not signed in, object = signed in */
  session: Session | null | undefined
  loading: boolean
  user: User | null
  signInWithGoogle: (opts?: { reauthenticate?: boolean }) => ReturnType<typeof supabase.auth.signInWithOAuth>
  signOut: () => ReturnType<typeof supabase.auth.signOut>
}

const AuthContext = createContext<AuthValue | null>(null)

export interface AuthProviderProps {
  children: React.ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  // undefined = still loading, null = not signed in, object = signed in
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    // Hydrate with the current session (handles OAuth redirect tokens in URL)
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null)
    })

    // Keep session in sync with Supabase
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  // A device signed in as the developer is the developer's from then on (shared/lib/developer.ts).
  useEffect(() => {
    rememberDeveloper(session?.user?.email)
  }, [session])

  /**
   * @param [opts]  `reauthenticate`: make Google
   *   ask for the password again, not just pick the account it remembers. For
   *   the App lock's "Forgot? Sign in again", which turns the lock off - an
   *   account Google keeps signed in on the phone would otherwise be one tap
   *   from anybody holding it.
   */
  function signInWithGoogle({ reauthenticate = false }: { reauthenticate?: boolean } = {}) {
    return supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        ...(reauthenticate ? { queryParams: { prompt: 'login' } } : {}),
      },
    })
  }

  async function signOut() {
    /* A device that signs out stops getting this person's reminders - its
       push address is theirs until it is removed, and nothing else would
       remove it. Best-effort and bounded: signing out must work offline, so
       a slow or failed cleanup never holds it up. Imported on demand to keep
       the push code off the start-up path. */
    const uid = session?.user?.id
    if (uid) {
      try {
        const push = await import('@/features/notifications/lib/push')
        if (await push.remindersOn()) {
          await Promise.race([push.disableReminders(uid), new Promise(resolve => setTimeout(resolve, 4000))])
        }
      } catch (e) {
        console.warn(
          '[auth] could not turn reminders off before signing out:',
          (e as { message?: unknown } | null)?.message ?? e,
        )
      }
    }
    // A copy of the cloud an old service worker kept goes with the session (shared/lib/staleCaches.ts).
    await dropStaleCaches()
    return supabase.auth.signOut({ scope: 'local' })
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        loading: session === undefined,
        user: session?.user ?? null,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
