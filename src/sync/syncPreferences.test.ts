import { describe, it, expect, vi, beforeEach } from 'vitest'

import type { MetaRow, Transaction } from '@/types'

/**
 * The bug this pins: a preference you changed was reverted by the next sync.
 *
 * pullPreferences used to write the remote value over the local one with no
 * comparison at all, and fullSync pulls BEFORE it pushes. So the sequence was:
 *
 *   1. turn on "Skip confirmation"        local = true, remote still false
 *   2. switch away and back               SyncManager syncs on window focus
 *   3. pull writes remote false over it   local = false
 *   4. push sends false                   remote = false
 *
 * The setting was off again on both devices, and the confirm sheet you had
 * turned off came back. Same path for the display name and the currency.
 *
 * Every other table in sync.ts already resolved this by comparing updated_at
 * and taking the newer row; preferences were the one place that did not, and
 * could not, because nothing stamped the local side. Now three writers do.
 */

const metaStore = new Map<string, MetaRow>()
const remote: { row: Record<string, unknown> | null; error: { code: string; message?: string } | null } = {
  row: null,
  error: null,
}

vi.mock('@/db/db', () => ({
  default: {
    meta: {
      get: async (k: string) => metaStore.get(k),
      put: async (r: MetaRow) => {
        metaStore.set(r.key, r)
        return r.key
      },
    },
  },
  UNSYNCED: 0,
  SYNCED: 1,
  dbReady: Promise.resolve(),
  getUnsyncedTxs: async (): Promise<Transaction[]> => [],
}))

vi.mock('./supabase', () => ({
  getSupabase: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: remote.row, error: remote.error }),
        }),
      }),
    }),
  }),
}))

const { pullPreferences } = await import('./sync')

const OLD = '2026-09-01T00:00:00.000Z'
const NEW = '2026-09-12T00:00:00.000Z'

beforeEach(() => {
  metaStore.clear()
  remote.row = null
  remote.error = null
})

