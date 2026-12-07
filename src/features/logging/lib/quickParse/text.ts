/** Reading a quick entry's text: amounts, fees and words. Part of features/logging/lib/quickParse.ts. */

import { STOPWORDS } from '@/features/logging/lib/quickParseSeed'
import { SINGLE_MARKS } from '@/shared/lib/money/currency'

import type { Account, Category, Recurring, Template } from '@/types'

/**
 * What the ledger taught us, keyed by learned phrase.
 *
 * Declared because this object is the entire contract between learnLedger and
 * quickParse - it crosses a module boundary, gets persisted by callers, and
 * has a documented shorthand form (merchantMap) that predates it.
 */
export interface Knowledge {
  /** Phrase -> category name. */
  category: Record<string, string>
  /** Phrase -> account name. */
  account: Record<string, string>
  /** Phrase -> 'expense' | 'inflow'. */
  type: Record<string, string>
  amount: Record<string, { median: number; n: number }>
  keys: string[]
  /** Token -> the key it stands for. */
  fuzzyTerms?: Array<[string, string]>
}

/**
 * Thresholds, all injectable. Every one of these was moved by holdout
 * measurement rather than argued about, which is why they are options at all.
 */
export interface LearnOpts {
  /** Injectable so tests are not time-dependent. */
  now?: string | number | Date
  halfLifeDays?: number
  minRowsForWord?: number
  categoryLead?: number
  accountLead?: number
  accountMinRows?: number
  typeLead?: number
}

/** What the parser is allowed to resolve against. */
export interface ParseCtx {
  accounts?: Array<Partial<Account>>
  categories?: Array<Partial<Category>>
  recurring?: Array<Partial<Recurring>>
  templates?: Array<Partial<Template>>
  /** The category-only shorthand. */
  merchantMap?: Record<string, string>
  knowledge?: Knowledge
  today?: Date
}

/* Built once, and with String.raw - see the note on FEE_AFTER below for why
   interpolating a pattern is a trap and what makes this spelling safe. */
const SUFFIXED = new RegExp(String.raw`(?:^|[\s${SINGLE_MARKS}phpPHP])(\d[\d,]*(?:\.\d+)?)\s*([km])\b`, 'i')

/** "1.5k" -> 1500, "1,200" -> 1200, "150.75" -> 150.75 */
export function readAmount(text: string): { amount: number; at: number; len: number; raw: string } | null {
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
  String.raw`(?:^|[\s,])(?:[${SINGLE_MARKS}]\s*)?(\d[\d,]*(?:\.\d+)?)\s*(?:tf|transfer\s+fee|fee)\b`,
  'i',
)
const FEE_BEFORE = new RegExp(
  String.raw`(?:^|[\s,])(?:tf|transfer\s+fee|fee)\s*(?:[${SINGLE_MARKS}]\s*)?(\d[\d,]*(?:\.\d+)?)\b`,
  'i',
)

export function readFee(text: string): { amount: number; at: number; len: number } | null {
  const numbers = text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []
  if (numbers.length < 2) return null
  const m = FEE_AFTER.exec(text) ?? FEE_BEFORE.exec(text)
  if (!m) return null
  const amount = parseFloat(m[1].replace(/,/g, ''))
  if (!Number.isFinite(amount)) return null
  return { amount, at: m.index, len: m[0].length }
}

/** Normalise for matching: lowercase, collapse whitespace, drop punctuation. */
export const norm = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const isNumeric = (w: string) => /^\d+$/.test(w)
export const isNoise = (w: string) => !w || isNumeric(w) || STOPWORDS.has(w)
