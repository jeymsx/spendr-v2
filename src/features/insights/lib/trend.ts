/**
 * The arithmetic behind the two trend charts.
 *
 * These were defined in features/accounts/components/Trend.tsx, beside the components that
 * draw them. They are pure - no React, no recharts, no DOM - and a second
 * chart needed them: the category page draws the same line from a different
 * number, so `buildSpendTrend` belongs beside `buildTrend` rather than in a
 * page importing one out of another page.
 *
 * STMT_TONE did NOT come along: it is a table of Tailwind classes, which is a
 * look rather than a fact, and lib/ is where the facts live.
 *
 * features/accounts/components/Trend.tsx re-exports all of it, so `from './accounts/Trend'`
 * keeps working where it already did.
 */

import { spendingRows } from '@/features/transactions/lib/installments'
import { receivedAmount } from '@/features/transactions/lib/transferLegs'
import { txBase } from '@/shared/lib/money/fxContext'

import type { Debt, SettlePart, Transaction } from '@/types'

/** One row's move in the charted figure, at the row's instant. */
export interface Move {
  t: number
  delta: number
}

/** One sample of a trend line. `usual` is the spend chart's reference line. */
export interface TrendPoint {
  t: number
  value: number
  day: string
  usual?: number
}

/** A range chip: its key and label, how long it covers (null for "all",
 *  worked out from the history) and how many samples it draws. */
export interface TrendRange {
  key: string
  label: string
  span: number | null
  points: number
}

/** The part of a range the arithmetic reads. */
export type TrendSpan = Pick<TrendRange, 'span' | 'points'>

/** Prices a row in the ledger's currency. */
type PriceOf = (tx: Transaction) => number

// ── 30-day trend ───────────────────────────────────────────────────────────────

/**
 * How one transaction moves the number this page displays.
 *
 * For a credit card the displayed number is what you OWE, so the signs invert
 * against a deposit account: a charge raises it, a payment lowers it. Getting
 * this backwards would draw a chart that trends the wrong way, which is worse
 * than no chart, so the two cases are written out rather than negated.
 */
export function forwardDelta(tx: Partial<Transaction>, name: string, isCredit: boolean): number {
  const amt = tx.amount ?? 0
  /* A transfer's destination moved by what ARRIVED, which differs from `amt`
     when the two accounts hold different currencies. */
  const got = receivedAmount(tx)
  if (isCredit) {
    if (tx.type === 'expense' && tx.account === name) return amt // charge
    if (tx.type === 'inflow' && tx.account === name) return -amt // refund
    if (tx.type === 'transfer' && tx.toAccount === name) return -got // payment
    if (tx.type === 'transfer' && tx.fromAccount === name) return amt // cash advance
    return 0
  }
  if (tx.type === 'expense' && tx.account === name) return -amt
  if (tx.type === 'inflow' && tx.account === name) return amt
  if (tx.type === 'transfer' && tx.fromAccount === name) return -amt
  if (tx.type === 'transfer' && tx.toAccount === name) return got
  return 0
}

export const DAY_MS = 864e5
export const HOUR_MS = 36e5

/**
 * The ranges the chart can show.
 *
 * `points` is the number of samples, not a bucket size, so each range gets a
 * resolution that suits its span rather than a fixed one: five-minute steps
 * across an hour, hourly across a day, daily across a month, weekly across a
 * year. A fixed daily bucket would draw 1H as a single point and 1Y as 365
 * of them.
 *
 * Be warned that 1H and 1D will usually be flat lines for a bank account -
 * most people do not transact twice in an hour. They are here because the
 * ranges are a familiar set and a missing one reads as broken, and because
 * they are genuinely useful on the day you are watching a transfer land.
 */
