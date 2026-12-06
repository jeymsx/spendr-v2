/** Reading a quick entry's text: amounts, fees and words. Part of lib/quickParse.js. */

import { STOPWORDS } from '../quickParseSeed'
import { SINGLE_MARKS } from '../currency'

/**
 * What the ledger taught us, keyed by learned phrase.
 *
 * Declared because this object is the entire contract between learnLedger and
 * quickParse - it crosses a module boundary, gets persisted by callers, and
 * has a documented shorthand form (merchantMap) that predates it.
 *
 * @typedef {object} Knowledge
 * @property {Record<string, string>} category  phrase -> category name
 * @property {Record<string, string>} account   phrase -> account name
 * @property {Record<string, string>} type      phrase -> 'expense' | 'inflow'
 * @property {Record<string, {median: number, n: number}>} amount
 * @property {string[]} keys
 * @property {Array<[string, string]>} [fuzzyTerms]  token -> the key it stands for
 */

/**
 * Thresholds, all injectable. Every one of these was moved by holdout
 * measurement rather than argued about, which is why they are options at all.
 *
 * @typedef {object} LearnOpts
 * @property {string|number|Date} [now]  injectable so tests are not time-dependent
 * @property {number} [halfLifeDays]
 * @property {number} [minRowsForWord]
 * @property {number} [categoryLead]
 * @property {number} [accountLead]
 * @property {number} [accountMinRows]
 * @property {number} [typeLead]
 */

/**
 * What the parser is allowed to resolve against.
 *
 * @typedef {object} ParseCtx
 * @property {Array<Partial<Account>>} [accounts]
 * @property {Array<Partial<Category>>} [categories]
 * @property {Array<Partial<Recurring>>} [recurring]
 * @property {Array<Partial<Template>>} [templates]
 * @property {Record<string, string>} [merchantMap]  the category-only shorthand
 * @property {Knowledge} [knowledge]
 * @property {Date} [today]
 */

/* Built once, and with String.raw - see the note on FEE_AFTER below for why
   interpolating a pattern is a trap and what makes this spelling safe. */
const SUFFIXED = new RegExp(
  String.raw`(?:^|[\s${SINGLE_MARKS}phpPHP])(\d[\d,]*(?:\.\d+)?)\s*([km])\b`, 'i')

/** "1.5k" -> 1500, "1,200" -> 1200, "150.75" -> 150.75
 *  @param {string} text
 *  @returns {{amount: number, at: number, len: number, raw: string}|null} */
export function readAmount(text) {
  // The k/m suffix has to be tried first: a bare \d+ would match the 1 of 1.5k
  // and leave ".5k" behind as description.
  const suffixed = SUFFIXED.exec(text)
  if (suffixed) {
    const n = parseFloat(suffixed[1].replace(/,/g, ''))
    const mult = suffixed[2].toLowerCase() === 'k' ? 1e3 : 1e6
    return { amount: n * mult, at: suffixed.index, len: suffixed[0].length, raw: suffixed[0] }
  }
  const plain = /(\d[\d,]*(?:\.\d{1,2})?)/.exec(text)
  if (!plain) return null
  return {
    amount: parseFloat(plain[1].replace(/,/g, '')),
    at: plain.index,
    len: plain[0].length,
    raw: plain[0],
  }
}

/**
 * A transfer fee, tacked onto the end the way people actually write one:
 * "500 from gcash to maya, 18 tf" - or "18 fee", or "18 transfer fee".
 *
 * Two guards, because "fee" is also an ordinary English word that shows up in
 * real merchant names. This ledger has "PPark Entrance Fee", "VLiner
 * Reservation Fee", "Withdraw Service Fee" and "Clearance Fee to Gelo", and
 * reading a fee out of any of those would silently eat the amount.
 *
 *   1. The string must contain at least TWO numbers. "200 entrance fee" has
 *      one, so there is nothing to be a fee ALONGSIDE, and it is left alone.
 *   2. The number must be ADJACENT to the fee word. In "1500 entrance fee"
 *      the word before "fee" is "entrance", not a number.
 *
 * Both orders are accepted - "18 tf" and "tf 18" - because the abbreviation
 * invites either.
 */
/* String.raw, and that is the whole reason it is there.

   These were regex literals with a note explaining why: inside an ORDINARY
   template literal `\s` is just `s`, so building them by interpolation once
   silently produced `[s,]` and matched nothing. But the mark can no longer be
   written into them - the ledger might be in dollars - so interpolation is
   now required, and String.raw is what makes it safe: it hands the pattern to
   the RegExp constructor with every backslash still in it. */
const FEE_AFTER = new RegExp(
  String.raw`(?:^|[\s,])(?:[${SINGLE_MARKS}]\s*)?(\d[\d,]*(?:\.\d+)?)\s*(?:tf|transfer\s+fee|fee)\b`, 'i')
const FEE_BEFORE = new RegExp(
  String.raw`(?:^|[\s,])(?:tf|transfer\s+fee|fee)\s*(?:[${SINGLE_MARKS}]\s*)?(\d[\d,]*(?:\.\d+)?)\b`, 'i')

/** @param {string} text @returns {{amount: number, at: number, len: number}|null} */
export function readFee(text) {
  const numbers = text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []
  if (numbers.length < 2) return null
  const m = FEE_AFTER.exec(text) ?? FEE_BEFORE.exec(text)
  if (!m) return null
  const amount = parseFloat(m[1].replace(/,/g, ''))
  if (!Number.isFinite(amount)) return null
  return { amount, at: m.index, len: m[0].length }
}

/** Normalise for matching: lowercase, collapse whitespace, drop punctuation. */
/** @param {unknown} s */
export const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()

/** @param {string} w */
const isNumeric = (w) => /^\d+$/.test(w)
/** @param {string} w */
export const isNoise = (w) => !w || isNumeric(w) || STOPWORDS.has(w)