describe('pullPreferences', () => {
  it('takes the remote value when the local one is older', () => {
    metaStore.set('skipConfirm', { key: 'skipConfirm', value: false, updatedAt: OLD })
    remote.row = { skip_confirm: true, updated_at: NEW }
    return pullPreferences('u1').then(() => {
      expect(metaStore.get('skipConfirm')!.value).toBe(true)
    })
  })

  /** The bug, exactly: local turned on, remote not yet told. */
  it('KEEPS a local change the server has not heard about yet', async () => {
    metaStore.set('skipConfirm', { key: 'skipConfirm', value: true, updatedAt: NEW })
    remote.row = { skip_confirm: false, updated_at: OLD }
    await pullPreferences('u1')
    expect(metaStore.get('skipConfirm')!.value).toBe(true)
  })

  /* The row has one time for everything in it. A device that changed its
     currency sends its old answer about smart logging along, stamped as new. */
  it('takes the newest answer about smart logging, not the newest row', async () => {
    metaStore.set('smartLogging', { key: 'smartLogging', value: false, updatedAt: NEW })
    remote.row = { currency: 'SGD', smart_logging: { on: true, at: OLD }, updated_at: '2026-09-20T00:00:00.000Z' }
    await pullPreferences('u1')
    expect(metaStore.get('currency')!.value).toBe('SGD')
    expect(metaStore.get('smartLogging')!.value).toBe(false)

    remote.row = { smart_logging: { on: true, at: '2026-09-21T00:00:00.000Z' }, updated_at: OLD }
    await pullPreferences('u1')
    expect(metaStore.get('smartLogging')!.value).toBe(true)
  })

  it('never turns smart logging on from something that is not an answer', async () => {
    for (const smart_logging of [true, 'yes', { on: 'true', at: NEW }, { on: true }, { on: true, at: 'soon' }, null]) {
      remote.row = { smart_logging, updated_at: NEW }
      await pullPreferences('u1')
      expect(metaStore.has('smartLogging')).toBe(false)
    }
  })

  it('keeps a locally-changed display name and currency too', async () => {
    metaStore.set('displayName', { key: 'displayName', value: 'James', updatedAt: NEW })
    metaStore.set('currency', { key: 'currency', value: 'SGD', updatedAt: NEW })
    remote.row = { display_name: 'Old Name', currency: 'PHP', updated_at: OLD }
    await pullPreferences('u1')
    expect(metaStore.get('displayName')!.value).toBe('James')
    expect(metaStore.get('currency')!.value).toBe('SGD')
  })

  /**
   * A local row with no stamp predates this fix, so the remote value is the
   * only information there is and it wins. Anything else would strand an old
   * device on whatever it happened to hold.
   */
  it('lets the remote win when the local row carries no stamp', async () => {
    metaStore.set('skipConfirm', { key: 'skipConfirm', value: false })
    remote.row = { skip_confirm: true, updated_at: OLD }
    await pullPreferences('u1')
    expect(metaStore.get('skipConfirm')!.value).toBe(true)
  })

  it('writes a preference this device has never had', async () => {
    remote.row = { skip_confirm: true, display_name: 'James', currency: 'PHP', updated_at: OLD }
    await pullPreferences('u1')
    expect(metaStore.get('skipConfirm')!.value).toBe(true)
    expect(metaStore.get('displayName')!.value).toBe('James')
  })

  it('carries the remote stamp onto what it writes, so the next pull can compare', async () => {
    remote.row = { skip_confirm: true, updated_at: OLD }
    await pullPreferences('u1')
    expect(metaStore.get('skipConfirm')!.updatedAt).toBe(OLD)
  })

  it('keeps userName in step with displayName, which the profile row reads', async () => {
    remote.row = { display_name: 'James', updated_at: NEW }
    await pullPreferences('u1')
    expect(metaStore.get('userName')!.value).toBe('James')
  })

  it('does nothing at all on a first sign-in with no row yet', async () => {
    remote.row = null
    remote.error = { code: 'PGRST116' }
    await pullPreferences('u1')
    expect(metaStore.size).toBe(0)
  })

  /* The colours sit in localStorage, with no time beside them, so a colour
     picked while signed in went back to the old one at the next open. */
  it('keeps a theme and accent chosen here that the server has not heard about', async () => {
    const kept = new Map([
      ['spendr-theme', 'light'],
      ['accentColor', '#111111'],
      ['spendr-theme-at', NEW],
      ['spendr-accent-at', NEW],
    ])
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
    })
    remote.row = { theme: 'dark', accent_color: '#222222', updated_at: OLD }
    await pullPreferences('u1')
    expect([kept.get('spendr-theme'), kept.get('accentColor')]).toEqual(['light', '#111111'])

    // Chosen before the server's: the server's wins. And on a first sync with an account, always.
    kept.set('spendr-theme-at', OLD)
    remote.row = { ...remote.row, updated_at: '2026-09-05T00:00:00.000Z' }
    await pullPreferences('u1')
    expect([kept.get('spendr-theme'), kept.get('accentColor')]).toEqual(['dark', '#111111'])
    await pullPreferences('u1', { first: true })
    expect(kept.get('accentColor')).toBe('#222222')
    vi.unstubAllGlobals()
  })

  it('throws on a real error rather than silently keeping stale settings', async () => {
    remote.error = { code: '500', message: 'boom' }
    await expect(pullPreferences('u1')).rejects.toThrow(/user_preferences pull/)
  })

  /* The daily check-in has to agree on every device, or the one that does
     not know about it deletes the other's nudges on its next upload. */
  it('brings the daily check-in across, and carries "off" too', async () => {
    remote.row = { daily_nudge: '20:30', updated_at: NEW }
    await pullPreferences('u1')
    expect(metaStore.get('dailyNudge')!.value).toBe('20:30')

    remote.row = { daily_nudge: 'off', updated_at: '2026-09-20T00:00:00.000Z' }
    await pullPreferences('u1')
    expect(metaStore.get('dailyNudge')!.value).toBe('off')
  })

  it('keeps a check-in time chosen here that the server has not heard about', async () => {
    metaStore.set('dailyNudge', { key: 'dailyNudge', value: '21:00', updatedAt: NEW })
    remote.row = { daily_nudge: 'off', updated_at: OLD }
    await pullPreferences('u1')
    expect(metaStore.get('dailyNudge')!.value).toBe('21:00')
  })

  /* 025: the Forecast settings and the floor travel, so the phone and the
     laptop forecast the same way - checked on the way in, so a row from a
     newer version cannot break the forecast. */
  it('brings the forecast settings and the floor across, cleaned up', async () => {
    remote.row = {
      forecast_settings: { income: 'history', lookback: '12m', bogus: 1, ignored: ['pay:Income:', 7] },
      forecast_floor: '2500',
      updated_at: NEW,
    }
    await pullPreferences('u1')
    const s = metaStore.get('forecastSettings')!.value as Record<string, unknown>
    expect(s.income).toBe('history')
    expect(s.lookback).toBe('12m')
    expect(s.ignored).toEqual(['pay:Income:'])
    expect('bogus' in s).toBe(false)
    expect(metaStore.get('forecastFloor')!.value).toBe(2500)
  })

  it('keeps forecast settings changed here that the server has not heard about', async () => {
    metaStore.set('forecastSettings', { key: 'forecastSettings', value: { income: 'recurring' }, updatedAt: NEW })
    remote.row = { forecast_settings: { income: 'both' }, updated_at: OLD }
    await pullPreferences('u1')
    expect((metaStore.get('forecastSettings')!.value as { income?: string }).income).toBe('recurring')
  })

  /* 042: the plan for this payday, so the phone and the laptop say the same
     is left to spend - checked on the way in, like the rest. */
  it('brings the payday plan across, cleaned up, unless one was made here since', async () => {
    const plan = {
      from: '2026-12-15',
      until: '2026-12-30',
      keep: 0,
      savings: 5000,
      cards: { c1: { choice: 'half', putOff: 3800, through: '2026-12-11' }, c2: { choice: 'most' } },
      lines: [
        { id: 'a', name: 'Gifts', amount: 900 },
        { id: 'b', name: '', amount: 50 },
      ],
      currency: 'PHP',
      madeAt: NEW,
    }
    remote.row = { payday_plan: plan, updated_at: NEW }
    await pullPreferences('u1')
    expect(metaStore.get('paydayPlan')!.value).toEqual({
      ...plan,
      cards: { c1: plan.cards.c1 },
      lines: [plan.lines[0]],
    })

    const mine = { ...plan, savings: 7000 }
    metaStore.set('paydayPlan', { key: 'paydayPlan', value: mine, updatedAt: '2026-09-15T00:00:00.000Z' })
    await pullPreferences('u1')
    expect(metaStore.get('paydayPlan')!.value).toEqual(mine)
  })

  it('leaves a plan alone when the server has none, or one it cannot read', async () => {
    const mine = { key: 'paydayPlan', value: { savings: 1 }, updatedAt: OLD }
    metaStore.set('paydayPlan', mine)
    remote.row = { payday_plan: null, updated_at: NEW }
    await pullPreferences('u1')
    remote.row = { payday_plan: { from: 'soon' }, updated_at: NEW }
    await pullPreferences('u1')
    expect(metaStore.get('paydayPlan')).toEqual(mine)
  })

  /* 029: the Trend chart's settings travel the same way. */
  it('brings the trend settings across, cleaned up', async () => {
    remote.row = {
      trend_settings: { chart: 'bars', series: 'netflow', average: true, bogus: 1, smooth: 'yes' },
      updated_at: NEW,
    }
    await pullPreferences('u1')
    expect(metaStore.get('trendSettings')!.value).toEqual({
      chart: 'bars',
      series: ['netflow'],
      grain: 'auto',
      smooth: true,
      points: false,
      average: true,
    })
  })

  it('keeps a trend chart set up here that the server has not heard about', async () => {
    metaStore.set('trendSettings', { key: 'trendSettings', value: { chart: 'area' }, updatedAt: NEW })
    remote.row = { trend_settings: { chart: 'bars' }, updated_at: OLD }
    await pullPreferences('u1')
    expect((metaStore.get('trendSettings')!.value as { chart?: string }).chart).toBe('area')
  })
})
