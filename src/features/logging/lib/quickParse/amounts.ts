/** Which number in a line is the money. Part of features/logging/lib/quickParse.ts. */

import { SINGLE_MARKS } from '@/shared/lib/money/currency'

import { MONTH } from './dates'

/**
 * A line can hold several numbers and only one of them is what was paid:
 * "7-eleven 75", "lrt 2 to work 25", "3 nights hotel 4,500", "dec 17 grab 180".
 * The first number used to win, which filed a 7-Eleven run at seven pesos.
 *
 * So every number is looked at with what is on either side of it. One that is
 * plainly something else - part of a name, a date, a time, a weight - is left
 * out altogether, and a line with no other number has no amount: asking for it
 * is better than a confident 7. Of the rest, the one written most like money
 * wins, and the first of equals, as before.
 */
export interface AmountSpot {
  amount: number
  /** Where it is, with its currency mark: the part to take out of the words. */
  at: number
  len: number
  raw: string
  /** How much it is written like money. Below zero is most likely a count. */
  weight: number
}

const NUMBER = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g

const MARK_BEFORE = new RegExp(String.raw`(?:[${SINGLE_MARKS}]|(?:^|[^\p{L}])(?:php|p))\s*$`, 'iu')
const MARK_AFTER = new RegExp(String.raw`^(?:\s*(?:php|pesos?|piso)\b|\s*[${SINGLE_MARKS}]|p\b)`, 'iu')
const TIMES = /^\s*([km])\b/i

const MONTH_BEFORE = new RegExp(String.raw`(?:^|[^\p{L}])${MONTH}\.?\s*(?:\d{1,2}\s*[-–&]\s*)?$`, 'iu')
const MONTH_AFTER = new RegExp(String.raw`^(?:\s*[-–&]\s*\d{1,2})?\s*${MONTH}\b`, 'i')

/** Words a small number belongs to: "terminal 3". Up to 12, since "toll gate 45" is a toll. */
const PLACE_BEFORE =
  /(?:^|[^\p{L}])(?:lrt|mrt|line|terminal|gate|floor|flr|level|lvl|phase|batch|day|week|part|vol|volume|grade|version|chapter|season|route|platform)[-\s]*$/iu
/** And some a bigger one can: "iphone 15", "size 38". */
const MODEL_BEFORE = /(?:^|[^\p{L}])(?:iphone|ipad|galaxy|ps|size|episode|ep)\s*$/iu
/** Any number at all: "#58". */
const NUMBERED_BEFORE = /(?:#|\b(?:no\.|invoice|ref))\s*$/i
/** Most likely a door rather than a price, unless it is the only number: "room 1204", "hotel room 1500". */
const DOOR_BEFORE = /(?:^|[^\p{L}])(?:room|rm|unit|bldg|building|block|blk)\.?\s*$/iu

const MEASURE_AFTER = /^(?:\s?(?:kgs?|kilos?|km|ml|litres?|liters?|gb|mb)\b|(?:g|l|x)\b)/i
const COUNT_AFTER =
  /^\s?(?:pcs?|pieces?|packs?|pax|persons?|people|katao|tickets?|bottles?|cans?|cups?|box(?:es)?|hrs?|hours?|mins?|minutes?|days?|araw|nights?|gabi|weeks?|months?|yrs?|years?|pairs?|heads?|%)(?![\p{L}])/iu

/** A year rather than two thousand pesos: "this 2026", "since 2025", "dec 24, 2026". */
const YEAR_BEFORE = new RegExp(
  String.raw`(?:^|[^\p{L}])(?:this|last|next|in|year|since|until|till|taong|noong|ngayong|${MONTH}\.?(?:\s*\d{1,2},?)?)\s*$`,
  'iu',
)

/** 7-Eleven, however it is written. */
const SEVEN_ELEVEN = /\b7\s*[-/]?\s*eleven\b|\b7[-/]11\b/gi

function isSomethingElse(n: number, before: string, after: string, written: string): boolean {
  // Glued to letters: s24, 2go, 3-in-1, 32nd, 10pm. "250grab" only wants its space.
  if (/\p{L}$/u.test(before)) return true
  if (n < 10 && /^-?\p{L}/u.test(after)) return true
  if (/^\p{L}{1,2}(?!\p{L})/u.test(after)) return true
  // 7:30, 12/17, 1/2.
  if (/\d[:/]$/.test(before) || /^[:/]\d/.test(after)) return true
  if (/^\s?%/.test(after)) return true
  if (Number.isInteger(n) && n <= 31 && (MONTH_BEFORE.test(before) || MONTH_AFTER.test(after))) return true
  if (n <= 12 && /^\s?(?:am|pm|nn)\b/i.test(after)) return true
  // The trains go up to seven, and no fare is under ten.
  if (n <= 12 && PLACE_BEFORE.test(before)) return true
  if (n <= 99 && MODEL_BEFORE.test(before)) return true
  if (NUMBERED_BEFORE.test(before)) return true
  if (/^20[23]\d$/.test(written) && YEAR_BEFORE.test(before) && !/cash\s*in\s*$/i.test(before)) return true
  if (MEASURE_AFTER.test(after)) return true
  if (n <= 99 && COUNT_AFTER.test(after)) return true
  if (/(?:^|\s)x\s?$/i.test(before) || /^\s?x\s?\d/i.test(after)) return true
  // "1." and "2)" in front of a line.
  if (n <= 99 && !before.trim() && /^[.)]\s/.test(after)) return true
  // A phone or reference number: nobody writes commas or centavos in one.
  return /^\d{10,}$/.test(written)
}

