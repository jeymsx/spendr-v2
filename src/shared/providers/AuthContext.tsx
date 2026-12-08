import { createContext, useContext, useEffect, useState } from 'react'

import { rememberDeveloper } from '@/shared/lib/developer'
import { dropStaleCaches } from '@/shared/lib/staleCaches'
import { getSupabase, needsSupabaseNow, storageKeyPrefix, supabaseLoaded } from '@/sync/supabase'

import type { Supabase } from '@/sync/supabase'
import type { Session, User } from '@supabase/supabase-js'

/** What useAuth() hands out. */
export interface AuthValue {
  /** undefined = still loading, null = not signed in, object = signed in */
  session: Session | null | undefined
  loading: boolean
  user: User | null
  signInWithGoogle: (opts?: { reauthenticate?: boolean }) => ReturnType<Supabase['auth']['signInWithOAuth']>
  signOut: () => ReturnType<Supabase['auth']['signOut']>
}

const AuthContext = createContext<AuthValue | null>(null)

/* Read once, at start-up, and the client's download started there and then
   when this device is signed in: its session is restored as soon as the
   module arrives, without waiting for the first render. */
const startsSignedIn = needsSupabaseNow()
if (startsSignedIn) getSupabase().catch(() => {})

export interface AuthProviderProps {
  children: React.ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  /* undefined = still loading, null = not signed in, object = signed in.
     With no session kept on this device and no sign-in coming back from
     Google, the answer is already known: signed out, and the client is not
     loaded until somebody signs in. */
  const [session, setSession] = useState<Session | null | undefined>(() => (startsSignedIn ? undefined : null))

  useEffect(() => {
    let ended = false
    let unsubscribe: (() => void) | undefined

    function attach(client: Supabase) {
      if (ended || unsubscribe) return
      // Hydrate with the current session (handles OAuth redirect tokens in URL)
      client.auth.getSession().then(({ data }) => {
        if (!ended) setSession(data.session ?? null)
      })

      // Keep session in sync with Supabase
      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, session) => {
        if (!ended) setSession(session ?? null)
      })
      unsubscribe = () => subscription.unsubscribe()
    }

    /* The client is loaded on first use (sync/supabase.ts): at start-up when
       this device is signed in (below), otherwise when somebody signs in.
       Whenever it arrives, this listens to it. */
    void supabaseLoaded.then(attach)
    /* Should it fail to arrive, the app goes on as signed out rather than
       waiting for good: everything local still works. */
    if (startsSignedIn) {
      getSupabase().catch(() => {
        if (!ended) setSession(s => (s === undefined ? null : s))
      })
    }

    /* Signed in from another tab: its session lands in this one's storage, so
       load the client, which picks it up. */
    const prefix = storageKeyPrefix()
    function onStorage(e: StorageEvent) {
      if (e.key?.startsWith(prefix) && e.newValue) void getSupabase()
    }
    window.addEventListener('storage', onStorage)

    return () => {
      ended = true
      unsubscribe?.()
      window.removeEventListener('storage', onStorage)
    }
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
  async function signInWithGoogle({ reauthenticate = false }: { reauthenticate?: boolean } = {}) {
    const client = await getSupabase()
    return client.auth.signInWithOAuth({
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
    const client = await getSupabase()
    return client.auth.signOut({ scope: 'local' })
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

/** The sign-in, or null outside an AuthProvider: for a component also drawn on its own, as in a test. */
export function useAuthIfAny() {
  return useContext(AuthContext)
}