export const TREND_RANGES: TrendRange[] = [
  { key: '1h', label: '1H', span: HOUR_MS, points: 13 },
  { key: '1d', label: '1D', span: 24 * HOUR_MS, points: 25 },
  { key: '7d', label: '7D', span: 7 * DAY_MS, points: 29 },
  { key: '1m', label: '1M', span: 30 * DAY_MS, points: 31 },
  { key: '3m', label: '3M', span: 90 * DAY_MS, points: 46 },
  { key: '6m', label: '6M', span: 180 * DAY_MS, points: 61 },
  { key: '1y', label: '1Y', span: 365 * DAY_MS, points: 53 },
  // Span is worked out from the oldest transaction on the account.
  { key: 'all', label: 'All', span: null, points: 60 },
]

export const RANGE_TITLE: Record<string, string> = {
  '1h': 'Last hour',
  '1d': 'Last 24 hours',
  '7d': 'Last 7 days',
  '1m': 'Last 30 days',
  '3m': 'Last 3 months',
  '6m': 'Last 6 months',
  '1y': 'Last year',
  all: 'All time',
}

/**
 * A point's label, at a resolution the span justifies.
 *
 * An hour of five-minute samples all labelled "Sep 10" tells you nothing; a
 * year of weekly ones labelled "3:20 PM" tells you less.
 *
 * @param span  milliseconds the chart covers
 */
export function trendLabeller(span: number): Intl.DateTimeFormat {
  if (span <= 2 * DAY_MS) {
    return new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit' })
  }
  if (span <= 400 * DAY_MS) {
    return new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })
  }
  return new Intl.DateTimeFormat('en-PH', { month: 'short', year: 'numeric' })
}

/**
 * The balance over time, as `points` samples ending now.
 *
 * Built by walking BACKWARDS from the figure the page already shows, undoing
 * activity as it goes. Anchoring to the displayed number rather than
 * recomputing from some historic zero means the right-hand end of the line
 * always agrees with the big number above it - a chart that disagrees with the
 * balance beside it destroys trust in both.
 *
 * This used to bucket by calendar day, which capped the resolution at one
 * point per day and made 1H impossible. Now it sorts the movements once and
 * sweeps a single pointer back through them, so the sample interval is just
 * span/(points-1) and any range works the same way. A transaction's full
 * timestamp is used rather than its date, which is what makes an hourly
 * line meaningful.
 *
 * Future-dated rows are excluded, so an installment plan booked months ahead
 * does not draw a cliff at today's edge.
 *
 * @param current  the figure the page is already showing
 */
export function buildTrend(
  txs: Transaction[],
  name: string,
  isCredit: boolean,
  current: number,
  range: TrendSpan,
  now = Date.now(),
): TrendPoint[] {
  return sweepBack(
    collectMoves(txs, tx => forwardDelta(tx, name, isCredit)),
    current,
    range,
    now,
  )
}

/**
 * Every transaction as a timed movement, newest first, dropping the ones that
 * move nothing.
 */
function collectMoves(txs: Transaction[], deltaOf: (tx: Transaction) => number): { moves: Move[]; oldest: number } {
  const moves: Move[] = []
  let oldest = Infinity
  for (const tx of txs) {
    const t = new Date(tx.date ?? 0).getTime()
    if (Number.isNaN(t)) continue
    const delta = deltaOf(tx)
    if (!delta) continue
    moves.push({ t, delta })
    if (t < oldest) oldest = t
  }
  moves.sort((a, b) => b.t - a.t) // newest first
  return { moves, oldest }
}

/**
 * What a transaction does to NET WORTH, in the ledger's currency.
 *
 * Simpler than a balance, and that is the useful fact: across every account
 * you hold, an expense lowers net worth and an inflow raises it, whether it
 * landed on a card or in a wallet - a card charge is money owed, which is net
 * worth down by exactly the charge. A transfer between two of your own
 * accounts changes nothing at all, card payments included: one account goes
 * down and another goes up (or a debt goes down) by the same amount.
 *
 * So there is no need to reconstruct eleven account histories and add them
 * up. One sweep over the ledger does it.
 *
 * `valueOf` prices the row in the ledger's currency - txBase, which uses the
 * figure stored on the day where there is one, so a closed month does not
 * redraw itself every time the peso moves.
 */
