import { isIncome, isSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { formatWhole, roundMoney } from '@/shared/lib/money/currency'
import { convert } from '@/shared/lib/money/fx'
import { getFxContext, txBase } from '@/shared/lib/money/fxContext'
import { fmt, getBaseCurrency } from '@/shared/lib/money/money'
import { rangeWords } from '@/shared/lib/months'
import { cleanTags, MAX_TAGS, normalizeTag, tagCounts } from '@/shared/lib/tagWords'
import { isoToDateInput } from '@/shared/lib/txDate'

import type { Transaction, TripRow } from '@/types'

/**
 * Tags on the ledger: words that group entries across categories.
 *
 * A category says what something was. A tag says what it was for: `#baguio`
 * holds a bus fare, a hotel and three dinners. An entry may have several, and
 * counts once in each. Transfers have none, since moving money between your
 * own accounts is not for anything.
 *
 * ── A trip is a tag with more to it ──
 *
 * Give a tag dates, a budget, or both, and it has a row in `trips`. While its
 * dates are on, a new entry starts with it; what belongs to it is always what
 * carries the tag, so a hotel paid a month before the trip is in, and lunch
 * at home on the day you left can be taken out.
 *
 * ── And the monthly limits ──
 *
 * A weekend away would break every limit it touches, and a budget that is
 * broken by a trip already budgeted for teaches nothing. So a trip's spending
 * stays out of the monthly category limits unless it is told not to
 * (`outside`). It is still spending everywhere else: totals, net worth, what
 * is left to spend. Each row carries the answer (`outsideLimits`, written by
 * db/tags.ts), so a screen measuring a limit has one thing to ask:
 * isLimitSpend (features/transactions/lib/flows.ts).
 *
 * Nothing here touches the database or the clock.
 */

/** Whether an entry can carry tags. */
export const canTag = (tx?: { type?: string } | null) => tx?.type === 'expense' || tx?.type === 'inflow'

/** The row a tag's dates and budget are in, if it has any. Two devices can each have made one: the newest is it. */
export function tripFor(trips: readonly TripRow[] | null | undefined, tag: string): TripRow | null {
  let found: TripRow | null = null
  for (const t of trips ?? []) if (t.tag === tag && (!found || (t.updatedAt ?? '') > (found.updatedAt ?? ''))) found = t
  return found
}

/** @param day  'YYYY-MM-DD' */
export const isOn = (trip: TripRow, day: string) => !!trip.start && !!trip.end && trip.start <= day && day <= trip.end

/** The tags a new entry on `day` starts with: those whose dates it falls in, the one that began last first. */
export function tagsOn(trips: readonly TripRow[] | null | undefined, day: string): string[] {
  const on = (trips ?? []).filter(t => isOn(t, day) && tripFor(trips, t.tag) === t)
  return cleanTags(on.sort((a, b) => (b.start ?? '').localeCompare(a.start ?? '')).map(t => t.tag))
}

/** Whether spending with these tags stays out of the monthly limits. */
export function isOutside(tags: readonly string[] | null | undefined, trips: readonly TripRow[] | null | undefined) {
  return (tags ?? []).some(tag => {
    const trip = tripFor(trips, tag)
    return !!trip && trip.outside !== false
  })
}

/** What to write on a row for these tags: the words, and whether they keep it out of the limits. */
export function tagFields(
  tags: unknown,
  trips: readonly TripRow[] | null | undefined,
): { tags: string[] | null; outsideLimits: boolean | null } {
  const clean = cleanTags(tags)
  return { tags: clean.length ? clean : null, outsideLimits: isOutside(clean, trips) || null }
}

/** Two tag lists that say the same thing, whatever order they are in. */
export function sameTags(a: readonly string[] | null | undefined, b: readonly string[] | null | undefined) {
  const x = a ?? []
  const y = b ?? []
  return x.length === y.length && x.every(t => y.includes(t))
}

// ── Reading them out of what was typed ──────────────────────────────────────

/* A # at the start or after a space, then a word with a letter in it: "#5"
   and "order #1042" are numbers, not tags. */
const HASH = /(^|\s)#([\p{L}\p{N}_-]+)/gu
const HAS_LETTER = /\p{L}/u

/** The words in a line that are tags, and the line without them. */
export function takeTags(text: string): { text: string; tags: string[] } {
  const tags: string[] = []
  const rest = text.replace(HASH, (whole: string, before: string, word: string) => {
    if (!HAS_LETTER.test(word)) return whole
    tags.push(word)
    return before
  })
  return tags.length ? { text: rest.replace(/\s{2,}/g, ' ').trim(), tags: cleanTags(tags) } : { text, tags: [] }
}

/** The tag being typed at the end of a line, without its #; null when none is. An empty string is a # just typed. */
export function typingTag(text: string): string | null {
  const m = /(?:^|\s)#([\p{L}\p{N}_-]*)$/u.exec(text)
  return m ? normalizeTag(m[1]) : null
}

/** The line with the tag being typed at its end taken off, for when one is picked instead. */
export const dropTyping = (text: string) => text.replace(/(^|\s)#[\p{L}\p{N}_-]*$/u, '$1').trimEnd()

// ── Choosing one ────────────────────────────────────────────────────────────

export interface TagChoice {
  tag: string
  /** How many entries carry it. */
  count: number
  /** Its dates are on. */
  on: boolean
  trip: TripRow | null
}

/**
 * The tags to choose from: the ones whose dates are on, then the most used.
 * A trip not yet used by anything is among them.
 *
 * @param query  what has been typed: those that start with it come before those that hold it
 */
export function tagChoices({
  transactions,
  trips,
  day,
  query = '',
}: {
  transactions: ReadonlyArray<{ tags?: string[] | null }> | null | undefined
  trips: readonly TripRow[] | null | undefined
  day: string
  query?: string
}): TagChoice[] {
  const counts = new Map(tagCounts([...(transactions ?? [])]).map(c => [c.tag, c.count]))
  for (const t of trips ?? []) if (!counts.has(t.tag)) counts.set(t.tag, 0)
  const q = normalizeTag(query)
  return [...counts]
    .filter(([tag]) => !q || tag.includes(q))
    .map(([tag, count]) => {
      const trip = tripFor(trips, tag)
      return { tag, count, on: !!trip && isOn(trip, day), trip }
    })
    .sort(
      (a, b) =>
        Number(b.on) - Number(a.on) ||
        (q ? Number(b.tag.startsWith(q)) - Number(a.tag.startsWith(q)) : 0) ||
        b.count - a.count ||
        a.tag.localeCompare(b.tag),
    )
}

/** Whether another tag still fits. */
export const roomFor = (tags: readonly string[]) => tags.length < MAX_TAGS

// ── Adding them up ──────────────────────────────────────────────────────────

export interface TagTotal {
  tag: string
  /** What it cost: spending, less refunds and less money that came in with it. */
  net: number
  spent: number
  received: number
  /** Purchases and money in; an installment plan is one. */
  count: number
}

/**
 * What each tag comes to over these rows, dearest first. A row with two tags
 * counts in both, so these do not add up to the whole.
 *
 * `rows` as spending (features/transactions/lib/installments.ts spendingRows):
 * a plan is its whole price, once. Not done here, since a plan put through
 * that twice is multiplied twice.
 */
export function tagTotals(rows: Transaction[]): TagTotal[] {
  const by = new Map<string, TagTotal>()
  for (const t of rows) {
    if (!t.tags?.length) continue
    const out = isSpend(t)
    if (!out && !isIncome(t)) continue
    const amount = txBase(t)
    for (const tag of new Set(t.tags)) {
      const row = by.get(tag) ?? { tag, net: 0, spent: 0, received: 0, count: 0 }
      if (out) row.spent += amount
      else row.received += amount
      row.count++
      by.set(tag, row)
    }
  }
  return [...by.values()]
    .map(r => ({
      ...r,
      spent: roundMoney(r.spent),
      received: roundMoney(r.received),
      net: roundMoney(r.spent - r.received),
    }))
    .sort((a, b) => b.net - a.net || a.tag.localeCompare(b.tag))
}

/** Every row with the tag, as spending (a plan is one row), newest first. */
export function rowsWith(transactions: Transaction[], tag: string): Transaction[] {
  return spendingRows(transactions)
    .filter(t => t.tags?.includes(tag) && canTag(t))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
}

/** Where a trip is against today: before it, during it, after it, or with no dates to say. */
export function tripPhase(trip: TripRow | null | undefined, today: string): 'ahead' | 'on' | 'over' | 'open' {
  if (!trip?.start || !trip.end) return 'open'
  return today < trip.start ? 'ahead' : today > trip.end ? 'over' : 'on'
}

/** Whole days from one 'YYYY-MM-DD' to another, counting both ends. */
export function daysCounted(from: string, to: string) {
  const at = (d: string) => new Date(`${d}T12:00:00`).getTime()
  return Math.round((at(to) - at(from)) / 86_400_000) + 1
}

export interface TripMoney {
  /** In the ledger's currency. */
  budget: number
  /** Budget less what it has cost; below zero once it is past it. */
  left: number
  over: boolean
  /** 0 to 100, for a meter. */
  pct: number
  /** What is left over the days still to go, today included. Null unless it is on and something is left. */
  perDay: number | null
}

/**
 * A trip's budget against what it has cost.
 *
 * @param budget  in the ledger's currency
 */
export function tripMoney(trip: TripRow, budget: number, net: number, today: string): TripMoney | null {
  if (!(budget > 0)) return null
  const left = roundMoney(budget - net)
  const phase = tripPhase(trip, today)
  const days =
    phase === 'on' ? daysCounted(today, trip.end!) : phase === 'ahead' ? daysCounted(trip.start!, trip.end!) : 0
  return {
    budget,
    left,
    over: left < 0,
    pct: Math.min(100, Math.max(0, (net / budget) * 100)),
    perDay: days > 0 && left > 0 ? left / days : null,
  }
}

/**
 * Entries that look like they belong to a trip and do not carry its tag: made
 * on one of its days, by hand. A bill that fell due while you were away is not
 * the trip's, so what Recurring posted is left out, and so is anything already
 * tagged for something else.
 */
export function missedBy(transactions: Transaction[], trip: TripRow): Transaction[] {
  if (!trip.start || !trip.end) return []
  return spendingRows(transactions)
    .filter(
      t =>
        isSpend(t) &&
        t.amount > 0 &&
        !t.tags?.length &&
        t.recurringId == null &&
        !t.recurringSyncId &&
        !t.financeCharge &&
        isOn(trip, isoToDateInput(t.date)),
    )
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
}

/** A trip's budget in the ledger's currency, whatever that was when it was set. 0 for none. */
export function tripBudget(trip: TripRow | null | undefined): number {
  const set = Number(trip?.budget) || 0
  if (!(set > 0)) return 0
  const base = getBaseCurrency()
  // With no rate to hand its face value stands, as an entry's does (fxContext.ts txBase).
  return roundMoney(convert(set, trip?.currency ?? base, base, getFxContext().rates) ?? set)
}

/** What each category took of these rows, dearest first. Money in is not spending, and is left out. */
export function spendByCategory(rows: Transaction[]): Array<{ category: string; spent: number; count: number }> {
  const by = new Map<string, { category: string; spent: number; count: number }>()
  for (const t of rows) {
    if (!isSpend(t)) continue
    const category = t.category || 'Uncategorized'
    const row = by.get(category) ?? { category, spent: 0, count: 0 }
    row.spent += txBase(t)
    // A refund takes from the figure and is not another purchase.
    if (t.amount > 0) row.count++
    by.set(category, row)
  }
  return [...by.values()].map(r => ({ ...r, spent: roundMoney(r.spent) })).sort((a, b) => b.spent - a.spent)
}

/** A tag's figure in words, for the head of its page and its row on Budget. */
export function tagHeadline(net: number, money: TripMoney | null): string {
  if (!money) return net < 0 ? `${fmt(-net)} came back` : `${fmt(net)} spent`
  return money.over ? `${fmt(-money.left)} over` : `${fmt(money.left)} left`
}

/** The line under it: out of what, and when. */
export function tagSubline(net: number, money: TripMoney | null, trip: TripRow | null, today: string): string {
  const days = trip ? rangeWords({ from: trip.start ?? '', to: trip.end ?? '' }, today) : null
  return [money ? `${fmt(net)} of ${fmt(money.budget)}` : null, days].filter(Boolean).join(' · ')
}

/** What is left over the days to go: "₱1,510 a day for 2 more days". Null when there is no such thing to say. */
export function perDayWords(money: TripMoney | null, trip: TripRow | null, today: string): string | null {
  if (!money?.perDay || !trip?.end || !trip.start) return null
  const ahead = tripPhase(trip, today) === 'ahead'
  const days = daysCounted(ahead ? trip.start : today, trip.end)
  if (days === 1) return ahead ? null : 'Its last day'
  return `${formatWhole(Math.floor(money.perDay), getBaseCurrency())} a day for ${days} ${ahead ? 'days' : 'more days'}`
}
