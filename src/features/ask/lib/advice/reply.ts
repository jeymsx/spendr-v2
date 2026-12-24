import { amountSpots } from '@/features/logging/lib/quickParse/amounts'
import { PLAN_URL } from '@/features/payday/lib/planLink'
import { coolDaysFor } from '@/features/wishlist/lib/wishes'

import { cuts } from '../answers/limits'
import { limitsNow, niceLimit, usualMonths } from '../ledger'
import { money, plural, sentence, STARTERS } from '../words'

import type { Answer, Offer } from '../answer'
import type { Ledger } from '../ledger'
import type { Known } from './facts'

/**
 * Advice as it came back, held to what was sent.
 *
 * Every number and every length of time in it has to be one of the totals or
 * be in the question. One that is not was made up, and then none of the words
 * are shown: the totals are, which are right whatever the AI made of them.
 * What it suggests doing is picked from a short list, and the figures in it
 * are worked out here.
 */

const LONGEST = 900
/** Rows under an answer. */
const ROWS = 4
const OFFERS = 2

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Every number written in it: "₱7,500" and "7.5k" are both 7500. */
export function numbersIn(text: string): number[] {
  return [...text.matchAll(/(\d[\d,]*(?:\.\d+)?)(?:\s?(k|m)\b)?/gi)].map(([, n, times]) => {
    const v = parseFloat(n.replace(/,/g, ''))
    return Math.round(v * (times ? (times.toLowerCase() === 'k' ? 1e3 : 1e6) : 1) * 100) / 100
  })
}

/** Numbers in words that get a unit after them. "Isang buwan" is left out: it is also how "a month" is said. */
const IN_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  'a couple of': 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  dalawang: 2,
  tatlong: 3,
  apat: 4,
  limang: 5,
  anim: 6,
  pitong: 7,
  walong: 8,
  siyam: 9,
  sampung: 10,
}
const TIMES: Record<string, string> = {
  day: 'day',
  week: 'week',
  month: 'month',
  year: 'year',
  araw: 'day',
  linggo: 'week',
  buwan: 'month',
  taon: 'year',
}
const COUNTED = new RegExp(
  `([₱$€£¥]\\s?)?\\b(\\d+(?:[.,]\\d+)*|${Object.keys(IN_WORDS).join('|')})(?:[\\s\\-\\u2010-\\u2015]+(?:na|more|full|whole|extra))*[\\s\\-\\u2010-\\u2015]+(${Object.keys(TIMES).join('|')}|hundred|thousand|percent|peso|libo|daan)(?:s|ng)?\\b`,
  'gi',
)

/**
 * Every length of time in it, and every amount written in words: "3 months",
 * "two months" and "dalawang buwan". A 2 alone may be right, as in "goal 2",
 * where "2 months" is somebody's own sum.
 */
function countedIn(text: string): string[] {
  return [...text.matchAll(COUNTED)].flatMap(([, money, n, unit]) => {
    const digits = /^\d/.test(n)
    const count = digits ? parseFloat(n.replace(/,/g, '')) : IN_WORDS[n.toLowerCase()]
    const time = TIMES[unit.toLowerCase()]
    // "₱500 monthly" and "500 pesos" are amounts, which are held to the totals as numbers. "One day" is a manner of speaking.
    if (money || (digits && !time) || (count === 1 && time === 'day')) return []
    return [`${count} ${time ?? unit.toLowerCase()}`]
  })
}

/** What is in the words and in nothing that was given: sums of its own. The function checks the same. */
export function madeUp(words: string, given: string): string[] {
  const counted = new Set(countedIn(given))
  // "Two months" in the question may come back as "2 months".
  const numbers = new Set([...numbersIn(given), ...[...counted].map(parseFloat)])
  return [
    ...numbersIn(words)
      .filter(n => !numbers.has(n))
      .map(String),
    ...countedIn(words).filter(c => !counted.has(c)),
  ]
}

const NOT_SAID: Answer = { say: 'I can only help with your money and with Spendr.', next: STARTERS }

/** Amounts bold, whatever it had bold before. */
const dressed = (say: string): string => say.replace(/(?:[₱$€£¥]|\b(?:PHP|USD)\s?)\d[\d,]*(?:\.\d+)?/g, '**$&**')

/** What it was told to call the goals, and what they are called. */
const named = (say: string, facts: readonly Known[]): string =>
  say.replace(/\bgoals? (\d)\b/gi, (all, n) => facts.find(f => f.id === `goal:${n}`)?.shown.title ?? all)

export interface Read {
  answer: Answer
  /** Its own words, before the goals got their names back: what may be sent with the next question. */
  told: string | null
}

