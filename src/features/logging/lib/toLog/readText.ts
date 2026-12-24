import { quickParse } from '@/features/logging/lib/quickParse'
import { matchAccount } from '@/features/logging/lib/quickParse/accounts'
import { amountSpots, bestAmount } from '@/features/logging/lib/quickParse/amounts'
import { readDays } from '@/features/logging/lib/quickParse/dates'
import { isNoise, norm } from '@/features/logging/lib/quickParse/text'
import { takeTags } from '@/features/tags/lib/tags'
import { cleanTags } from '@/shared/lib/tagWords'

import { digitsForWords } from './numberWords'

import type { ToLog } from './entry'
import type { AmountSpot } from '@/features/logging/lib/quickParse/amounts'
import type { ParseCtx } from '@/features/logging/lib/quickParse/text'

/**
 * Words into things to log, on the phone, by the same parser quick log types
 * into (lib/quickParse.ts). One line, or one sentence, can hold several:
 *
 *   grab 250, kape 180, gcash     two, both paid with GCash
 *   jeep 13 kape 45               two, with nothing between them
 *   hotel 2,450, 3 nights         one
 *
 * So the text is cut where a list is cut, and a piece that is not a purchase
 * of its own goes back to the one it belongs to. What is only an account or a
 * day - at the start or the end - is about all of them.
 */

/** What is between two things in a list. A comma inside 1,200 is not, nor the dot after a line's number. */
const BETWEEN =
  /[;\n]|,(?!\d{3}(?!\d))|(?<!^\s*\d{1,2})\.(?=\s|$)|\s(?:tapos|then|and|at|saka|tsaka|plus|pati|\+|&)(?=\s)/giu

/** Around an account or a day, without being anything bought. */
const AROUND =
  /^(paid|pay|bayad|binayad|using|gamit|lahat|all|both|everything|it|thru|through|card|account|acct|wallet|was|were)$/

interface Span {
  from: number
  to: number
}

const likely = (text: string): AmountSpot[] => {
  const spots = amountSpots(text)
  const real = spots.filter(s => s.weight >= 0)
  return real.length ? real : spots.slice(0, 1)
}

/** Whether the words are only an account, a day, or what goes around one. */
function isAside(text: string, ctx: ParseCtx): boolean {
  let left = norm(takeTags(text).text)
  if (!left) return true
  const acct = matchAccount(text, ctx.accounts ?? [])
  if (acct) left = left.replace(acct.said, ' ')
  const days = readDays(text, ctx.today ?? new Date())
  if (days) left = left.replace(norm(days.raw), ' ')
  left = left.replace(/\b(last night|this morning|kagabi|kanina|tonight)\b/g, ' ')
  return left.split(' ').every(w => isNoise(w) || AROUND.test(w))
}

/** One piece with nothing between its things: "jeep 13 kape 45". */
function cutByNumbers(text: string, { from, to }: Span, ctx: ParseCtx): Span[] {
  const piece = text.slice(from, to)
  const spots = likely(piece)
  if (spots.length < 2) return [{ from, to }]
  // One written far more like money than the rest is the money: "tita's 60th - 500".
  const most = Math.max(...spots.map(s => s.weight))
  if (spots.some(s => most - s.weight > 1)) return [{ from, to }]
  const leading = !/\p{L}/u.test(piece.slice(0, spots[0].at))
  const cuts = leading ? spots.slice(1).map(s => s.at) : spots.slice(0, -1).map(s => s.at + s.len)
  const edges = [0, ...cuts, piece.length]
  const parts = edges.slice(1).map((end, i) => ({ from: from + edges[i], to: from + end }))
  // Every part has to say what it was: "dinner 500 600 cash" does not.
  const says = (p: Span) => {
    const part = text.slice(p.from, p.to)
    const s = bestAmount(amountSpots(part))
    if (!s) return false
    const rest = `${part.slice(0, s.at)} ${part.slice(s.at + s.len)}`
    return rest.replace(/[^\p{L}]/gu, '').length > 1 && !isAside(rest, ctx)
  }
  return parts.every(says) ? parts : [{ from, to }]
}