/** Every number that could be the money, in the order they are written. */
export function amountSpots(text: string): AmountSpot[] {
  const names = [...text.matchAll(SEVEN_ELEVEN)].map(m => [m.index, m.index + m[0].length])
  const out: AmountSpot[] = []
  for (const m of text.matchAll(NUMBER)) {
    let at = m.index
    let end = at + m[0].length
    if (names.some(([a, b]) => at >= a && at < b)) continue
    const before = text.slice(0, at)
    let after = text.slice(end)
    let n = parseFloat(m[0].replace(/,/g, ''))
    if (!(n > 0)) continue

    const mark = MARK_BEFORE.exec(before)
    const times = TIMES.exec(after)
    if (times) {
      n *= times[1].toLowerCase() === 'k' ? 1e3 : 1e6
      end += times[0].length
      after = text.slice(end)
    }
    const word = MARK_AFTER.exec(after)
    if (!mark && !times && !word && isSomethingElse(n, before, after, m[0])) continue
    // "s1k", "b2m": a number inside a word is part of it whatever comes after.
    if (!mark && /\p{L}$/u.test(before)) continue

    if (mark)
      at = mark.index + (/^[^\p{L}\d]/u.test(mark[0]) && !new RegExp(`^[${SINGLE_MARKS}]`).test(mark[0]) ? 1 : 0)
    if (word) end += word[0].length

    let weight = 0
    if (mark || word) weight += 4
    // "2m" can be two million, or two metres.
    if (times && n < 1e6) weight += 3
    if (/,|\.\d\d$/.test(m[0])) weight += 2
    if (/[-–—:=]\s*$/.test(text.slice(0, at))) weight += 2
    // First or last in the line is where an amount goes.
    if (!text.slice(0, at).trim() || /^[^\p{L}\d]*(?:\(|$)/u.test(text.slice(end))) weight += 1
    if (!mark && !word && !times && ((n < 10 && Number.isInteger(n)) || DOOR_BEFORE.test(before))) weight -= 2
    out.push({ amount: Math.round(n * 100) / 100, at, len: end - at, raw: text.slice(at, end), weight })
  }
  return out
}

/** The one written most like money, and the first of equals. */
export const bestAmount = (spots: AmountSpot[]): AmountSpot | null =>
  spots.reduce<AmountSpot | null>((best, s) => (best && best.weight >= s.weight ? best : s), null)
