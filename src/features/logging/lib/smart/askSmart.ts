import { getSupabase, isSupabaseConfigured } from '@/sync/supabase'

import type { Heard, SentEntry, SentLine } from './types'

/**
 * Asking spendr-ai (supabase/functions/spendr-ai), the only thing here that
 * reaches the network. Whoever calls this has checked that smart reading is
 * on (hooks/useSmartLogging).
 *
 * It answers with a code rather than throwing: every way it can fail is an
 * ordinary day - no signal, the day's limit - and what comes next is always
 * the same, the person carries on by hand.
 */

export type SmartCode = 'off' | 'signed-out' | 'limit-you' | 'limit-all' | 'offline' | 'too-long' | 'failed'

const CODES: unknown[] = ['off', 'signed-out', 'limit-you', 'limit-all', 'too-long', 'failed'] satisfies SmartCode[]

export type SmartReply<T> = ({ ok: true } & T) | { ok: false; code: SmartCode }

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

async function ask<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<SmartReply<T>> {
  if (!isSupabaseConfigured) return { ok: false, code: 'off' }
  if (offline()) return { ok: false, code: 'offline' }
  try {
    const { data, error } = await (await getSupabase()).functions.invoke('spendr-ai', { body, signal })
    if (!error) return data?.ok === true ? (data as { ok: true } & T) : { ok: false, code: 'failed' }
    // Refused, with a reason in the body. A function that was never deployed is a plain 404.
    const res: unknown = error.context
    if (!(res instanceof Response)) return { ok: false, code: offline() ? 'offline' : 'failed' }
    const code: unknown = (await res.json().catch(() => null))?.code
    return { ok: false, code: CODES.includes(code) ? (code as SmartCode) : res.status === 404 ? 'off' : 'failed' }
  } catch {
    return { ok: false, code: offline() ? 'offline' : 'failed' }
  }
}

/** Lines into entries. What comes back still has to go through checkEntries. */
export const askToRead = (
  input: {
    lines: SentLine[]
    categories: { expense: string[]; income: string[] }
    accounts: string[]
    /** YYYY-MM-DD, this device's day. */
    today: string
  },
  signal?: AbortSignal,
) => ask<{ entries: SentEntry[] }>({ task: 'read', ...input }, signal)

/** A question to Ask Spendr, sorted. What comes back still has to go through checkIntent. */
export const askToUnderstand = (
  input: {
    text: string
    categories: string[]
    accounts: string[]
    tags: string[]
    /** YYYY-MM-DD, this device's day. */
    today: string
  },
  signal?: AbortSignal,
) => ask<{ question: unknown }>({ task: 'ask', ...input }, signal)

/** Totals put into words. What comes back still has to go through readAdvice (features/ask/lib/advice/reply.ts). */
export const askForAdvice = (
  input: {
    text: string
    /** Asked and answered just before, for a question that leans on it. */
    before: Array<{ asked: string; told: string }>
    facts: Array<{ id: string; what: string; value: string }>
    /** YYYY-MM-DD, this device's day. */
    today: string
  },
  signal?: AbortSignal,
) => ask<{ advice: unknown }>({ task: 'advise', ...input }, signal)

/** A recording (lib/voice/wav.ts) into words. */
export const askToHear = (audio: string, signal?: AbortSignal) => ask<Heard>({ task: 'hear', audio }, signal)

/**
 * When the day's limits start again: midnight UTC, which is 8 AM in Manila,
 * said in this device's own time.
 */
export function limitsReset(now = new Date()): string {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
  const h = next.getHours()
  const m = next.getMinutes()
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`
}

/** What went wrong, in words, for whoever was waiting on it. */
export function smartTrouble(code: SmartCode, now = new Date()): string {
  switch (code) {
    case 'off':
      return 'Smart reading isn’t available right now'
    case 'signed-out':
      return 'Sign in again to use smart reading'
    case 'limit-you':
      return `You’ve used today’s smart reading. It’s back after ${limitsReset(now)}`
    case 'limit-all':
      return `Smart reading is used up for today. It’s back after ${limitsReset(now)}`
    case 'offline':
      return 'You’re offline'
    case 'too-long':
      return 'That was too long to read'
    default:
      return 'That didn’t work. Try again'
  }
}
