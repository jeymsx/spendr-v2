import type { Supabase } from './supabaseClient'

export type { Supabase }

const url = import.meta.env.VITE_SUPABASE_URL ?? ''
const key = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

/** False when the env vars are missing — sync and auth can't work. */
export const isSupabaseConfigured = Boolean(url && key)

if (!isSupabaseConfigured) {
  console.warn(
    '[Supabase] VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not set. ' +
      'Sync and sign-in are unavailable; the app runs offline-only against IndexedDB.',
  )
}

/* The client lives in its own module, loaded on first use. supabase-js is
   about a hundred kilobytes, and a first visit, or anybody who never signs in,
   has no use for it: imported here, it was fetched and parsed before the first
   screen on every launch. */
let loading: Promise<Supabase> | null = null
let markLoaded: (client: Supabase) => void = () => {}

/** Settles when the client has loaded, without loading it: for whoever listens to it (AuthContext). */
export const supabaseLoaded = new Promise<Supabase>(resolve => {
  markLoaded = resolve
})

/** The Supabase client, loading it the first time it is asked for. */
export function getSupabase(): Promise<Supabase> {
  loading ??= import('./supabaseClient').then(
    m => {
      const client = m.createSupabase(url, key)
      markLoaded(client)
      return client
    },
    (err: unknown) => {
      // A failed download (offline, before the service worker had it) is tried again next time.
      loading = null
      throw err
    },
  )
  return loading
}

/**
 * Whether this launch needs the client straight away: a session is kept on
 * this device, or the address is Google's sign-in coming back. Read before
 * anything else so a signed-in launch restores its session as promptly as it
 * did when the client was part of the start-up bundle.
 *
 * The key is supabase-js's own default, `sb-<project ref>-auth-token` (its
 * `-user` and `-code-verifier` companions start the same way).
 */
export function needsSupabaseNow(): boolean {
  if (!isSupabaseConfigured || typeof window === 'undefined') return false
  try {
    const address = window.location.hash + window.location.search
    if (/[#&?](access_token|error_description|code)=/.test(address)) return true
    const prefix = storageKeyPrefix()
    for (let i = 0; i < localStorage.length; i++) {
      if (localStorage.key(i)?.startsWith(prefix)) return true
    }
  } catch {
    // Storage that cannot be read: load the client, which is what always happened.
    return true
  }
  return false
}

/** supabase-js's default storage key for this project, which a sign-in elsewhere writes. */
export function storageKeyPrefix(): string {
  if (!isSupabaseConfigured) return 'sb-unconfigured-auth-token'
  return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`
}

/** How long one request to the cloud may take before it is given up on. */
export const REQUEST_TIMEOUT_MS = 20_000

/**
 * fetch, given up on after REQUEST_TIMEOUT_MS.
 *
 * Nothing else gave up on a request. One that hung - started as a phone's
 * connection came back, and never answered - held the sync it belonged to
 * open for good, and every sync after it waited behind that one: an expense
 * saved offline sat on the phone, and live changes stopped arriving, until
 * the app was reloaded. Failing it lets that sync end as failed, and the next
 * one runs. A caller's own signal still works, and still wins.
 */
export function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}) {
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(new Error('The request took too long')), REQUEST_TIMEOUT_MS)
  const theirs = init.signal
  if (theirs) {
    if (theirs.aborted) timeout.abort(theirs.reason)
    else theirs.addEventListener('abort', () => timeout.abort(theirs.reason), { once: true })
  }
  return fetch(input, { ...init, signal: timeout.signal }).finally(() => clearTimeout(timer))
}
