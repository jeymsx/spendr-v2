import { askToRead } from './askSmart'
import { checkEntries } from './checkEntries'
import { MAX_LINE, MAX_LINES, MAX_NAMES } from './types'

import type { SmartCode } from './askSmart'
import type { Sent } from './checkEntries'
import type { SentEntry } from './types'

/**
 * Lines the phone could not settle, sent to be read and checked on the way
 * back. An answer is kept for as long as the app is open, by the words of its
 * line: closing the list and opening it again must not use up the day's asks.
 */
const kept = new Map<string, SentEntry[]>()
const keyOf = (text: string, sent: Sent) =>
  JSON.stringify([text, sent.today, sent.accounts, sent.categories.expense, sent.categories.income])

/** For the tests. */
export const forgetAnswers = () => kept.clear()

/** Longer than anybody waits, and shorter than the app would by itself. */
const WAIT_MS = 20_000

export interface Help {
  /** The answer for each line, by its words. */
  byText: Map<string, SentEntry[]>
  /** Why some of them have none. */
  code: SmartCode | null
}

export async function readWithHelp(all: Sent, signal?: AbortSignal): Promise<Help> {
  const sent: Sent = {
    ...all,
    lines: all.lines.filter(l => l.text.length <= MAX_LINE),
    accounts: all.accounts.slice(0, MAX_NAMES),
    categories: {
      expense: all.categories.expense.slice(0, MAX_NAMES),
      income: all.categories.income.slice(0, MAX_NAMES),
    },
  }
  const byText = new Map<string, SentEntry[]>()
  const ask = sent.lines.filter(l => {
    const known = kept.get(keyOf(l.text, sent))
    if (known) byText.set(l.text, known)
    return !known
  })
  let code: SmartCode | null = sent.lines.length < all.lines.length ? 'too-long' : null

  const late = new AbortController()
  const timer = setTimeout(() => late.abort(), WAIT_MS)
  signal?.addEventListener('abort', () => late.abort())
  try {
    for (let i = 0; i < ask.length; i += MAX_LINES) {
      const part = { ...sent, lines: ask.slice(i, i + MAX_LINES) }
      const reply = await askToRead(part, late.signal)
      if (!reply.ok) {
        code = reply.code
        break
      }
      const read = checkEntries(reply.entries, part)
      for (const l of part.lines) {
        const its = read.filter(e => e.line === l.line)
        kept.set(keyOf(l.text, sent), its)
        byText.set(l.text, its)
      }
    }
  } finally {
    clearTimeout(timer)
  }
  return { byText, code }
}
