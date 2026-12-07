import { describe, it, expect, vi } from 'vitest'

import { REALTIME_TABLES, startRealtime } from './realtime'

/**
 * A stand-in for the Supabase client: each channel remembers its bindings and
 * its status callback, and the test plays the server's part.
 */
interface Binding {
  type: string
  filter: { table?: string; [key: string]: unknown }
  cb: (event: unknown) => void
}

interface FakeChannel {
  name: string
  bindings: Binding[]
  status: ((s: string, e?: Error) => void) | null
  removed: boolean
}

function fakeClient() {
  const channels: FakeChannel[] = []
  const client = {
    channel(name: string) {
      const ch: FakeChannel = { name, bindings: [], status: null, removed: false }
      channels.push(ch)
      const api = {
        on(type: string, filter: Binding['filter'], cb: Binding['cb']) {
          ch.bindings.push({ type, filter, cb })
          return api
        },
        subscribe(cb: FakeChannel['status']) {
          ch.status = cb
          return api
        },
        _ch: ch,
      }
      return api
    },
    removeChannel(api: { _ch: FakeChannel }) {
      api._ch.removed = true
    },
  }
  // Only the calls startRealtime makes, so it stands in for the whole client.
  return { client: client as unknown as Parameters<typeof startRealtime>[2], channels }
}

describe('startRealtime', () => {
  it('listens to every synced table, each on its own channel, for this user only', () => {
    const { client, channels } = fakeClient()
    startRealtime('u1', { onChange: vi.fn() }, client)
    expect(channels.map(c => c.bindings[0].filter.table)).toEqual(REALTIME_TABLES)
    for (const c of channels) {
      expect(c.bindings).toHaveLength(1)
      expect(c.bindings[0].type).toBe('postgres_changes')
      expect(c.bindings[0].filter).toMatchObject({ event: '*', schema: 'public', filter: 'user_id=eq.u1' })
    }
    expect(new Set(channels.map(c => c.name)).size).toBe(channels.length)
  })

  it('hears deletions as rows of the deletions table, not as DELETE events', () => {
    expect(REALTIME_TABLES).toContain('deletions')
    expect(REALTIME_TABLES).toContain('transactions')
  })

  it('calls onChange with the table that changed, and the event, so a transaction need not be asked for again', () => {
    const { client, channels } = fakeClient()
    const onChange = vi.fn()
    startRealtime('u1', { onChange }, client)
    const event = { eventType: 'INSERT', new: { tx_id: 't1', amount: 150 } }
    channels.find(c => c.bindings[0].filter.table === 'transactions')?.bindings[0].cb(event)
    expect(onChange).toHaveBeenCalledWith('transactions', event)
  })

  it('says it is connecting, then live when the ledger channel subscribes - and catches up once, on every table', () => {
    const { client, channels } = fakeClient()
    const onChange = vi.fn()
    const onState = vi.fn()
    startRealtime('u1', { onChange, onState }, client)
    expect(onState).toHaveBeenLastCalledWith('connecting')
    channels.find(c => c.bindings[0].filter.table === 'accounts')?.status?.('SUBSCRIBED')
    expect(onState).toHaveBeenLastCalledWith('connecting')
    expect(onChange).not.toHaveBeenCalled()
    channels.find(c => c.bindings[0].filter.table === 'transactions')?.status?.('SUBSCRIBED')
    expect(onState).toHaveBeenLastCalledWith('on')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('*')
  })

  it('says it is off when the ledger channel cannot subscribe, and why', () => {
    const { client, channels } = fakeClient()
    const onState = vi.fn()
    startRealtime('u1', { onChange: vi.fn(), onState }, client)
    channels
      .find(c => c.bindings[0].filter.table === 'transactions')
      ?.status?.('CHANNEL_ERROR', new Error('not in the publication'))
    expect(onState).toHaveBeenLastCalledWith('off', 'not in the publication')
  })

  it('does not let one unpublished table take the others down', () => {
    const { client, channels } = fakeClient()
    const onState = vi.fn()
    startRealtime('u1', { onChange: vi.fn(), onState }, client)
    channels.find(c => c.bindings[0].filter.table === 'notes')?.status?.('CHANNEL_ERROR')
    expect(onState).toHaveBeenLastCalledWith('connecting')
  })

  it('stops: removes every channel, and hears nothing after', () => {
    const { client, channels } = fakeClient()
    const onChange = vi.fn()
    const stop = startRealtime('u1', { onChange }, client)
    stop()
    expect(channels.every(c => c.removed)).toBe(true)
    channels[0].bindings[0].cb({})
    expect(onChange).not.toHaveBeenCalled()
  })
})