/** The things in a text, and what was said about all of them. */
export function splitThings(text: string, ctx: ParseCtx): { things: string[]; before: string; after: string } {
  const pieces: Span[] = []
  let before = ''
  let from = 0
  // "gcash: load 100, water bill 340", "dec 17: grab 180"
  const head = /^\s*([^:]{2,30}):\s/.exec(text)
  if (head && isAside(head[1], ctx)) {
    before = head[1]
    from = head[0].length
  }
  for (const m of text.matchAll(BETWEEN)) {
    if (m.index < from) continue
    pieces.push({ from, to: m.index })
    from = m.index + m[0].length
  }
  pieces.push({ from, to: text.length })

  const things: Span[] = []
  let after = ''
  /** Where words with no amount yet began: "coffee and bread 150" is one thing. */
  let waiting: number | null = null
  for (const p of pieces) {
    const piece = text.slice(p.from, p.to)
    if (!/[\p{L}\d]/u.test(piece)) continue
    const last = things.at(-1)
    if (amountSpots(piece).length) {
      const start = waiting ?? p.from
      waiting = null
      after = ''
      // Only a number, with nothing before it waiting for one: part of the last, "dinner, 500, 600".
      if (last && start === p.from && !/\p{L}/u.test(piece)) last.to = p.to
      else things.push({ from: start, to: p.to })
    } else if (waiting === null && isAside(piece, ctx)) {
      if (last) after = `${after} ${piece}`
      else before = `${before} ${piece}`
    } else if (last && waiting === null && /^\s*(?:\(|with\b|w\/|for\b|kasama\b|\d)/i.test(piece)) last.to = p.to
    else waiting ??= p.from
  }
  if (waiting !== null) {
    const last = things.at(-1)
    if (last) last.to = text.length
    else things.push({ from: waiting, to: text.length })
  }
  return {
    things: things.flatMap(t => cutByNumbers(text, t, ctx)).map(t => text.slice(t.from, t.to).trim()),
    before: before.trim(),
    after: after.trim(),
  }
}

const VERB =
  /^(?:i\s+|we\s+)?(?:just\s+|also\s+|then\s+)?(?:paid|spent|bought|got|had|nagbayad|bumili|gumastos)\b\s*(?:(?:for|on|at|a|an|some|the|ng|sa|ako|kami)\s+)*/i
/** "Nag-grab ako", "nag jollibee kami": it was Grab, and Jollibee. */
const NAG = /^nag(?:-\s*|\s+)(\S+)(?:\s+(?:ako|kami|tayo|kanina)\b)*/i
const LEAD = /^(?:(?:for|on|at|sa|ng|to|the|and|then|tapos|pati|saka)\s+)+/i
const TAIL = /(?:\s+(?:from|sa|via|using|gamit|with|on|by|for|at|ng|and|tapos|to|the|my|yung|na))+$/i

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Finds words that were normalised, in the text they came from. */
const asWritten = (said: string) =>
  new RegExp(
    String.raw`(?<![\p{L}\d])${said
      .split(' ')
      .map(escape)
      .join(String.raw`[^\p{L}\d]*`)}(?![\p{L}\d])`,
    'iu',
  )

/** What is left once the amount, the account and the day are taken out, in the person's own words. */
export function nameOf(text: string, spot: AmountSpot | null, said: Array<string | undefined>): string {
  let s = spot ? `${text.slice(0, spot.at)} ${text.slice(spot.at + spot.len)}` : text
  for (const w of said) if (w) s = s.replace(asWritten(w), ' ')
  s = s
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/^\s*(?:(?:[-–—•*·>]|\d{1,2}[.)])\s*)+(?=\D)/u, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(VERB, '')
    .replace(NAG, '$1')
    .replace(LEAD, '')
  for (let was = ''; was !== s;) {
    was = s
    s = s
      .replace(TAIL, '')
      .replace(/[\s,;:.\-–—=(+&/]+$/u, '')
      .replace(/^[\s,;:.\-–—=)+&/]+/u, '')
  }
  s = s.replace(/\s+([,;:.])/g, '$1')
  return s.charAt(0).toUpperCase() + s.slice(1, 80)
}