export function netWorthDelta<T extends Pick<Transaction, 'type'>>(tx: T, valueOf: (tx: T) => number): number {
  if (tx.type === 'expense') return -valueOf(tx)
  if (tx.type === 'inflow') return valueOf(tx)
  return 0
}

/**
 * Every movement in net worth, oldest-agnostic, as `{t, delta}`.
 *
 * An installment plan is one movement of its whole price on the day it was
 * bought (installments.ts spendingRows), because that is how today's figure
 * has it: the card owes every month of it from the start. Taken a month at a
 * time, each month ahead was undone from the past as if it were not owed
 * yet, and the list of months never met the figure above it.
 *
 * With debts left out this is netWorthDelta over those rows and nothing more.
 * With "Count debts" on, two things change, and both are needed so that the
 * line does not simply shift by whatever is owed today:
 *
 *   - A debt opening is a movement on the day it was opened: someone owing
 *     you 1,000 is 1,000 more; you owing them is 1,000 less.
 *   - A settlement is NOT a movement for the part it settles. Paying back 400
 *     of what you owe lowers your wallet by 400 and your debt by 400, so net
 *     worth holds still - the drop happened when you borrowed. Only what goes
 *     beyond the debt moves it, and that excess opens a new row in the other
 *     direction on its own (see settleWithPerson), which is the movement that
 *     cancels it.
 *
 * What counts as a settlement, and what a debt opens at, is debtBook's job.
 */
export function netWorthMoves({
  txs = [],
  debts = [],
  includeDebts = false,
  priceOf = txBase,
}: {
  txs?: Transaction[]
  debts?: Debt[]
  includeDebts?: boolean
  priceOf?: PriceOf
}): Move[] {
  const moves: Move[] = []
  const book = includeDebts ? debtBook(debts, txs, priceOf) : null

  for (const tx of spendingRows(txs ?? [])) {
    const t = tx.date ? new Date(tx.date).getTime() : NaN
    if (Number.isNaN(t)) continue
    let delta = netWorthDelta(tx, priceOf)
    if (book) delta += book.offsetOf(tx)
    if (Math.abs(delta) < 0.005) continue
    moves.push({ t, delta })
  }

  if (book) {
    for (const { t, delta } of book.openings) moves.push({ t, delta })
  }
  return moves
}

/**
 * What people owed you, less what you owed them, at one instant - the debts
 * half of netWorthMoves, summed up to `at`. For a snapshot of a past moment
 * (the monthly PDF), where today's outstanding figures would be wrong.
 */
export function debtsNetAt({
  debts = [],
  txs = [],
  at,
  priceOf = txBase,
}: {
  debts?: Debt[]
  txs?: Transaction[]
  /** Epoch ms. */
  at: number
  priceOf?: PriceOf
}): number {
  const book = debtBook(debts, txs, priceOf)
  let net = 0
  for (const o of book.openings) if (o.t <= at) net += o.delta
  for (const tx of txs ?? []) {
    const t = tx.date ? new Date(tx.date).getTime() : NaN
    if (Number.isNaN(t) || t > at) continue
    net += book.offsetOf(tx)
  }
  return Math.round(net * 100) / 100
}