export function readAdvice(
  sent: unknown,
  said: string,
  facts: readonly Known[],
  ledger: Ledger,
  before: ReadonlyArray<{ asked: string; told: string }> = [],
): Read {
  const reply = isObject(sent) ? sent : {}
  if (reply.off === true) return { answer: NOT_SAID, told: null }

  const words =
    typeof reply.say === 'string'
      ? reply.say
          .replace(/[*_`#]+/g, '')
          .replace(/\s+/g, ' ')
          .trim()
      : ''
  // What was said just before was held to the totals then, and "Why?" is answered with it.
  const given = [said, ...facts.map(f => `${f.what} ${f.value}`), ...before.flatMap(b => [b.asked, b.told])].join(' ; ')
  const mine = numbersIn(words)
  const ok =
    words.length > 0 && words.length <= LONGEST && !/https?:|www\./i.test(words) && !madeUp(words, given).length

  /* The rows are the totals its words lean on: the ones it says it used, and
     any whose figure it wrote. */
  const used = new Set(Array.isArray(reply.used) ? reply.used : [])
  const picked = facts.filter(f => used.has(f.id) || (ok && numbersIn(f.value).some(n => n >= 100 && mine.includes(n))))
  const rows = (picked.length ? picked : facts).slice(0, ROWS).map(f => f.shown)
  const offers = ok ? offersFrom(reply.do, said, ledger) : []
  return {
    answer: {
      say: ok
        ? dressed(named(words, facts))
        : 'I’m not sure enough to say it in words, so here are your numbers for it.',
      card: rows.length || offers.length ? { kind: 'facts', facts: rows, offers } : undefined,
      next: ok ? undefined : ['Can I save more?', 'What can I spend today?'],
    },
    told: ok ? words : null,
  }
}

/** What it suggests doing, as buttons. A name has to be in the question, and an amount is never its own. */
function offersFrom(sent: unknown, said: string, ledger: Ledger): Offer[] {
  const out: Offer[] = []
  const amounts = [...new Set(amountSpots(said).map(s => s.amount))]
  const inQuestion = (v: unknown): string | null => {
    if (typeof v !== 'string' || !v.trim() || v.length > 40) return null
    const heard = said.toLowerCase()
    return v
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
      .every(w => heard.includes(w))
      ? sentence(v.trim())
      : null
  }
  for (const d of Array.isArray(sent) ? sent : []) {
    if (!isObject(d) || out.some(o => o.id.startsWith(String(d.do)))) continue
    const name = inQuestion(d.name)
    const amount = amounts.length === 1 ? amounts[0] : null
    if (d.do === 'limit') {
      const cut = cuts(ledger, usualMonths(ledger)).find(c => c.category === d.category)
      const now = limitsNow(ledger).find(l => l.category === d.category)?.set ?? 0
      const to = cut ? niceLimit(cut.usual - cut.gives) : 0
      if (!cut || !(to > 0) || (now > 0 && to >= now)) continue
      out.push({
        id: `limit:${cut.category}`,
        icon: 'chart',
        title: `Keep ${cut.category} to ${money(to)}`,
        note: now > 0 ? `Your limit is ${money(now)} now` : `You usually spend ${money(cut.usual)}`,
        label: 'Set',
        action: { do: 'limits', limits: [{ category: cut.category, to }] },
        done: { title: `${cut.category} is at ${money(to)}`, note: 'Your limit for each month' },
      })
    } else if (d.do === 'goal' && name && amount) {
      out.push({
        id: 'goal',
        icon: 'target',
        title: `Save up for ${name}`,
        note: `${money(amount)}, little by little`,
        label: 'Start',
        action: { do: 'goal', name, target: amount, by: null },
        done: { title: 'Goal started', note: `${money(amount)} for ${name}` },
      })
    } else if (d.do === 'wish' && name && amount) {
      const days = coolDaysFor(amount)
      out.push({
        id: 'wish',
        icon: 'gift',
        title: `Put ${name} on your wishlist`,
        note: `Wait ${plural(days, 'day')}, then decide`,
        label: 'Add',
        action: { do: 'wish', name, price: amount, days },
        done: { title: 'On your wishlist', note: `I’ll ask again in ${plural(days, 'day')}` },
      })
    } else if (d.do === 'bill') {
      out.push({
        id: 'bill',
        icon: 'receipt',
        title: 'Add it to Recurring',
        note: 'So it’s counted before you spend',
        label: 'Add',
        action: { do: 'open', to: '/recurring/new' },
      })
    } else if (d.do === 'payday' && ledger.left?.period.landed) {
      out.push({
        id: 'payday',
        icon: 'calendar',
        title: 'Plan this payday',
        note: 'Cards, savings, then you',
        label: 'Plan',
        action: { do: 'open', to: PLAN_URL },
      })
    }
    if (out.length === OFFERS) break
  }
  return out
}
