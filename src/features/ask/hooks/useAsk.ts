import { useCallback, useEffect, useRef } from 'react'

import { USUAL_LOOKS, wantsAdvice } from '@/features/ask/lib/advice/advice'
import { factsFor } from '@/features/ask/lib/advice/facts'
import { readAdvice } from '@/features/ask/lib/advice/reply'
import { answerFor } from '@/features/ask/lib/answerFor'
import { checkIntent } from '@/features/ask/lib/checkIntent'
import { followUp } from '@/features/ask/lib/followUp'
import { lastIntent, readTalk, sayBack, sayMine } from '@/features/ask/lib/talk'
import { plainly, understand } from '@/features/ask/lib/understand'
import { STARTERS } from '@/features/ask/lib/words'
import { useSmartLogging } from '@/features/logging/hooks/useSmartLogging'
import { askForAdvice, askToUnderstand, smartTrouble } from '@/features/logging/lib/smart/askSmart'
import { localDateStr } from '@/features/logging/lib/terms'
import { normalizeTag } from '@/shared/lib/tagWords'
import { prefersReducedMotion } from '@/shared/ui/motion'

import { useAdvice } from './useAdvice'
import { useLedger } from './useLedger'

import type { Look } from '@/features/ask/lib/advice/advice'
import type { Answer } from '@/features/ask/lib/answer'
import type { Intent, IntentKind, Known } from '@/features/ask/lib/intent'
import type { Ledger } from '@/features/ask/lib/ledger'

/* Worked out at once, and shown after a beat: long enough to see that it was
   heard, and that the answer is to this question and not the last. */
const BEAT_MS = 450

/** Longer than this and it is better to say so than to go on thinking. */
const GIVE_UP_MS = 12_000
/** Advice is written rather than looked up, and may be written twice. */
const ADVICE_GIVE_UP_MS = 30_000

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

/** It wants advice, which has a yes of its own. */
const wouldAdvise = (question: string): Answer => ({
  say: 'I can give you advice on that from your own numbers, if you turn that on.',
  card: {
    kind: 'offers',
    offers: [
      {
        id: 'advice',
        icon: 'help',
        title: 'Turn on advice',
        note: 'See what it sends first',
        label: 'See',
        action: { do: 'advice', question },
      },
    ],
  },
  next: STARTERS,
})

/**
 * A question this long says more than one thing: money coming in, and a card
 * to pay, and a trip in May. The answer kept for its kind would hear only one
 * of them, so with advice on, these are answered whole.
 */
const LONG = 140
const WHOLE: Partial<Record<IntentKind, Look[]>> = {
  share: ['income', 'bills', 'cards', 'goals', 'left'],
  save: ['income', 'spending', 'goals'],
  buy: ['left', 'income', 'bills', 'goals'],
  budgets: ['income', 'spending', 'limits'],
  where: ['spending', 'income'],
}

/** As many names, and as long, as the server takes. */
const sendable = (names: string[]) => names.filter(n => n.trim() && n.length <= 60).slice(0, 120)

const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

/** The last advice given in this conversation, in the words it was sent back in. */
function toldBefore(): Array<{ asked: string; told: string }> {
  const last = lastIntent()
  return last?.do === 'advice' && last.told ? [{ asked: last.asked, told: last.told }] : []
}

/** Asking: words in, an answer in the conversation (lib/talk.ts). */
export function useAsk() {
  const ledger = useLedger()
  const smart = useSmartLogging()
  const advice = useAdvice()
  const latest = useRef({ ledger, smart, advice })
  useEffect(() => {
    latest.current = { ledger, smart, advice }
  }, [ledger, smart, advice])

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
    const before = toldBefore()
    sayMine(text)
    const current = (): Ledger => ({ ...(latest.current.ledger ?? l), now })
    const read = followUp(text, known, last) ?? understand(text, known)

    /** Totals out, words back. What went wrong, when it did. */
    const advise = async (look: Look[]): Promise<string | null> => {
      const facts = factsFor(look, text, current())
      if (!facts.length) {
        sayBack({ say: 'I don’t have enough to go on yet. Log a bit more, then ask me again.', next: STARTERS }, null)
        return null
      }
      const reply = await askForAdvice(
        {
          text,
          before,
          facts: facts.map(({ id, what, value }) => ({ id, what, value })),
          today: localDateStr(now),
        },
        AbortSignal.timeout(ADVICE_GIVE_UP_MS),
      )
      if (!reply.ok && reply.code !== 'failed') return `${smartTrouble(reply.code)}.`
      // Nothing it could stand behind: the figures are right all the same, and are shown.
      const { answer, told } = readAdvice(reply.ok ? reply.advice : null, text, facts, current(), before)
      sayBack(answer, { do: 'advice', look, asked: text, told })
      return null
    }

    try {
      const whole = read && text.length > LONG && latest.current.advice.on ? WHOLE[read.do] : undefined
      // Without the AI there is still the answer kept for it.
      if (whole && (await advise(whole)) === null) return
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
        // "Why?" says nothing by itself, and something after an answer.
        const leans = intent.do === 'lost' || (intent.do === 'gate' && intent.about === 'other')
        if (leans && last?.do === 'advice') intent = { do: 'advice', look: last.look, asked: text, told: null }
        else if (intent.do === 'lost' && wantsAdvice(plainly(text)))
          intent = { do: 'advice', look: USUAL_LOOKS, asked: text, told: null }
      } else if (!whole && !prefersReducedMotion()) await wait(BEAT_MS)

      const { smart: reading, advice: advising } = latest.current
      if (intent.do === 'advice') {
        if (!advising.on) return sayBack(wouldAdvise(text), null)
        const trouble = await advise(intent.look)
        if (trouble) sayBack({ say: trouble, next: STARTERS }, null)
        return
      }
      if (!read && reading.possible && !reading.on) {
        if (!advising.answered && wantsAdvice(plainly(text))) return sayBack(wouldAdvise(text), null)
        if (!reading.answered) return sayBack(wouldHelp(text), null)
      }
      sayBack(answerFor(intent, current()), intent)
    } catch (e) {
      console.error('[Ask Spendr] could not answer:', e)
      sayBack({ say: 'That one didn’t work. Try asking it another way.' }, null)
    }
  }, [])

  return { ask, ready: !!ledger }
}
