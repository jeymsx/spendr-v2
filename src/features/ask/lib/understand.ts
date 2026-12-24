import { readAmount } from '@/features/logging/lib/quickParse/text'
import { normalizeTag } from '@/shared/lib/tagWords'

import { asksToShare, comingIn } from './coming'
import { readAhead, readBy } from './days'
import { gateOf } from './gates'

import type { About, Intent, Known, Period } from './intent'

/**
 * Reads the common ways of asking, on the phone, for nothing.
 *
 * ── Why rules first ──
 *
 * The daily allowance of the model is shared by everybody who uses Spendr,
 * and it needs a connection and a yes. "What can I spend today?" needs none
 * of those. So the questions people ask most are matched here, in English,
 * Tagalog and the mix of both people type, and only what is left over is
 * worth asking about (ask.ts). With smart features off, this is all of it.
 *
 * ── Rather null than wrong ──
 *
 * A rule that half fits is worse than none: the answer would be confident and
 * about something else. So each looks for the words that carry the question,
 * and the order goes from the most particular to the least.
 */

/** Lower case, curly quotes straightened, no "?" or "!", single spaces. */
export const plainly = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[?!"“”]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const QUESTION =
  /^(what|whats|what's|where|why|when|who|which|how|can|could|should|would|will|is|are|am|do|does|did|have|has|may|show|tell|ano|anong|saan|bakit|magkano|ilan|paano|pano|sino|kailan|pwede|puwede|kaya|kakayanin|meron|okay|ok) ?\b/

/**
 * Something imagined or still to come: "let's say I get 20,000", "kung may bonus
 * ako". It has amounts in it and none of them has happened, so it is never
 * something to log.
 */
const SUPPOSING =
  /\b(let'?s (say|assume|pretend)|lets (say|assume|pretend)|say (i|that|na)|suppos(e|ing)|assum(e|ing)|imagine|pretend|hypothetically|what if|if|in case|kung|kapag|pag|sakaling|kunwari|halimbawa|i( wi|')ll (get|have|receive|earn|be|need|spend|pay|save)|(i'?m |i am )?(going to|gonna|about to) (get|have|receive|earn|spend|pay|save)|(i'?m |i am )?(expecting|planning)|i (expect|plan)|makukuha|matatanggap|magkakaroon|should|advice|advise|suggest|recommend)\b/

export const supposes = (said: string): boolean => SUPPOSING.test(plainly(said))

const PERIOD_WORDS: Array<[RegExp, Period]> = [
  [/\b(yesterday|kahapon)\b/, 'yesterday'],
  [/\b(last week|nakaraang linggo|nung isang linggo)\b/, 'last week'],
  [/\b(last month|nakaraang buwan|nung isang buwan)\b/, 'last month'],
  [/\b(this week|ngayong linggo)\b/, 'this week'],
  [/\b(this year|ngayong taon)\b/, 'this year'],
  [/\b(since (my )?(payday|salary|sweldo|pay)|my (salary|pay|sweldo)|sweldo ko)\b/, 'since payday'],
  [/\b(this month|ngayong buwan)\b/, 'this month'],
  [/\b(today|ngayon|kanina)\b/, 'today'],
]

export function periodIn(text: string): Period | null {
  return PERIOD_WORDS.find(([re]) => re.test(text))?.[1] ?? null
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The longest of these names that is in the text as whole words. */
export function nameIn(text: string, names: readonly string[]): string | null {
  return (
    [...names]
      .filter(n => n.trim())
      .sort((a, b) => b.length - a.length)
      .find(n => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(n.toLowerCase())}($|[^\\p{L}\\p{N}])`, 'u').test(text)) ?? null
  )
}

/** Words that are never what somebody is asking about. */
const FILLER =
  /\b(a|an|the|my|i|me|we|for|on|at|to|of|in|from|and|is|it|so|far|some|new|more|this|that|please|pls|po|ba|na|ang|ng|sa|ko|yung|mga|still|just|get|buy|buying|afford|bumili|bilhin|php|pesos?|worth|costs?|costing|with|using|want|gusto|around|about|only|can|could|should|kaya|pwede|puwede|now|right|next|payday|until|after|if|wait|what|a pair of)\b/g

/** What is left of a line once its amount and small words are out: "new running shoes" from "can i buy new running shoes, 3300". */
function thing(text: string, ...out: Array<string | null | undefined>): string {
  let s = text
  for (const o of out) if (o) s = s.replace(o.toLowerCase(), ' ')
  s = s
    .replace(FILLER, ' ')
    .replace(/[^\p{L}\p{N}'&+-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''
}

/** What spending is asked about, from the words after "on", "sa" or "for". */
function aboutIn(text: string, known: Known): About {
  const hash = /#([\p{L}\p{N}_-]+)/u.exec(text)?.[1]
  if (hash) return { tag: normalizeTag(hash) }
  const category = nameIn(text, known.categories)
  if (category) return { category }
  const tag = nameIn(text, known.tags)
  if (tag) return { tag }
  const after = /\b(?:on|sa|for|at|kay)\s+(.+)$/.exec(text)?.[1]
  if (!after) return {}
  let rest = after
  for (const [re] of PERIOD_WORDS) rest = rest.replace(re, ' ')
  const words = thing(rest)
  return words ? { words: words.toLowerCase() } : {}
}

export function understand(said: string, known: Known): Intent | null {
  const text = plainly(said)
  if (!text) return null
  const asks = /\?\s*$/.test(said.trim()) || QUESTION.test(text)
  /* Its days come out first, or "oct 23-25" is twenty-three pesos. */
  const ahead = readAhead(text, known.now)
  const goalBy = readBy(text, known.now)
  const spot = readAmount([ahead?.raw, goalBy?.raw].reduce((s: string, raw) => (raw ? s.replace(raw, ' ') : s), text))
  const amount = spot?.amount ?? null
  const has = (re: RegExp) => re.test(text)

  if (has(/^(hi|hello|hey|yo|kumusta|kamusta|good (morning|afternoon|evening))( spendr)?$/)) return { do: 'hello' }
  if (has(/^(thanks|thank you|salamat|ty|nice|great|ok thanks|okay thanks)( po| spendr)?$/)) return { do: 'thanks' }

  // Left to somebody else, and said so before anything is sent.
  const about = asks || supposes(text) ? gateOf(text) : null
  if (about) return { do: 'gate', about, amount: about === 'loan' ? amount : null }

  // What to do with money that is coming, before the words it shares with Help, limits and saving.
  if (asksToShare(text, supposes(text), asks)) return { do: 'share', amount: comingIn(text) }

  // How to do something in the app, before anything that shares its words.
  if (
    has(/^(how (do|can|to)|paano|pano|where (do|can) i (find|see|change|set|turn|add))\b/) &&
    !has(
      /\b(save (more|money|\d)|afford|spend(ing)? less|pay (it |them |this )?(off|down)|get out of|stop|sooner|faster|manage|improve|prioriti[sz]e)\b/,
    )
  )
    return { do: 'help', words: text }

  const limitWord = /\b(budgets?|limits?)\b/
  const realistic =
    /\b(realistic|right|ok(ay)?|reasonable|make sense|makes sense|too (low|high|tight|small|big)|adjust|tama|sakto|fair)\b/
  const category = nameIn(text, known.categories)

  if (
    has(/\b(tidy|clean( up)?|messy|ayusin|linisin)\b/) &&
    has(/\b(entr(y|ies)|transactions?|records?|logs?|names?|old)\b/)
  )
    return { do: 'tidy' }
  if (
    has(/\bcategor(y|ies)\b/) &&
    has(/\b(fit|match|right|ok(ay)?|make sense|makes sense|useful|enough|tama|need|suit)\b/)
  )
    return { do: 'categories' }

  // "Set food to 6,000" says enough without the word.
  if (category && amount != null && has(/^(set|change|raise|lower|cut) .*\bto\b/))
    return { do: 'limit', category, amount }
  if (has(limitWord)) {
    if (has(/\b(suggest|recommend|make me|help me)\b/)) return { do: 'budgets' }
    // "Set food to 6,000", "lower my food limit to 6k", and not "is 6,000 ok for food".
    if (
      category &&
      amount != null &&
      has(/\b(set|change|make|raise|lower|increase|decrease|cut|move|gawin|to)\b/) &&
      !has(realistic)
    )
      return { do: 'limit', category, amount }
    if (has(realistic)) return { do: 'budgets' }
  }

  // Something wanted. Asked with a price it has an answer; without one, it needs one.
  if (
    has(
      /\b(afford|can i (still )?(buy|get|order)|could i (buy|get)|should i (buy|get)|kaya (ko|ba)|kakayanin|pwede (ba )?(ko|ako|akong)? ?(bumili|bilhin|bumili ng)|okay (lang )?(ba )?bumili)\b/,
    )
  ) {
    const when = has(/\b(payday|next pay|after pay|sweldo|sahod)\b/) ? 'payday' : 'now'
    return { do: 'buy', what: thing(text, spot?.raw), amount, when }
  }
  if (has(/\bwish ?list\b/) && !asks)
    return { do: 'wish', what: thing(text.replace(/\bwish ?list\b|\b(add|put|park)\b/g, ' '), spot?.raw), amount }

  if (has(/\b(save|saving|mag-?ipon|ipon|itabi)\b/) && !has(/\bsaved\b/)) {
    const toward = /\b(?:save|saving|mag-?ipon|ipon)(?: up)?(?: [\d,.]+k?)? (?:for|para sa)\s+(.+)$/.exec(text)?.[1]
    if (toward && !/^(more|extra)\b/.test(toward))
      return { do: 'goal', what: thing(toward, spot?.raw, goalBy?.raw), amount, by: goalBy?.by ?? null }
    return { do: 'save', amount }
  }

  // "Baguio this weekend, 6k": a place or an event, days ahead, and money for it.
  if (
    !asks &&
    ahead &&
    has(/\b(trip|weekend|vacation|bakasyon|getaway|outing|party|birthday|wedding|staycation|going to|punta|lakad)\b/)
  ) {
    const name = thing(
      text.replace(/\b(trip|plan|planning|going|vacation|bakasyon|budget|set up|create|start|punta|lakad)\b/g, ' '),
      ahead.raw,
      spot?.raw,
    )
    if (name) return { do: 'trip', name, start: ahead.start, end: ahead.end, budget: amount }
  }

  if (has(/\b(who owes|owes? me|do i owe|(my )?debts?|may utang|utang (ko|sa akin|nila))\b/) && !has(/\bcards?\b/))
    return { do: 'debts' }
  if (
    has(/\b(credit cards?|cards?|spaylater|paylater|card bill)\b/) &&
    has(/\b(owe|pay|due|bills?|balance|utang|bayaran|bayad|much)\b/) &&
    // How to be rid of it is another question.
    !has(/\b(how (do|can|should) i|should i|which|first|sooner|faster|pay (it |them |this )?(off|down)|paano|pano)\b/)
  )
    return { do: 'cards' }

  if (
    has(/\b(left to spend|safe to spend)\b/) ||
    (asks &&
      has(/\b(can i (still )?spend|left|remaining|natitira|natira|pwede (ko )?(pang )?(gastusin|gumastos))\b/) &&
      !category)
  )
    return { do: 'left' }

  if (
    has(/\b(where|saan)\b.*\b(go|goes|went|gone|going|napunta|napupunta|spend|spending)\b/) ||
    has(/\b(why|bakit)\b.*\b(over|much|high|ubos|broke|laki|short|low)\b/)
  )
    return { do: 'where', period: periodIn(text) ?? 'this month' }

  if (
    has(/\b(how much|magkano|what|total|ilan)\b/) &&
    has(/\b(spen[dt]|spending|gastos|nagastos|ginastos|paid|cost)\b/)
  )
    return { do: 'spent', about: aboutIn(text, known), period: periodIn(text) }

  if (has(limitWord) && (asks || has(/^(my )?(budgets?|limits?)$/))) return { do: 'limits' }
  if (has(/\b(bills?|bayarin|due|upcoming|subscriptions?)\b/) && (asks || !amount)) return { do: 'bills' }

  const account = nameIn(text, known.accounts)
  if (has(/\b(balance|laman|how much (do i have|is in|money)|net worth)\b/) && (asks || !amount))
    return { do: 'balance', account }

  // A statement with an amount is something that happened.
  if (!asks && amount != null && !supposes(said)) return { do: 'log', text: said.trim() }
  return null
}
