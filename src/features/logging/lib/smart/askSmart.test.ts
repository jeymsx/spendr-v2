import { beforeEach, describe, expect, it, vi } from 'vitest'

import { askToHear, askToRead, limitsReset, smartTrouble } from './askSmart'
import { readSmartChoice } from './smartLogging'

const invoke = vi.fn()
vi.mock('@/sync/supabase', () => ({
  isSupabaseConfigured: true,
  getSupabase: async () => ({ functions: { invoke } }),
}))

const online = (on: boolean) => vi.stubGlobal('navigator', { onLine: on })
const refused = (body: unknown, status: number) => ({
  data: null,
  error: { context: new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }) },
})
const INPUT = {
  lines: [{ line: 0, text: 'hotel 2,450' }],
  categories: { expense: [], income: [] },
  accounts: [],
  today: '2026-12-18',
}

beforeEach(() => {
  invoke.mockReset()
  online(true)
})

describe('asking spendr-ai', () => {
  it('names the task and hands back what came', async () => {
    invoke.mockResolvedValue({ data: { ok: true, task: 'read', entries: [] }, error: null })
    expect(await askToRead(INPUT)).toMatchObject({ ok: true, entries: [] })
    expect(invoke.mock.calls[0]).toEqual(['spendr-ai', { body: { task: 'read', ...INPUT }, signal: undefined }])

    invoke.mockResolvedValue({ data: { ok: true, task: 'hear', text: 'grab 250' }, error: null })
    expect(await askToHear('UklGRg==')).toMatchObject({ ok: true, text: 'grab 250' })
  })

  it('sends nothing with no connection', async () => {
    online(false)
    expect(await askToRead(INPUT)).toEqual({ ok: false, code: 'offline' })
    expect(invoke).not.toHaveBeenCalled()
  })

  it('passes on the reason it was refused', async () => {
    invoke.mockResolvedValue(refused({ ok: false, code: 'limit-you' }, 429))
    expect(await askToRead(INPUT)).toEqual({ ok: false, code: 'limit-you' })
  })

  it('takes a function that is not there for one that is off', async () => {
    invoke.mockResolvedValue(refused({ code: 'NOT_FOUND', message: 'Requested function was not found' }, 404))
    expect(await askToRead(INPUT)).toEqual({ ok: false, code: 'off' })
  })

  it('never throws', async () => {
    invoke.mockResolvedValue({ data: null, error: { context: new TypeError('Failed to fetch') } })
    expect(await askToRead(INPUT)).toEqual({ ok: false, code: 'failed' })
    invoke.mockRejectedValue(new Error('no'))
    expect(await askToRead(INPUT)).toEqual({ ok: false, code: 'failed' })
    invoke.mockResolvedValue(refused('<html>Bad gateway</html>', 502))
    expect(await askToRead(INPUT)).toEqual({ ok: false, code: 'failed' })
    invoke.mockResolvedValue({ data: 'fine', error: null })
    expect(await askToRead(INPUT)).toEqual({ ok: false, code: 'failed' })
  })
})

describe('the words', () => {
  it('says when a limit starts again, in this device’s time', () => {
    const noon = new Date('2026-12-18T04:00:00Z')
    const h = new Date('2026-12-19T00:00:00Z').getHours()
    expect(limitsReset(noon)).toBe(`${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`)
    expect(smartTrouble('limit-all', noon)).toContain(limitsReset(noon))
  })

  it('reads a choice only when it is one', () => {
    expect(readSmartChoice({ on: false, at: '2026-12-18T04:00:00Z' })).toEqual({
      on: false,
      at: '2026-12-18T04:00:00Z',
    })
    for (const v of [null, undefined, true, 'on', {}, { on: 1, at: '2026-12-18' }])
      expect(readSmartChoice(v)).toBeNull()
  })
})