/**
 * The debts, read against the ledger: when each one opens and at how much,
 * and which rows only moved money against one.
 *
 * ── The rule the history has to keep ──
 *
 * The line is built backwards from today's figure, so every peso a debt has
 * had paid off must be accounted for exactly once - either by a settlement
 * row that is neutral (the payment and the debt cancel), or by the debt
 * opening lower. Counted twice, or not at all, and every point before the
 * debt existed is out by that much: found in review, a debt of 5,000 with
 * 2,000 typed in as already paid read -2,000 for all of history before it.
 *
 * So, per debt, the paid part the ledger can SEE:
 *
 *   - `settles` on a row names the debt and how much (mobile's settlements);
 *   - a refund of the purchase a shared bill came from (the per-debt sheet's
 *     "they paid me back" path on desktop and older builds) settles up to
 *     what is still unexplained on that receivable;
 *   - Debt Payment / Debt Collection rows (the per-debt sheet) name no debt,
 *     so they are counted against their side as a whole.
 *
 * What is left - paid, but by no row the ledger has - was paid outside it,
 * typed straight into the debt, and the debt opens lower by that much.
 *
 * A receivable split off a purchase opens on the purchase's date, not the
 * moment it was saved, so a back-dated bill does not draw a dip between the
 * two.
 */
function debtBook(
  debts: Array<Debt | null | undefined> | null | undefined,
  txs: Transaction[] | null | undefined,
  priceOf: PriceOf,
): { openings: Move[]; offsetOf: (tx: Transaction) => number } {
  const bySync = new Map<string, Debt>()
  const byId = new Map<number | null | undefined, Debt>()
  const bySource = new Map<string | null | undefined, Debt>()
  const seen = new Map<Debt, number>()
  for (const d of debts ?? []) {
    if (!d) continue
    if (d.syncId) bySync.set(d.syncId, d)
    if (d.id != null) byId.set(d.id, d)
    if (d.sourceTxId && d.type !== 'i_owe') bySource.set(d.sourceTxId, d)
    seen.set(d, 0)
  }
  const find = (e: SettlePart | null | undefined): Debt | undefined =>
    (e?.syncId && bySync.get(e.syncId)) || byId.get(e?.id)

  const txDate = new Map<string, number>()
  let legacyOwe = 0
  let legacyOwed = 0
  for (const tx of txs ?? []) {
    if (tx?.txId && tx.date) txDate.set(tx.txId, new Date(tx.date).getTime())
    if (Array.isArray(tx?.settles)) {
      for (const e of tx.settles) {
        const d = find(e)
        if (d) seen.set(d, (seen.get(d) ?? 0) + (e.delta ?? 0))
      }
    } else if (tx?.category === 'Debt Payment' && tx.type === 'expense') legacyOwe += priceOf(tx)
    else if (tx?.category === 'Debt Collection' && tx.type === 'inflow') legacyOwed += priceOf(tx)
  }

  // Refunds of a shared bill's purchase, oldest first, up to what is unexplained.
  const refundOffset = new Map<Transaction, number>()
  const refunds = (txs ?? [])
    .filter(
      t =>
        t?.refundOf &&
        bySource.has(t.refundOf) &&
        t.type === 'expense' &&
        (t.amount ?? 0) < 0 &&
        !Array.isArray(t.settles),
    )
    .sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')))
  for (const tx of refunds) {
    // The filter above kept only rows whose refundOf is in bySource.
    const d = bySource.get(tx.refundOf)!
    const open = Math.max(0, (d.amountPaid ?? 0) - (seen.get(d) ?? 0))
    const take = Math.min(open, -priceOf(tx))
    if (!(take > 0.005)) continue
    seen.set(d, (seen.get(d) ?? 0) + take)
    refundOffset.set(tx, (refundOffset.get(tx) ?? 0) - take)
  }

  // Paid by no row: spread the per-debt sheet's rows over each side's gap.
  const gap = (d: Debt): number => Math.max(0, (d.amountPaid ?? 0) - (seen.get(d) ?? 0))
  let gapOwe = 0
  let gapOwed = 0
  for (const d of seen.keys()) {
    if (d.type === 'i_owe') gapOwe += gap(d)
    else gapOwed += gap(d)
  }
  const shareOwe = gapOwe > 0 ? Math.max(0, gapOwe - legacyOwe) / gapOwe : 0
  const shareOwed = gapOwed > 0 ? Math.max(0, gapOwed - legacyOwed) / gapOwed : 0

  const openings: Move[] = []
  for (const d of seen.keys()) {
    const t = (d.sourceTxId && txDate.get(d.sourceTxId)) || new Date(d.createdAt ?? '').getTime()
    const owe = d.type === 'i_owe'
    const opens = (d.amount ?? 0) - gap(d) * (owe ? shareOwe : shareOwed)
    if (Number.isNaN(t) || !(opens > 0.005)) continue
    openings.push({ t, delta: owe ? -opens : opens })
  }

  return {
    openings,
    /**
     * The part of a row that only moved money against a debt, signed so that
     * adding it to the row's own netWorthDelta cancels that part out.
     */
    offsetOf(tx: Transaction): number {
      /* An empty list is still an answer: a payment made when nothing was owed
         settled nothing, and the credit it opened is its own movement. */
      if (Array.isArray(tx.settles)) {
        let s = 0
        for (const e of tx.settles) {
          const d = find(e)
          if (!d) continue
          const delta = e.delta ?? 0
          s += d.type === 'i_owe' ? delta : -delta
        }
        return s
      }
      if (tx.category === 'Debt Payment' && tx.type === 'expense') return priceOf(tx)
      if (tx.category === 'Debt Collection' && tx.type === 'inflow') return -priceOf(tx)
      return refundOffset.get(tx) ?? 0
    },
  }
}

