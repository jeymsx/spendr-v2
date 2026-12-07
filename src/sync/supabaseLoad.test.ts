// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The client is loaded on first use (sync/supabase.ts). A launch that is
 * signed in, or is Google's sign-in coming back, must still load it at once,
 * or the session would not be restored; anybody else never downloads it.
 */

async function load() {
  vi.resetModules()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdefgh.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon')
  return import('./supabase')
}

describe('loading the Supabase client', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, '', '/')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    localStorage.clear()
    window.history.replaceState(null, '', '/')
  })

  it('waits on a device with no session', async () => {
    const { needsSupabaseNow } = await load()
    expect(needsSupabaseNow()).toBe(false)
  })

  it("loads at once when supabase-js's session is kept here", async () => {
    const { needsSupabaseNow, storageKeyPrefix } = await load()
    expect(storageKeyPrefix()).toBe('sb-abcdefgh-auth-token')
    localStorage.setItem('sb-abcdefgh-auth-token', '{}')
    expect(needsSupabaseNow()).toBe(true)
  })

  it("ignores another project's session", async () => {
    const { needsSupabaseNow } = await load()
    localStorage.setItem('sb-otherproj-auth-token', '{}')
    expect(needsSupabaseNow()).toBe(false)
  })

  it("loads at once when Google's sign-in comes back", async () => {
    const { needsSupabaseNow } = await load()
    window.history.replaceState(null, '', '/#access_token=x&refresh_token=y')
    expect(needsSupabaseNow()).toBe(true)
    window.history.replaceState(null, '', '/?code=abc')
    expect(needsSupabaseNow()).toBe(true)
  })

  it('hands every caller the same client, and says when it has arrived', async () => {
    const { getSupabase, supabaseLoaded } = await load()
    const [a, b] = await Promise.all([getSupabase(), getSupabase()])
    expect(a).toBe(b)
    expect(await supabaseLoaded).toBe(a)
  })
})