/** One thing, with everything the phone can tell about it. */
export function readThing(said: string, line: number, ctx: ParseCtx): Omit<ToLog, 'key'> {
  const { text, tags } = takeTags(said)
  const p = quickParse(text, ctx)
  const transfer = p.type === 'transfer'
  const spots = likely(text)
  const best = bestAmount(spots)
  const rivals = spots.filter(s => s !== best && best && best.weight - s.weight < 3)
  const amounts = !transfer && p.fee === null && rivals.length ? spots.map(s => s.amount) : undefined
  // While it could be either number, neither is part of its name.
  const words = amounts
    ? spots.reduce((s, x) => (x === best ? s : s.slice(0, x.at) + ' '.repeat(x.len) + s.slice(x.at + x.len)), text)
    : text
  const typed = p.matched.account?.via === 'typo' ? p.matched.account.typed : undefined
  const day = p.matched.date ? p.date : null
  return {
    line,
    said,
    type: p.type as ToLog['type'],
    what: transfer
      ? ''
      : nameOf(
          words,
          best,
          [
            typed ?? (p.matched.account?.via === 'name' ? p.matched.account.value : undefined) ?? p.unknownAccount,
            p.matched.date,
            // Only a category's name is that category, not a thing called it.
            norm(text.replace(/[\d.,]+/g, ' ')) === norm(p.matched.category?.via === 'name' ? p.category : '')
              ? p.category!
              : undefined,
          ].map(w => w && norm(w)),
        ),
    // Two that are as likely as each other are the person's to choose between.
    amount: amounts ? null : p.amount,
    category: transfer ? null : p.category,
    account: transfer ? p.fromAccount : p.account,
    toAccount: transfer ? p.toAccount : null,
    day,
    fee: transfer ? p.fee : null,
    ...(typed ? { accountSaid: typed } : {}),
    ...(p.unknownAccount ? { unknownAccount: p.unknownAccount } : {}),
    ...(amounts ? { amounts } : {}),
    ...(tags.length && !transfer ? { tags } : {}),
  }
}

/** Everything to log in one line of a note, or in one sentence said. */
export function readText(text: string, line: number, ctx: ParseCtx): ToLog[] {
  if (!/[\p{L}\d]/u.test(text)) return []
  const whole = readThing(text, line, ctx)
  // Its two accounts and its fee are one thing, however many numbers it has.
  if (whole.type === 'transfer' && whole.amount) return [{ key: `${line}.0`, ...whole }]

  const { things, before, after } = splitThings(text, ctx)
  const read = things.length > 1 || before || after ? things.map(t => readThing(t, line, ctx)) : [whole]

  const accounts = ctx.accounts ?? []
  const today = ctx.today ?? new Date()
  for (const about of [after, before]) {
    if (!about) continue
    const acct = matchAccount(about, accounts)
    const when = quickParse(about, { today })
    for (const e of read) {
      if (when.tags.length && e.type !== 'transfer') e.tags = cleanTags([...(e.tags ?? []), ...when.tags])
      if (acct && e.type !== 'transfer' && !namesItsAccount(e, accounts)) {
        e.account = acct.name
        if (!acct.name) e.unknownAccount ??= acct.said
        else if (!acct.exact) e.accountSaid = acct.said
      }
      if (when.matched.date) e.day ??= when.date
    }
  }
  /* The account after the last amount is for the ones before it too: nobody
     says "gcash" three times. Not over one the ledger already knew. */
  const end = read.at(-1)
  if (read.length > 1 && end?.account && namesItsAccount(end, accounts)) {
    for (const e of read) if (!e.account && !e.unknownAccount && e.type !== 'transfer') e.account = end.account
  }
  // And so is a tag at the end, when it is the only one: "grab 250, kape 180 #baguio".
  if (end?.tags && /#[^\s]+\s*$/.test(text) && read.every(e => e === end || !e.tags)) {
    for (const e of read) if (e.type !== 'transfer') e.tags = end.tags
  }
  return read.map((e, i) => ({ key: `${line}.${i}`, ...e }))
}

const namesItsAccount = (e: Omit<ToLog, 'key'>, accounts: NonNullable<ParseCtx['accounts']>) =>
  !!e.unknownAccount || matchAccount(e.said, accounts)?.name === e.account

/**
 * Something said: the same, once its amounts are digits. Each thing in it
 * counts as a line of its own, so that when one is not clear, only its words
 * are asked about (hooks/useSmartRead.ts).
 */
export const readSpeech = (text: string, ctx: ParseCtx): ToLog[] =>
  readText(digitsForWords(text.replace(/\bhash\s?tag\s+/gi, '#')), 0, ctx).map((e, i) => ({
    ...e,
    line: i + 1,
    key: `${i + 1}.0`,
  }))
