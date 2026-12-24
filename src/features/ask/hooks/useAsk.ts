import { useCallback, useEffect, useRef } from 'react'

import { answerFor, STARTERS } from '@/features/ask/lib/answerFor'
import { checkIntent } from '@/features/ask/lib/checkIntent'
import { followUp } from '@/features/ask/lib/followUp'
import { lastIntent, readTalk, sayBack, sayMine } from '@/features/ask/lib/talk'
import { understand } from '@/features/ask/lib/understand'
import { useSmartLogging } from '@/features/logging/hooks/useSmartLogging'
import { askToUnderstand, smartTrouble } from '@/features/logging/lib/smart/askSmart'
import { localDateStr } from '@/features/logging/lib/terms'
import { normalizeTag } from '@/shared/lib/tagWords'
import { prefersReducedMotion } from '@/shared/ui/motion'

import { useLedger } from './useLedger'

import type { Answer } from '@/features/ask/lib/answer'
import type { Intent, Known } from '@/features/ask/lib/intent'

/* Worked out at once, and shown after a beat: long enough to see that it was
   heard, and that the answer is to this question and not the last. */
const BEAT_MS = 450

/** Longer than this and it is better to say so than to go on thinking. */
const GIVE_UP_MS = 12_000

/** The question was not understood here, and could have been with help. */
const wouldHelp = (question: string): Answer => ({
  say: 'I didn’t get that one. I can have questions like it read for me, if you turn that on.',
  card: {
    kind: 'offers',
    offers: [
      {
        id: 'smart',
        icon: 'help',
        title: 'Turn on smart reading',
        note: 'See what it sends first',
        label: 'See',
        action: { do: 'smart', question },
      },
    ],
  },
  next: STARTERS,
})

/** As many names, and as long, as the server takes. */
const sendable = (names: string[]) => names.filter(n => n.trim() && n.length <= 60).slice(0, 120)

const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

/** Asking: words in, an answer in the conversation (lib/talk.ts). */
export function useAsk() {
  const ledger = useLedger()
  const smart = useSmartLogging()
  const latest = useRef({ ledger, smart })
  useEffect(() => {
    latest.current = { ledger, smart }
  }, [ledger, smart])

  const ask = useCallback(async (said: string) => {
    const text = said.trim()
    const l = latest.current.ledger
    if (!text || !l || readTalk().thinking) return
    const now = new Date()
    const known: Known = {
      categories: l.categories.map(c => c.name),
      accounts: l.accounts.map(a => a.name),
      tags: [
        ...new Set([...l.trips.map(t => normalizeTag(t.tag)), ...l.transactions.flatMap(t => t.tags ?? [])]),
      ].filter(Boolean),
      now,
    }
    const last = lastIntent()
    sayMine(text)
    const read = followUp(text, known, last) ?? understand(text, known)
    try {
      let intent: Intent = read ?? { do: 'lost' }
      if (!read && latest.current.smart.on) {
        const reply = await askToUnderstand(
          {
            text,
            categories: sendable(known.categories),
            accounts: sendable(known.accounts),
            tags: sendable(known.tags),
            today: localDateStr(now),
          },
          AbortSignal.timeout(GIVE_UP_MS),
        )
        if (!reply.ok) return sayBack({ say: `${smartTrouble(reply.code)}.`, next: STARTERS }, null)
        intent = checkIntent(reply.question, text, known) ?? intent
      } else if (!prefersReducedMotion()) await wait(BEAT_MS)
      if (!read && latest.current.smart.possible && !latest.current.smart.on && !latest.current.smart.answered)
        return sayBack(wouldHelp(text), null)
      sayBack(answerFor(intent, { ...(latest.current.ledger ?? l), now }), intent)
    } catch (e) {
      console.error('[Ask Spendr] could not answer:', e)
      sayBack({ say: 'That one didn’t work. Try asking it another way.' }, null)
    }
  }, [])

  return { ask, ready: !!ledger }
}
