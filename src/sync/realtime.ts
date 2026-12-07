import { supabase as defaultClient } from './supabase'

import type { RealtimeChannel } from '@supabase/supabase-js'

/**
 * The cloud tells this device when something changed, instead of this device
 * asking.
 *
 * Supabase Realtime streams a table's changes to every connected client over
 * one WebSocket. All this does is listen: a change to any row of yours, on any
 * device, calls `onChange` with the table and the event, and what to do about
 * it - apply it, pull, announce - is the sync's business
 * (app/providers/SyncManager.tsx). Only the ledger's rows are used from the
 * event; for every other table it is a nudge to pull that table, which is why
 * one that changes in unknown ways (a new column, a note's body) needs no
 * special case: the pull finds out.
 *
 * ── The tables ──
 *
 * Every one a pull reads. A table has to be in the database's
 * `supabase_realtime` publication to be heard (migration 030), which is the
 * one thing this cannot do from here.
 *
 * Deletions are heard as rows, not as DELETE events: the stream cannot filter
 * a delete to one person (the old row carries nothing but its key), and the
 * `deletions` table already gets a row for every delete the database sees
 * (migration 014), which is an INSERT and filters like any other.
 *
 * ── One channel per table ──
 *
 * Not one channel with a binding for each. A binding to a table that is not
 * in the publication fails the whole channel it is on, so a database a
 * migration behind would hear nothing at all. Separate channels share one
 * socket and fail on their own: transactions can be live while a table that
 * has not been published is simply quiet.
 *
 * ── What it cannot promise ──
 *
 * Events are not queued for a device that is offline, asleep or between
 * connections. Every (re)subscribe therefore calls `onChange('*')` once, as a
 * catch-up for whatever was missed in any table, and the window-focus sync
 * stays as it was.
 */

export const REALTIME_TABLES = [
  'transactions',
  'accounts',
  'categories',
  'debts',
  'recurring',
  'templates',
  'goals',
  'badges',
  'challenges',
  'trash',
  'note_folders',
  'notes',
  'wishes',
  'user_preferences',
  'deletions',
]

/** The one table whose being heard means the stream is live: the ledger. */
const LEDGER = 'transactions'

export type LiveState = 'connecting' | 'on' | 'off'

/** What the stream sent: INSERT, UPDATE or DELETE, and the row as it now is. */
export interface ChangeEvent {
  eventType?: string
  new?: Record<string, unknown>
}

/**
 * @param handlers  `onChange`: something changed, or may have: `*` for any
 *   table. `onState`: whether the stream is live.
 * @returns stop listening
 */
export function startRealtime(
  userId: string,
  {
    onChange,
    onState,
  }: { onChange: (table: string, event?: ChangeEvent) => void; onState?: (state: LiveState, why?: string) => void },
  client: typeof defaultClient = defaultClient,
): () => void {
  let stopped = false
  const channels: RealtimeChannel[] = []

  for (const table of REALTIME_TABLES) {
    const channel = client
      .channel(`spendr:${table}:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` },
        (event: ChangeEvent) => {
          if (!stopped) onChange(table, event)
        },
      )
      .subscribe((status: string, err?: Error) => {
        if (stopped) return
        if (status === 'SUBSCRIBED') {
          if (table === LEDGER) {
            onState?.('on')
            onChange('*')
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          if (table === LEDGER) onState?.('off', err?.message ?? status)
        }
      })
    channels.push(channel)
  }
  onState?.('connecting')

  return () => {
    stopped = true
    for (const c of channels) client.removeChannel(c)
  }
}