/**
 * Net worth over time, as `points` samples ending now.
 *
 * Anchored on `current` - the figure the dashboard's wallet shows - and built
 * backwards by undoing each transaction, exactly as buildTrend does for one
 * account. The right-hand end of the line therefore always agrees with the big
 * number on the home screen - a row dated after today is in that number, so it
 * is in the last point too.
 */
export function buildNetWorthTrend({
  txs = [],
  debts = [],
  includeDebts = false,
  current,
  range,
  priceOf = txBase,
  now = Date.now(),
}: {
  txs?: Transaction[]
  /** With includeDebts, see netWorthMoves. */
  debts?: Debt[]
  includeDebts?: boolean
  /** Today's net worth, in the ledger's currency. */
  current: number
  range: TrendSpan
  /** A row in the ledger's currency. Not called `valueOf`: destructuring that
   *  name finds Object.prototype.valueOf on every object, so a missing one
   *  would never have been noticed. */
  priceOf?: PriceOf
  now?: number
}): TrendPoint[] {
  const moves = netWorthMoves({ txs, debts, includeDebts, priceOf }).map(m => (m.t > now ? { ...m, t: now } : m))
  let oldest = Infinity
  for (const m of moves) if (m.t < oldest) oldest = m.t
  moves.sort((a, b) => b.t - a.t) // newest first
  return sweepBack({ moves, oldest }, current, range, now)
}

/**
 * Walk backwards from `current`, undoing each movement, and sample the running
 * figure. Shared by the balance and net-worth trends, which differ only in
 * what they count as a movement.
 */
function sweepBack(
  { moves, oldest }: { moves: Move[]; oldest: number },
  current: number,
  range: TrendSpan,
  now: number,
): TrendPoint[] {
  // ALL spans back to the oldest movement - plus exactly one sample step, so
  // the first point sits BEFORE that movement rather than on it.
  //
  // Without the padding, "all time" starts at the instant of the first
  // transaction, which means that transaction is already inside the first data
  // point and you never see it arrive. Measured on a real account: ALL read
  // −₱7.2K while 1Y read +₱32.8K on the same history, because 1Y's window
  // began before the ₱40,000 payroll and ALL's began at it. Both figures were
  // arithmetically right and one of them was useless - "all time" hiding the
  // largest event in the account's life.
  //
  // Padding by one step is solved rather than fudged with a 1.02 multiplier:
  // we want span = raw + span/(points-1), so span = raw·(points-1)/(points-2).
  //
  // The floor stops a day-old account rendering "all time" as a few hours.
  const rawSpan = Number.isFinite(oldest) ? now - oldest : 30 * DAY_MS
  const padded = (rawSpan * (range.points - 1)) / (range.points - 2)
  const span = range.span ?? Math.max(7 * DAY_MS, padded)
  const step = span / (range.points - 1)

  // `current` is the live figure and already includes any future-dated rows,
  // so take those back off before the sweep starts.
  let running = current
  let i = 0
  while (i < moves.length && moves[i].t > now) {
    running -= moves[i].delta
    i++
  }

  const out: Array<{ t: number; value: number }> = []
  for (let k = 0; k < range.points; k++) {
    const t = now - k * step
    // Everything more recent than this sample has to come back off.
    while (i < moves.length && moves[i].t > t) {
      running -= moves[i].delta
      i++
    }
    out.push({ t, value: running })
  }
  out.reverse()

  const label = trendLabeller(span)
  return out.map(pt => ({ ...pt, day: label.format(new Date(pt.t)) }))
}

