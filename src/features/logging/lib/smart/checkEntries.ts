import { amountSpots } from '@/features/logging/lib/quickParse/amounts'
import { readDate } from '@/features/logging/lib/quickParse/match'
import { norm } from '@/features/logging/lib/quickParse/text'

import type { SentEntry, SentLine } from './types'

/**
 * What came back, checked here as well as on the server.
 *
 * The server checks the model's answer (supabase/functions/spendr-ai/index.ts
 * checkEntries); this checks the server's. An answer can come from an older
 * copy of it, or be damaged on the way, and what gets past here is what a
 * person is asked to say yes to. So nothing is taken on trust: an entry is
 * about a line that was sent, its amount is written in that line and used
 * once, its words are that line's words, its names are this ledger's own, and
 * its day is one the line speaks of. Whatever is not is left empty, for the
 * person to fill in.
 */
export interface Sent {
  lines: SentLine[]
  categories: { expense: string[]; income: string[] }
  accounts: string[]
  /** YYYY-MM-DD */
  today: string
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const DAY = /^\d{4}-\d{2}-\d{2}$/
/** More than anybody writes on one line. */
const MOST_IN_A_LINE = 8

export function checkEntries(entries: unknown, sent: Sent): SentEntry[] {
  if (!Array.isArray(entries)) return []
  const text = new Map(sent.lines.map(l => [l.line, l.text]))
  const left = new Map(sent.lines.map(l => [l.line, amountSpots(l.text).map(s => s.amount)]))
  const count = new Map<number, number>()
  const now = new Date(`${sent.today}T12:00:00`)
  const own = (list: string[], v: unknown) => (typeof v === 'string' && list.includes(v) ? v : null)

  const out: SentEntry[] = []
  for (const e of entries as unknown[]) {
    if (!isObject(e) || typeof e.line !== 'number') continue
    const said = text.get(e.line)
    if (said === undefined) continue
    const nth = (count.get(e.line) ?? 0) + 1
    count.set(e.line, nth)
    if (nth > MOST_IN_A_LINE) continue

    const amounts = left.get(e.line)!
    const at = typeof e.amount === 'number' ? amounts.indexOf(e.amount) : -1
    const amount = at < 0 ? null : amounts.splice(at, 1)[0]

    const words = new Set(norm(said).split(' '))
    const what = typeof e.what === 'string' && e.what.length <= 80 ? e.what.trim() : ''

    const account = own(sent.accounts, e.account)
    const to = own(sent.accounts, e.to)
    const type =
      e.type === 'income' ? 'income' : e.type === 'transfer' && account && to && account !== to ? 'transfer' : 'expense'

    out.push({
      line: e.line,
      type,
      amount,
      account,
      what: norm(what)
        .split(' ')
        .every(w => words.has(w))
        ? what
        : '',
      category:
        type === 'transfer'
          ? null
          : own(type === 'income' ? sent.categories.income : sent.categories.expense, e.category),
      to: type === 'transfer' ? to : null,
      date: dayIn(e.date, said, now),
      unsure: amount === null ? 'no amount' : typeof e.unsure === 'string' ? e.unsure.slice(0, 40) : null,
    })
  }
  return out
}

/** A day the line gives, by this phone's own reading of it. The model does no sums, and counting back from today is one. */
function dayIn(date: unknown, said: string, now: Date): string | null {
  if (typeof date !== 'string' || !DAY.test(date)) return null
  const mine = readDate(said, now)
  return mine.word && mine.date === date ? date : null
}
