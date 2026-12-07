import { createClient } from '@supabase/supabase-js'

import { fetchWithTimeout } from './supabase'

/**
 * The client itself. Only sync/supabase.ts imports this, and only on demand
 * (getSupabase), so supabase-js stays out of the start-up bundle.
 *
 * createClient throws outright on an empty URL. An unset env var therefore
 * used to take the entire app down to a blank screen instead of just
 * disabling sync - the opposite of the offline-first behaviour the warning in
 * sync/supabase.ts promises. The placeholder keeps construction valid.
 * getSession() reads from localStorage and resolves to null without touching
 * the network, so the app mounts and every local feature works; only requests
 * that genuinely need a backend fail, and those are already gated behind a
 * signed-in user.
 */
export function createSupabase(url: string, key: string) {
  return createClient(url || 'http://localhost/unconfigured', key || 'unconfigured', {
    global: { fetch: fetchWithTimeout },
  })
}

export type Supabase = ReturnType<typeof createSupabase>