/**
 * A category's spending over time, as `points` samples across the window.
 *
 * Cumulative FROM ZERO at the window's left edge, not a running total of all
 * time: "how much have I spent on Food in the last 30 days" is the question a
 * category page answers, and it is the one a budget is set against. So each
 * range re-answers it over its own span - 3M shows a larger figure than 1M
 * because it covers more, which is the honest reading rather than a bug.
 *
 * Built forwards, where buildTrend is built backwards, and for the same
 * reason in reverse. A balance chart has to END at the figure the page shows,
 * so it anchors on the right and undoes its way left. A spend chart has to
 * START at zero, because that is what "in this window" means, so it anchors
 * on the left and accumulates.
 *
 * Future-dated rows are excluded, the way every other spend surface excludes
 * them - an installment plan books months of charges the day you buy, and
 * counting next December's in this month's total would report money spent
 * that has not been.
 *
 * The dashed reference line comes from `usualPerDay` - spendBaseline works
 * out what that rate should be. It is stamped as `usual` on every point so
 * recharts can draw it as a second series against the same axis, and it is a
 * straight line from zero, because a constant daily rate IS a straight line
 * on a cumulative chart. That is the whole trick: your real line sitting
 * above the dashed one means you are spending faster than you usually do,
 * and the gap between them is by how much.
 */
export function buildSpendTrend({
  txs = [],
  range,
  now = Date.now(),
  usualPerDay = null,
}: {
  txs?: Transaction[]
  range: TrendSpan
  now?: number
  /** Omit for no reference line. */
  usualPerDay?: number | null
}): TrendPoint[] {
  const moves = collectSpend(txs, now)
  const span = spendSpan({ txs, range, now })
  const step = span / (range.points - 1)
  const start = now - span

  let running = 0
  let i = 0
  // Anything older than the window is not part of the window's total.
  while (i < moves.length && moves[i].t < start) i++

  const out: Array<{ t: number; value: number; usual?: number }> = []
  for (let k = 0; k < range.points; k++) {
    const t = start + k * step
    while (i < moves.length && moves[i].t <= t) {
      running += moves[i].amt
      i++
    }
    const pt =
      usualPerDay == null ? { t, value: running } : { t, value: running, usual: usualPerDay * ((t - start) / DAY_MS) }
    out.push(pt)
  }

  const label = trendLabeller(span)
  return out.map(pt => ({ ...pt, day: label.format(new Date(pt.t)) }))
}

/** The spend rows worth plotting, oldest first. */
function collectSpend(txs: Transaction[], now: number): Array<{ t: number; amt: number }> {
  const moves: Array<{ t: number; amt: number }> = []
  for (const tx of txs) {
    const t = new Date(tx.date ?? 0).getTime()
    if (Number.isNaN(t) || t > now) continue
    /* In the ledger's currency. This is a chart ACROSS accounts, unlike
       forwardDelta above, which walks one account's own balance and so stays
       in that account's own currency. */
    const amt = txBase(tx)
    if (!amt) continue
    moves.push({ t, amt })
  }
  return moves.sort((a, b) => a.t - b.t)
}

