// @vitest-environment jsdom
import { render, cleanup, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

/**
 * NotificationSync's toast for budget alerts.
 *
 * It called showToast once per fresh alert in a loop, and the phone shows one
 * toast at a time, so a pass that found several showed only the last. They are
 * one toast now: one alert keeps its title, several are said together.
 *
 * Everything the component reads is stood in for, and `recordNotifications`
 * hands back the alerts the pass "found".
 */

const NOW = new Date(2026, 8, 20, 12, 0, 0)

const alert = (category: string, kind: 'budget-warn' | 'budget-over') => ({
  id: `budget:${category}:2026-09:${kind}`,
  kind,
  category,
  url: '/budget',
  body: '',
  at: new Date(NOW.getTime() - 1000).toISOString(),
  title: kind === 'budget-over' ? `Over your ${category} budget` : `${category} budget 80% used`,
})

const found: { fresh: Array<Record<string, unknown>> } = { fresh: [] }
/** What the pass offered to be recorded; only the week's is ever looked at here. */
const offered: { list: Array<{ id: string; kind: string }> } = { list: [] }
const record = vi.fn(async (_candidates: Array<{ kind: string }>) => found.fresh)
const showToast = vi.fn()

vi.mock('@/db/db', () => ({ default: {}, UNSYNCED: 0, SYNCED: 1, SYNCED_TABLES: [] }))
vi.mock('@/shared/providers/ToastContext', () => ({
  useToast: () => ({ showToast: (...a: unknown[]) => showToast(...a) }),
}))
// Every read is already there: an empty ledger, which is all the pass needs to run.
vi.mock('@/shared/hooks/useLiveQuery', () => ({
  useLiveQuery: (_q: unknown, _d: unknown, initial: unknown) => (initial === undefined ? [] : initial),
}))
vi.mock('@/features/insights/hooks/useForecast', () => ({ default: () => ({ forecast: { events: [] } }) }))
vi.mock('@/features/payday/hooks/useLeftToSpend', () => ({ default: () => undefined }))
const go = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => go }))
const makeWayForPay = vi.fn(async (_now: Date) => {})
vi.mock('@/features/week/lib/weekStore', () => ({
  makeWayForPay: (now: Date) => makeWayForPay(now),
  paySaidOn: async () => null,
  WEEK_SUMMARY_KEY: 'weekSummary',
}))
vi.mock('@/features/settings/components/WhatsNewModal', () => ({ CURRENT_VERSION: '0.0.0', WHATS_NEW_HEADLINE: '' }))
vi.mock('@/features/backup/lib/backup', () => ({ LAST_BACKUP_KEY: 'lastBackup' }))
vi.mock('@/db/notifications', () => ({
  releaseSeenAt: async () => null,
  recordNotifications: (candidates: Array<{ kind: string }>) => record(candidates),
}))
// The pass's candidates are beside the point; what it recorded is what matters.
vi.mock('@/features/notifications/lib/notifications', async importOriginal => ({
  ...(await importOriginal()),
  collectNotifications: () => offered.list,
}))

const { default: NotificationSync } = await import('./NotificationSync')

/** Mount, let the settle timer fire, and let the async pass finish. */
async function runPass() {
  render(<NotificationSync />)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  showToast.mockClear()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('the toast for fresh budget alerts', () => {
  it('shows one alert under its own title', async () => {
    found.fresh = [alert('Food', 'budget-warn')]
    await runPass()
    expect(showToast).toHaveBeenCalledTimes(1)
    expect(showToast).toHaveBeenCalledWith('Food budget 80% used', 'warning', { ifIdle: true })
  })

  /** The bug: two calls, and only the second was ever on screen. */
  it('shows several as one toast, not one each', async () => {
    found.fresh = [alert('Food', 'budget-warn'), alert('Transport', 'budget-warn')]
    await runPass()
    expect(showToast).toHaveBeenCalledTimes(1)
    expect(showToast).toHaveBeenCalledWith('Food and Transport are near their limits', 'warning', { ifIdle: true })
  })

  it('counts them from three', async () => {
    found.fresh = [alert('Food', 'budget-warn'), alert('Transport', 'budget-warn'), alert('Fun', 'budget-over')]
    await runPass()
    expect(showToast).toHaveBeenCalledTimes(1)
    expect(showToast.mock.calls[0][0]).toBe('3 budgets need a look')
  })

  it('has the week wait only when pay came in', async () => {
    const weeksRecorded = () => record.mock.calls.filter(([c]) => c.some(n => n.kind === 'week')).length
    offered.list = [{ id: 'week:2026-09-07', kind: 'week' }]
    found.fresh = [alert('Food', 'budget-warn')]
    await runPass()
    expect(makeWayForPay).not.toHaveBeenCalled()
    expect(weeksRecorded()).toBe(1)
    cleanup()
    record.mockClear()
    found.fresh = [{ id: 'payday:2026-09-20', kind: 'payday', title: '', body: '', at: NOW.toISOString() }]
    await runPass()
    expect(makeWayForPay).toHaveBeenCalledTimes(1)
    expect(weeksRecorded()).toBe(0)
    offered.list = []
  })

  it('offers the plan when pay came in today, and opens it', async () => {
    found.fresh = [
      {
        id: 'payday:2026-09-20',
        kind: 'payday',
        title: 'Your pay is in',
        body: '',
        url: '/?plan=payday',
        at: NOW.toISOString(),
      },
    ]
    await runPass()
    expect(showToast).toHaveBeenCalledTimes(1)
    const [message, type, options] = showToast.mock.calls[0]
    expect([message, type]).toEqual(['Your pay is in', 'success'])
    expect(options).toMatchObject({ actionLabel: 'Plan it', ifIdle: true })
    options.onAction()
    expect(go).toHaveBeenCalledWith('/?plan=payday')
  })

  it('leaves pay found days later to the bell', async () => {
    const at = new Date(NOW.getTime() - 2 * 864e5).toISOString()
    found.fresh = [{ id: 'payday:2026-09-18', kind: 'payday', title: 'Your pay is in', body: '', url: '/', at }]
    await runPass()
    expect(showToast).not.toHaveBeenCalled()
  })

  it('is silent when nothing budget-related is fresh', async () => {
    found.fresh = [
      { id: 'bill:x', kind: 'bill-due', title: 'Rent due today', body: '', url: null, at: NOW.toISOString() },
    ]
    await runPass()
    expect(showToast).not.toHaveBeenCalled()
  })
})
