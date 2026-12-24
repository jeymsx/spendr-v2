import { dayOf } from './days'

import type { CardNow, CardToPay } from './cardNow'

/**
 * The plan for one payday: what comes off the salary before the rest is yours.
 *
 * It moves no money and logs nothing. It is only the answers the sum needs
 * (leftToSpend.ts): how much of each card this salary pays, how much goes to
 * savings, anything else set aside, and any money kept out of it altogether.
 * Bills are not in it, because the app knows them already.
 *
 * One object in meta, synced through user_preferences.payday_plan (042) like
 * the game plan for the year. Before 042 has run the column is left out and
 * the plan stays on the device that made it.
 */

export const PAYDAY_PLAN_KEY = 'paydayPlan'

/** How much of a card this salary pays. */
export type CardChoice = 'all' | 'half' | 'min' | 'other'
const CHOICES: readonly CardChoice[] = ['all', 'half', 'min', 'other']

export interface PlannedCard {
  choice: CardChoice
  /** What is left for a later payday, in the card's currency. */
  putOff: number
  /** The last day the bill covers, YYYY-MM-DD: which bill this was about. */
  through: string
}

export interface PlanLine {
  id: string
  name: string
  amount: number
}

export interface PaydayPlan {
  /** YYYY-MM-DD, the day the salary came in. */
  from: string
  /** YYYY-MM-DD, the next payday. Not included. */
  until: string
  /** Kept out of it: money that was there before the salary, say. */
  keep: number
  /** To move to savings before the next payday. */
  savings: number
  /** By cardKey (cardNow.ts). A card that is not here is paid in full. */
  cards: Record<string, PlannedCard>
  lines: PlanLine[]
  /** The currency its amounts are in. */
  currency: string
  madeAt: string
}

/** What the sum reads: a plan, or what stands in for one. */
export type PlanAnswers = Pick<PaydayPlan, 'keep' | 'savings' | 'cards' | 'lines'>

export const NO_PLAN: PlanAnswers = { keep: 0, savings: 0, cards: {}, lines: [] }

const round2 = (n: number): number => Math.round(n * 100) / 100
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
/** An amount of money, or 0 for anything that is not one. */
const money = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? round2(x) : 0)

/**
 * A stored plan, checked: a row from a newer version, or one written by hand,
 * can never break Home. Null when it is not a plan at all.
 */
export function readPaydayPlan(value: unknown): PaydayPlan | null {
  if (!isRecord(value)) return null
  const { from, until } = value
  if (typeof from !== 'string' || typeof until !== 'string' || !dayOf(from) || !dayOf(until) || until <= from)
    return null
  const cards: Record<string, PlannedCard> = {}
  if (isRecord(value.cards)) {
    for (const [key, c] of Object.entries(value.cards)) {
      if (!isRecord(c) || typeof c.through !== 'string' || !dayOf(c.through)) continue
      const choice = CHOICES.find(x => x === c.choice)
      if (choice) cards[key] = { choice, putOff: money(c.putOff), through: c.through }
    }
  }
  const lines = (Array.isArray(value.lines) ? value.lines : [])
    .filter(isRecord)
    .map((l, i) => ({
      id: typeof l.id === 'string' && l.id ? l.id : `line${i}`,
      name: typeof l.name === 'string' ? l.name.trim().slice(0, 60) : '',
      amount: money(l.amount),
    }))
    .filter(l => l.name && l.amount > 0)
    .slice(0, 30)
  return {
    from,
    until,
    keep: money(value.keep),
    savings: money(value.savings),
    cards,
    lines,
    currency: typeof value.currency === 'string' && value.currency ? value.currency : 'PHP',
    madeAt: typeof value.madeAt === 'string' ? value.madeAt : '',
  }
}

// ── What a card can be paid ──

export interface CardOption {
  choice: Exclude<CardChoice, 'other'>
  /** What comes off this salary. */
  pay: number
  /** Why it cannot be picked, or null when it can. */
  why: 'due-first' | null
}

/**
 * The ways to pay a card from this salary.
 *
 * Half now and half next payday only works when the next payday comes on or
 * before the due date. When it does not, it is still listed and says so: left
 * out, it would look like something the app forgot.
 *
 * @param until  the next payday
 */
export function cardOptions(toPay: CardToPay, until: Date): CardOption[] {
  const out: CardOption[] = [{ choice: 'all', pay: toPay.amount, why: null }]
  out.push({
    choice: 'half',
    pay: round2(toPay.amount / 2),
    why: toPay.due && toPay.due < until ? 'due-first' : null,
  })
  if (toPay.billed && toPay.minimum > 0 && toPay.minimum < toPay.amount - 0.005)
    out.push({ choice: 'min', pay: toPay.minimum, why: null })
  return out
}

/** The plan's entry for a card, from what was picked. Paying all of it needs none. */
export function planCard(toPay: CardToPay, choice: CardChoice, pay: number): PlannedCard | null {
  const paid = Math.min(toPay.amount, Math.max(0, round2(pay)))
  const putOff = round2(toPay.amount - paid)
  return choice === 'all' || putOff <= 0.005 ? null : { choice, putOff, through: toPay.through }
}

/** Set a card's answer in a plan's cards, or take it out. */
export function withCard(
  cards: Record<string, PlannedCard>,
  key: string,
  entry: PlannedCard | null,
): Record<string, PlannedCard> {
  const next = { ...cards }
  if (entry) next[key] = entry
  else delete next[key]
  return next
}

/**
 * The next payday's plan, started from the last one.
 *
 * Savings, the lines you added and what you keep out of it come along as they
 * were. A card paid by halves goes on by halves: the second half of the same
 * bill comes off this salary, and a new bill is halved again when there is
 * time to. The minimum and an amount of your own were about one bill, and are
 * not carried: owing the bank interest is not something to go on assuming.
 */
export function nextPlan(last: PaydayPlan | null, cards: readonly CardNow[], until: Date): PlanAnswers {
  if (!last) return NO_PLAN
  const kept: Record<string, PlannedCard> = {}
  for (const c of cards) {
    const before = last.cards[c.key]
    if (before?.choice !== 'half' || !c.toPay || before.through === c.toPay.through) continue
    const half = cardOptions(c.toPay, until).find(o => o.choice === 'half')
    const entry = half && !half.why ? planCard(c.toPay, 'half', half.pay) : null
    if (entry) kept[c.key] = entry
  }
  return { keep: last.keep, savings: last.savings, cards: kept, lines: last.lines }
}