/**
 * How long a window the chart actually covers.
 *
 * A fixed range answers itself. ALL spans back to the first charge, padded by
 * one sample step for the same reason buildTrend pads: without it the first
 * point sits ON the oldest movement, so the largest thing in the history is
 * already inside the first sample and you never see it arrive.
 *
 * Its own function because the baseline needs the same number. The history a
 * reference line is built from is precisely the history OUTSIDE this window,
 * so two spans that drift apart would compare a month against a slightly
 * different month.
 */
export function spendSpan({
  txs = [],
  range,
  now = Date.now(),
}: {
  txs?: Transaction[]
  range: TrendSpan
  now?: number
}): number {
  if (range.span) return range.span
  let oldest = Infinity
  for (const tx of txs) {
    const t = new Date(tx.date ?? 0).getTime()
    if (Number.isNaN(t) || t > now) continue
    if (!(tx.amount ?? 0)) continue
    if (t < oldest) oldest = t
  }
  const rawSpan = Number.isFinite(oldest) ? now - oldest : 30 * DAY_MS
  return Math.max(7 * DAY_MS, (rawSpan * (range.points - 1)) / (range.points - 2))
}

/** A baseline needs this many days of history behind it to mean anything. */
export const BASELINE_MIN_DAYS = 14
/** ...and this many rows. Two purchases do not make a habit either. */
export const BASELINE_MIN_ROWS = 3

/**
 * What this category usually costs, as a daily rate.
 *
 * ── Measured BEFORE the window, never across it ──
 *
 * The reference exists to answer "is this window unusual", and a baseline
 * that includes the window is a baseline the window has already moved: a bad
 * month would raise its own bar and then look normal against it. So the
 * history considered is strictly everything older than the window's left
 * edge.
 *
 * Which also means ALL never gets one. When the window is your whole history
 * there is nothing left over to compare it against, and drawing no line says
 * that better than drawing the same line twice.
 *
 * ── An average, not last week ──
 *
 * "How did last week look" is the obvious reading and it is the noisier one:
 * one big grocery run in the comparison week moves the whole reference, and
 * you end up measuring against an accident. An average over all prior history
 * is what "usually" means - and it degrades into last week on its own when
 * last week is all the history there is.
 *
 * ── Null rather than a number ──
 *
 * A rate off three days and two rows is noise wearing a dashed line. A
 * reference the reader trusts and should not is worse than no reference.
 */
export function spendBaseline({
  txs = [],
  span,
  now = Date.now(),
}: {
  txs?: Transaction[]
  /** The charted window, from spendSpan. */
  span: number
  now?: number
}): { dailyRate: number; days: number; total: number } | null {
  const start = now - span
  const prior = collectSpend(txs, now).filter(m => m.t < start)
  if (prior.length < BASELINE_MIN_ROWS) return null

  // Measured from the first row, not from the beginning of time: a category
  // you started using in June should not be averaged over a January the app
  // never saw.
  const days = (start - prior[0].t) / DAY_MS
  if (days < BASELINE_MIN_DAYS) return null

  const total = prior.reduce((sum, m) => sum + m.amt, 0)
  return { dailyRate: total / days, days, total }
}

/**
 * The ranges a spend chart offers: the balance chart's, without the hour and
 * the day.
 *
 * Those two are defensible on an account - the day you are watching a
 * transfer land, an hourly line is the only one that shows it. Spending is
 * not like that. Nobody asks what they spent on groceries in the last hour,
 * and a chip that is always a flat zero teaches you to distrust the rest.
 *
 * Derived rather than retyped, so a range that gains a point here gains it
 * there too.
 */
export const SPEND_TREND_RANGES = TREND_RANGES.filter(r => r.key !== '1h' && r.key !== '1d')
