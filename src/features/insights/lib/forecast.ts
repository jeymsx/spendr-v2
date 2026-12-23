/**
 * What happens to your money from here - the forecast, day by day.
 *
 * ── Where it comes from ──
 *
 * Latr (the sibling planner) answers this with one function, buildProjection:
 * expand everything planned into dated events, walk a balance forward one day
 * at a time, and read everything - the chart, the tightest day, safe to spend
 * - off that one walk so no two figures can disagree. This is that idea,
 * trimmed to what Spendr already knows, with no second copy of anything:
 *
 *   recurring bills and income   Spendr's own Recurring list
 *   loan payments                each loan's monthly payment, until it ends
 *   debts you owe                the ones with a due date
 *   everyday spending            what a typical week of yours costs
 *
 * ── It starts from net liquid ──
 *
 * Cash, wallets and banks, LESS what the cards owe today - Latr's rule, and
 * the one that fits how cards are recorded here: a charge is spending when
 * you make it, so the card's debt is already out of the money you have. Card
 * payments are therefore never projected (that would take the same money out
 * twice); their due dates are listed as reminders, marked as already counted.
 * Investments are left out entirely: they are yours, but not spendable.
 *
 * ── Three rules worth stating ──
 *
 *   - The tightest day is found by DAY, not by month end. Rent on the 1st and
 *     pay on the 15th can close a month healthy with the middle of it below
 *     zero, and that middle is what a forecast is for.
 *   - A bill whose date has passed without being posted still has to be paid,
 *     so it lands today, flagged. Income whose date has passed is NOT counted
 *     until you mark it received - counting pay you have not logged would make
 *     the forecast rosier than your ledger.
 *   - Everyday spending is the median week of the last twelve, not the
 *     average: one laptop in August should not make every day ahead look
 *     expensive. Bills, installments, loan interest and debt settlements are
 *     left out of it, because they are already events of their own.
 *
 * ── Pay it can find by itself ──
 *
 * Pay used to come from Recurring alone, so a salary logged as it arrived and
 * never set up there did not exist to the forecast. It can now read pay off
 * the ledger too (features/insights/lib/incomeStreams.ts): a salary that keeps landing on the
 * 15th and the 30th is expected on the next 15th. Which of the two it uses is
 * a setting - Recurring, history, or both, where both leaves out any found
 * pay that a Recurring item already covers, so nothing is counted twice.
 * Found pay that is late is treated like unmarked Recurring pay: listed, not
 * counted, until it arrives.
 *
 * The defaults here are the forecast as it always was; the app's own
 * defaults live with its settings (features/insights/hooks/useForecast.ts).
 */

import { bucketOf, isLoan } from '@/features/accounts/lib/accountMeta'
import { creditCardBills } from '@/features/accounts/lib/creditBills'
import { LOAN_INTEREST, upcomingLoanPayments } from '@/features/accounts/lib/loans'
import {
  advanceNextDate,
  isBillRecurring,
  isTransferRecurring,
  parseDateLocal,
} from '@/features/recurring/lib/recurring'
import { isIncome, isSpend } from '@/features/transactions/lib/flows'
import { isInstallmentRow } from '@/features/transactions/lib/installments'
import { convert } from '@/shared/lib/money/fx'
import { txBase } from '@/shared/lib/money/fxContext'

import { STREAM_CYCLE_DAYS, findIncomeStreams, payName, streamDates } from './incomeStreams'
import { netWorthBreakdown } from './netWorth'

import type { IncomeStream } from './incomeStreams'
import type { RateTable } from '@/shared/lib/money/fx'
import type { Account, Debt, Recurring, Transaction } from '@/types'

/** Prices a row in the ledger's currency. */
type PriceOf = (tx: Transaction) => number
/** Rows to leave out of a reading. */
type Skip = (tx: Transaction) => boolean

const DAY_MS = 864e5
const LOOKBACK_WEEKS = 12
/** Weeks of history needed before everyday spending is estimated at all. */
const MIN_WEEKS = 3
/** How far "safe to spend" looks when there is no payday to look to. */
export const SAFE_WINDOW_DAYS = 14
/** Where found pay leads when tapped: the settings page that lists it. */
export const FORECAST_SETTINGS_PATH = '/insights/forecast/settings'

/**
 * How far ahead "safe to spend" looks for the next payday - fixed, whatever
 * range the chart shows. Found in review: it looked as far as the chart did,
 * so a payday 40 days out made Home (30 days) and the Forecast page on 3M
 * give two different figures for the same today. 45 covers a monthly pay
 * that lands a day after a 31-day month, with room to spare.
 */
export const PAYDAY_LOOKAHEAD_DAYS = 45

const round2 = (n: number): number => Math.round(n * 100) / 100
const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const isoDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export interface ForecastEvent {
  key: string
  date: Date
  name: string
  /** Always positive. */
  amount: number
  /** +1 comes in, -1 goes out. */
  sign: 1 | -1
  kind: 'bill' | 'income' | 'loan' | 'debt' | 'card'
  /** False for a card due date: already in the start. */
  counted: boolean
  overdue: boolean
  category: string | null
  account: string | null
  /** Where tapping it goes. */
  to: string | null
  repeats?: boolean
  /** Pay found in the ledger's history, not on Recurring. */
  learned?: boolean
}

/** Safe to spend as a sum, from today to the lowest day before payday. */
export interface SafeSum {
  /** Days of everyday spending in it. */
  days: number
  /** Bills, loan payments and debts landing by then. */
  due: number
  dueCount: number
  comingIn: number
  everyday: number
  /** What is left over the floor: below zero when it dips under. */
  left: number
  /** Whether more of the money sits in savings than in what you spend from. */
  mostlySavings: boolean
}

/** One day of the walk, with its likely range. */
export interface ForecastDay {
  date: Date
  iso: string
  balance: number
  low: number
  high: number
}

export interface ForecastInput {
  accounts: Account[] | undefined
  transactions: Transaction[] | undefined
  recurring?: Recurring[] | null
  debts?: Debt[] | null
  /** The ledger's currency. */
  base: string
  rates?: RateTable | null
  horizonDays?: number
  /** The balance you do not want to go below. */
  floor?: number
  now?: Date
  priceOf?: PriceOf
  /** Days of what actually happened to put before today, for the chart
   *  (liquidHistory); none unless asked for. */
  historyDays?: number
  /** Where pay comes from. */
  income?: 'recurring' | 'history' | 'both'
  /** How far back pay is looked for. */
  incomeLookbackDays?: number
  /** Count income that keeps no rhythm, as a daily average. */
  occasional?: boolean
  /** How everyday spending is estimated. */
  spend?: 'typical' | 'cautious' | 'custom'
  /** Everyday spending per day, for 'custom'. */
  customDaily?: number
  /** Start from savings accounts too, or spending ones only. */
  countSavings?: boolean
  /** Found pay you said is not pay, by stream key. */
  ignoredStreams?: string[]
}

export function buildForecast({
  accounts,
  transactions,
  recurring = [],
  debts = [],
  base,
  rates = null,
  horizonDays = 30,
  floor = 0,
  now = new Date(),
  priceOf = txBase,
  historyDays = 0,
  income = 'recurring',
  incomeLookbackDays = 183,
  occasional = false,
  spend = 'typical',
  customDaily = 0,
  countSavings = true,
  ignoredStreams = [],
}: ForecastInput) {
  const today = startOfDay(now)
  /* The walk runs at least as far as the payday lookahead, so safe to spend
     is worked out over the same days whatever the chart shows; what is
     returned is trimmed to the chart's horizon. */
  const walkDays = Math.max(horizonDays, PAYDAY_LOOKAHEAD_DAYS)
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + walkDays)
  const shownEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate() + horizonDays)
  const toBase = (v: number, cur: string | undefined | null): number => convert(v, cur || base, base, rates) ?? v
  const curOf = (name: string | null | undefined): string =>
    (accounts ?? []).find(a => a.name === name)?.currency || base

  const worth = netWorthBreakdown({ accounts, transactions, view: base, rates })
  /* Net liquid, or - with savings left out - only the money you spend from,
     less the cards. The line walked back (liquidHistory) makes the same cut,
     so the past and the projection meet at today. */
  const start = round2(countSavings ? worth.liquid : worth.spending - worth.credit)
  const payFromRecurring = income !== 'history'
  const payFromHistory = income !== 'recurring'

  const events: ForecastEvent[] = []
  /** Every payday Recurring pay is expected on, late ones on their own date:
   *  what found pay is checked against, so the same money is not counted twice. */
  const recPay: Array<{ date: Date; amount: number; name: string; account: string | null; category: string | null }> =
    []

  // ── Recurring bills and income ──
  for (const r of recurring ?? []) {
    if (!r || r.active === false || !r.nextDate || !(r.amount > 0)) continue
    /* A transfer moves money between two of your own accounts, so the money
       you have is the same after it. Left out, like a card payment. */
    if (isTransferRecurring(r)) continue
    const income = r.type === 'inflow'
    // Pay from history only: Recurring still supplies the bills, not the pay.
    if (income && !payFromRecurring) continue
    const amount = round2(toBase(r.amount, curOf(r.account)))
    let date = String(r.nextDate).slice(0, 10)
    let d = parseDateLocal(date)
    if (!d) continue
    const base_: Pick<ForecastEvent, 'name' | 'amount' | 'sign' | 'kind' | 'category' | 'account' | 'to' | 'repeats'> =
      {
        name: r.name || r.category || (income ? 'Income' : 'Bill'),
        amount,
        sign: income ? 1 : -1,
        kind: income ? 'income' : 'bill',
        category: r.category ?? null,
        account: r.account ?? null,
        to: r.id != null ? `/recurring/${r.id}` : '/recurring',
        repeats: true,
      }
    const pay = (on: Date): void => {
      if (income) recPay.push({ date: on, amount, name: base_.name, account: base_.account, category: base_.category })
    }
    if (d < today) {
      pay(d)
      events.push({
        ...base_,
        key: `rec:${r.id}:${date}:late`,
        date: today,
        counted: !income,
        overdue: true,
      })
      // Walk past the missed dates to the first one ahead, without counting them.
      // Stepping from the bill's own due day, so a 31st does not slip to the 28th.
      for (let i = 0; i < 400 && d && d < today; i++) {
        const next = advanceNextDate(date, r.frequency, r.dueDay, r.semiDays)
        if (!next || next <= date) {
          d = null
          break
        }
        date = next
        d = parseDateLocal(date)
      }
    }
    for (let i = 0; i < 400 && d && d <= end; i++) {
      pay(d)
      events.push({ ...base_, key: `rec:${r.id}:${date}`, date: d, counted: true, overdue: false })
      const next = advanceNextDate(date, r.frequency, r.dueDay, r.semiDays)
      if (!next || next <= date) break
      date = next
      d = parseDateLocal(date)
    }
  }

  // ── Pay found in the ledger's history ──
  let streams: IncomeStream[] = []
  let hiddenStreams: IncomeStream[] = []
  /** Found pay that Recurring stands for on every payday, so counted from there. */
  const coveredStreams: IncomeStream[] = []
  let occasionalPerDay = 0
  if (payFromHistory) {
    const found = findIncomeStreams({
      transactions: transactions ?? [],
      now,
      lookbackDays: incomeLookbackDays,
      priceOf,
      /* Pay a Recurring item posted belongs to that item, which is projected
         already - with both on, reading it here too would count it twice. */
      skip: payFromRecurring ? t => t.recurringId != null || !!t.recurringSyncId : undefined,
    })
    /* And pay logged by hand whose Recurring item exists anyway: the item
       wins, as the one you told the app about. Payday by payday, not stream
       by stream - a Recurring "Salary" on the 30th stands for that payday
       and not the 15th - and only on something that says it is the same
       money: the same name, or about the same amount into the same account
       or under the same category. A category alone took "Allowance,
       ₱5,000, Income" for the ₱21,000 salary, and the salary vanished. */
    const onRecurring = (st: IncomeStream, x: { date: Date; amount: number }): boolean =>
      recPay.some(r => {
        if (Math.abs(r.date.getTime() - x.date.getTime()) > 4 * DAY_MS) return false
        const n = payName(r.name)
        if (n && n === payName(st.name)) return true
        if (Math.abs(r.amount - x.amount) > Math.max(r.amount, x.amount) * 0.25) return false
        return (
          (!!r.account && r.account === st.account) ||
          (!!r.category && !!st.category && r.category.toLowerCase() === st.category.toLowerCase())
        )
      })
    /* And a payday whose pay is in already, filed somewhere else - the
       salary logged under Others is still the salary, and counting its
       payday as well took it twice. About the same amount, around the day,
       into the same account or under the same name. */
    const inflows = (transactions ?? []).filter(t => isIncome(t) && !Array.isArray(t.settles) && !!t.date)
    const inAlready = (st: IncomeStream, x: { date: Date; amount: number }): boolean =>
      x.date.getTime() <= today.getTime() + 3 * DAY_MS &&
      inflows.some(t => {
        const at = Date.parse(t.date)
        if (!(at <= now.getTime()) || Math.abs(startOfDay(new Date(at)).getTime() - x.date.getTime()) > 3 * DAY_MS)
          return false
        if (Math.abs(priceOf(t) - x.amount) > x.amount * 0.25) return false
        return (
          (!!st.account && t.account === st.account) ||
          (!!payName(t.description) && payName(t.description) === payName(st.name))
        )
      })
    const datesOf = new Map<string, Array<{ date: Date; amount: number }>>()
    for (const st of found.streams) {
      datesOf.set(
        st.key,
        streamDates(st, end).filter(x => !onRecurring(st, x) && !inAlready(st, x)),
      )
    }
    // A stream Recurring stands for on every payday is Recurring's.
    for (const st of found.streams) {
      const all = streamDates(st, end)
      if (all.length && all.every(x => onRecurring(st, x))) coveredStreams.push(st)
      else streams.push(st)
    }
    occasionalPerDay = found.occasionalPerDay
    /* And any you said is not pay - an allowance that keeps a rhythm but is
       not yours to count on. Kept aside, so the settings can offer it back. */
    const notPay = new Set(ignoredStreams)
    hiddenStreams = streams.filter(s => notPay.has(s.key))
    streams = streams.filter(s => !notPay.has(s.key))

    for (const s of streams) {
      const common: Pick<
        ForecastEvent,
        'name' | 'sign' | 'kind' | 'category' | 'account' | 'to' | 'repeats' | 'learned'
      > = {
        name: s.name,
        sign: 1,
        kind: 'income',
        category: s.category,
        account: s.account,
        to: FORECAST_SETTINGS_PATH,
        repeats: true,
        learned: true,
      }
      const dates = datesOf.get(s.key) ?? []
      /* A payday that has passed without the pay showing up: listed today as
         not in yet, and not counted - the same rule as Recurring pay that is
         not marked received. Only the latest one, and only within a cycle;
         older misses are simply gone. */
      const missed = dates.filter(x => x.date < today).at(-1)
      if (missed && (today.getTime() - missed.date.getTime()) / DAY_MS <= STREAM_CYCLE_DAYS[s.frequency]) {
        events.push({
          ...common,
          key: `${s.key}:${isoDay(missed.date)}:late`,
          date: today,
          amount: round2(missed.amount),
          counted: false,
          overdue: true,
        })
      }
      for (const x of dates) {
        if (x.date < today) continue
        events.push({
          ...common,
          key: `${s.key}:${isoDay(x.date)}`,
          date: x.date,
          amount: round2(x.amount),
          counted: true,
          overdue: false,
        })
      }
    }
  }

  // ── Loans: the monthly payment, until it is paid off ──
  for (const a of (accounts ?? []).filter(isLoan)) {
    for (const p of upcomingLoanPayments(a, transactions ?? [], now, end)) {
      events.push({
        key: `loan:${a.id ?? a.name}:${isoDay(p.date)}`,
        date: p.date < today ? today : p.date,
        name: a.name,
        amount: round2(toBase(p.amount, a.currency)),
        sign: -1,
        kind: 'loan',
        counted: true,
        overdue: p.overdue,
        category: null,
        account: a.name,
        to: a.id != null ? `/accounts/${a.id}` : null,
      })
    }
  }

  // ── Debts you owe, with a date ──
  for (const dbt of debts ?? []) {
    const left = Math.max(0, (dbt?.amount ?? 0) - (dbt?.amountPaid ?? 0))
    if (dbt?.type !== 'i_owe' || left <= 0.005 || !dbt.dueDate) continue
    const d = parseDateLocal(String(dbt.dueDate).slice(0, 10))
    if (!d || d > end) continue
    events.push({
      key: `debt:${dbt.syncId ?? dbt.id}`,
      date: d < today ? today : d,
      name: dbt.name || dbt.contact || 'Debt',
      amount: round2(left),
      sign: -1,
      kind: 'debt',
      counted: true,
      overdue: d < today,
      category: null,
      account: null,
      to: '/debts?tab=i_owe',
    })
  }

  // ── Card due dates: listed, already counted ──
  for (const b of creditCardBills({ accounts, transactions, today: now })) {
    if (!b.dueDate) continue
    const d = startOfDay(new Date(b.dueDate))
    if (d > end) continue
    events.push({
      key: `card:${b.account.id ?? b.name}`,
      date: d < today ? today : d,
      name: b.name,
      amount: round2(toBase(b.amount, b.account.currency)),
      sign: -1,
      kind: 'card',
      counted: false,
      overdue: !!b.overdue,
      category: null,
      account: b.name,
      to: b.account.id != null ? `/accounts/${b.account.id}` : null,
    })
  }

  events.sort(
    (x, y) =>
      x.date.getTime() - y.date.getTime() || (y.counted ? 1 : 0) - (x.counted ? 1 : 0) || x.name.localeCompare(y.name),
  )

  /* Everyday spending: your usual week (the median), a busier one (the
     75th percentile, for a forecast that would rather be pessimistic), or
     a figure you set yourself. A set figure has no likely range: it is what
     you said, not something read off weeks that vary. */
  /* A bill logged by hand rather than posted from Recurring is still that
     bill, and the walk takes it on its date already: counted in the usual
     week as well, rent paid on the 5th was taken twice, and its one big
     week a month stretched the likely range to ₱1,500 a day. The same name
     at about the price, or the same category at the price. */
  const bills = (recurring ?? [])
    .filter(r => r && r.active !== false && isBillRecurring(r) && r.amount > 0)
    .map(r => ({
      name: payName(r.name),
      category: String(r.category ?? '').toLowerCase(),
      amount: toBase(r.amount, curOf(r.account)),
    }))
  const billByHand = bills.length
    ? (t: Transaction): boolean => {
        const n = payName(t.description)
        const cat = String(t.category ?? '').toLowerCase()
        const price = priceOf(t)
        return bills.some(
          b =>
            (!!n && n === b.name && Math.abs(price - b.amount) <= b.amount * 0.35) ||
            (!!b.category && cat === b.category && Math.abs(price - b.amount) <= b.amount * 0.1),
        )
      }
    : undefined
  const typicalSpend = everydaySpend(transactions ?? [], now, priceOf, billByHand)
  const cautiousDaily = cautiousSpend(transactions ?? [], now, priceOf, billByHand)
  const dailySpend =
    spend === 'custom'
      ? customDaily > 0
        ? round2(customDaily)
        : null
      : spend === 'cautious'
        ? (cautiousDaily ?? typicalSpend)
        : typicalSpend
  const range = spend === 'custom' ? null : spendRange(transactions ?? [], now, priceOf, billByHand)
  // Income that keeps no rhythm, spread over the days - only when asked for.
  const dailyIncome = payFromHistory && occasional ? occasionalPerDay : 0

  // ── The walk ──
  const byDay = new Map<string, number>()
  for (const e of events) {
    if (!e.counted) continue
    const k = isoDay(e.date)
    byDay.set(k, (byDay.get(k) ?? 0) + e.sign * e.amount)
  }
  /* Each day also carries a likely range - what the same walk gives with a
     quieter week's spending and with a busier one (spendRange). The bills,
     pay and payments are the same in all three; only the everyday spending
     is uncertain, so the range starts at nothing today and widens by the
     difference every day after. */
  const days: ForecastDay[] = []
  let running = start
  for (let i = 0; i <= walkDays; i++) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)
    const iso = isoDay(date)
    running += byDay.get(iso) ?? 0
    // Today's spending so far is already in the balance; the burn starts tomorrow.
    if (i > 0 && dailySpend) running -= dailySpend
    if (i > 0 && dailyIncome) running += dailyIncome
    const busier = range && dailySpend ? (range.high - dailySpend) * i : 0
    const quieter = range && dailySpend ? (dailySpend - range.low) * i : 0
    days.push({ date, iso, balance: round2(running), low: round2(running - busier), high: round2(running + quieter) })
  }

  const shown = days.slice(0, horizonDays + 1)
  const lowest = shown.reduce((lo, d) => (d.balance < lo.balance ? d : lo), shown[0])
  const firstNegative = shown.find(d => d.balance < 0) ?? null
  const firstBelowFloor = floor > 0 ? (shown.find(d => d.balance < floor) ?? null) : null

  /* Safe to spend: the most you could spend today and still not dip below
     your floor before the next pay arrives - so the lowest point BEFORE
     payday, less the floor. Without a payday, the next two weeks. */
  const payLimit = new Date(today.getFullYear(), today.getMonth(), today.getDate() + PAYDAY_LOOKAHEAD_DAYS)
  const nextPay = events.find(e => e.kind === 'income' && e.counted && e.date > today && e.date <= payLimit) ?? null
  const windowEnd = nextPay
    ? Math.round((startOfDay(nextPay.date).getTime() - today.getTime()) / DAY_MS) - 1
    : SAFE_WINDOW_DAYS
  const windowDays = days.slice(0, Math.max(1, Math.min(days.length, windowEnd + 1)))
  const windowLow = windowDays.reduce((lo, d) => Math.min(lo, d.balance), Infinity)
  const safeToSpend = round2(Math.max(0, windowLow - floor))

  /* The same money as a daily pace, which is what the screens lead with. The
     whole of it reads as an amount to go and spend, and with savings counted
     it can be many times what is in your wallet. So: your usual day,
     or less when keeping to it would take you under the floor before then -
     the most each day could cost with every day of the window still above it. */
  let safePerDay: number | null = null
  if (dailySpend) {
    safePerDay = windowDays[0].balance < floor ? 0 : dailySpend
    windowDays.forEach((d, i) => {
      if (i > 0 && d.balance < floor) safePerDay = Math.min(safePerDay ?? 0, dailySpend + (d.balance - floor) / i)
    })
    // Rounded down when it is less than usual, and left exactly alone when it is the usual.
    if (safePerDay < dailySpend) safePerDay = Math.floor(Math.max(0, safePerDay) * 100 + 1e-6) / 100
  }

  /* How that figure is reached, line by line, up to the window's lowest day:
     what the Forecast page adds up, so its card ends on the same number. */
  const lowIndex = windowDays.findIndex(d => d.balance === windowLow)
  const untilLow = events.filter(
    e => e.counted && isoDay(e.date) >= windowDays[0].iso && isoDay(e.date) <= windowDays[lowIndex].iso,
  )
  const sumOf = (list: ForecastEvent[]) => round2(list.reduce((s, e) => s + e.amount, 0))
  const due = untilLow.filter(e => e.sign < 0)
  const safeSum: SafeSum = {
    days: lowIndex,
    due: sumOf(due),
    dueCount: due.length,
    comingIn: round2(sumOf(untilLow.filter(e => e.sign > 0)) + (dailyIncome || 0) * lowIndex),
    everyday: round2((dailySpend ?? 0) * lowIndex),
    left: round2(windowLow - floor),
    mostlySavings: countSavings && worth.savings > Math.max(0, worth.spending),
  }

  return {
    start,
    days: shown,
    /** What actually happened, before today, oldest first - empty unless asked for. */
    past:
      historyDays > 0
        ? liquidHistory({
            accounts,
            transactions,
            current: start,
            days: historyDays,
            now,
            priceOf,
            includeSavings: countSavings,
          })
        : [],
    events: events.filter(e => e.date <= shownEnd),
    lowest,
    firstNegative,
    firstBelowFloor,
    safeToSpend,
    /** The same, as the most a day could cost: your usual day, or less. Null with no usual day to go by. */
    safePerDay,
    safeSum,
    /** The payday "safe to spend" runs up to, or null for the two-week window. */
    safeUntil: nextPay?.date ?? null,
    dailySpend,
    /** Your usual day and a busier one, whatever the estimate in use - for the settings page. */
    typicalSpend,
    cautiousDaily,
    dailyIncome,
    /** Pay found in the history and used - less any a Recurring item covers. */
    streams,
    /** Found pay you said is not pay, left out of everything. */
    hiddenStreams,
    /** Found pay Recurring already has, counted from Recurring. */
    coveredStreams,
    occasionalPerDay,
    hasIncome:
      (payFromRecurring && (recurring ?? []).some(r => r?.active !== false && r?.type === 'inflow')) ||
      streams.length > 0,
    income,
    spend,
    countSavings,
    floor,
    horizonDays,
  }
}

/**
 * What a typical day costs, from the median of the last twelve weeks - or
 * null when there is not enough history to say.
 *
 * Only weeks since you started keeping the ledger count: a brand-new user's
 * first week is not a median of eleven empty ones and one real one.
 *
 * @param skip  rows that are something else - a bill paid by hand
 */
export function everydaySpend(
  transactions: Transaction[],
  now: Date,
  priceOf: PriceOf = txBase,
  skip?: Skip,
): number | null {
  const sorted = weeklySpend(transactions, now, priceOf, skip)
  if (!sorted) return null
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  return median > 0 ? round2(median / 7) : null
}

/**
 * A busier day than usual: the 75th percentile week of the same twelve,
 * over seven. For a forecast that would rather be wrong on the safe side.
 */
export function cautiousSpend(
  transactions: Transaction[],
  now: Date,
  priceOf: PriceOf = txBase,
  skip?: Skip,
): number | null {
  const sorted = weeklySpend(transactions, now, priceOf, skip)
  if (!sorted) return null
  const at = (sorted.length - 1) * 0.75
  const i = Math.floor(at)
  const week = sorted[i] + (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * (at - i)
  return week > 0 ? round2(week / 7) : null
}

/**
 * A quieter and a busier day, from the same weeks everydaySpend reads: the
 * 10th and 90th percentile week, over seven. What the forecast's likely
 * range is drawn from - eight weeks in ten of yours cost between the two.
 * Null without enough history, or when every week cost the same.
 */
export function spendRange(
  transactions: Transaction[],
  now: Date,
  priceOf: PriceOf = txBase,
  skip?: Skip,
): { low: number; high: number } | null {
  const sorted = weeklySpend(transactions, now, priceOf, skip)
  if (!sorted) return null
  const q = (p: number): number => {
    const at = (sorted.length - 1) * p
    const i = Math.floor(at)
    return sorted[i] + (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * (at - i)
  }
  const low = q(0.1) / 7
  const high = q(0.9) / 7
  return high - low > 0.005 ? { low: round2(low), high: round2(high) } : null
}

/**
 * Net liquid money - cash and banks, less what the cards owe - at the end of
 * each of the last `days` days, and today's `current` as the last point:
 * the same figure the forecast walks forward from, walked back.
 *
 * Built backwards from today by undoing each row's effect on that figure,
 * as the net-worth line is. A row counts by what it does to money you can
 * spend: spending and income on a cash, bank or card account; a transfer
 * only when one side is one of those and the other is not - into an
 * investment or a loan is money leaving, out of one is money arriving, and
 * between two of your own spendable accounts nothing changes.
 */
export function liquidHistory({
  accounts,
  transactions,
  current,
  days,
  now = new Date(),
  priceOf = txBase,
  includeSavings = true,
}: {
  accounts: Account[] | null | undefined
  transactions: Transaction[] | null | undefined
  current: number
  days: number
  now?: Date
  priceOf?: PriceOf
  /** False when the forecast leaves savings out: money moved into savings
   *  then leaves the line, as it leaves the start. */
  includeSavings?: boolean
}): Array<{ date: Date; iso: string; balance: number }> {
  const buckets: string[] = includeSavings ? ['spending', 'savings', 'credit'] : ['spending', 'credit']
  const spendable = new Set<string | null | undefined>(
    (accounts ?? []).filter(a => buckets.includes(bucketOf(a))).map(a => a.name),
  )
  const nowMs = now.getTime()
  const moves: Array<{ t: number; delta: number }> = []
  for (const tx of transactions ?? []) {
    const t = tx?.date ? Date.parse(tx.date) : NaN
    if (!Number.isFinite(t) || t > nowMs) continue
    let delta = 0
    if (tx.type === 'expense' && spendable.has(tx.account)) delta = -priceOf(tx)
    else if (tx.type === 'inflow' && spendable.has(tx.account)) delta = priceOf(tx)
    else if (tx.type === 'transfer') {
      const out = spendable.has(tx.fromAccount),
        into = spendable.has(tx.toAccount)
      if (out && !into) delta = -priceOf(tx)
      else if (into && !out) delta = priceOf(tx)
    }
    if (Math.abs(delta) > 0.005) moves.push({ t, delta })
  }
  moves.sort((a, b) => b.t - a.t)

  const today = startOfDay(now)
  const out = [{ date: today, iso: isoDay(today), balance: round2(current) }]
  let running = current
  let m = 0
  for (let i = 1; i <= days; i++) {
    // The end of day (today - i): undo everything after it.
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i + 1).getTime()
    while (m < moves.length && moves[m].t >= endOfDay) {
      running -= moves[m].delta
      m++
    }
    out.push({ date, iso: isoDay(date), balance: round2(running) })
  }
  return out.reverse()
}

/**
 * The last twelve weeks of everyday spending, one total per week, smallest
 * first - or null when there is not enough history to read.
 *
 * @param skip  rows to leave out besides
 */
function weeklySpend(transactions: Transaction[], now: Date, priceOf: PriceOf, skip?: Skip): number[] | null {
  const today = startOfDay(now).getTime()
  let first = Infinity
  for (const t of transactions) {
    const at = t?.date ? Date.parse(t.date) : NaN
    if (Number.isFinite(at) && at < first) first = at
  }
  if (!Number.isFinite(first)) return null
  const weeksKept = Math.floor((today - first) / (7 * DAY_MS))
  const weeks = Math.min(LOOKBACK_WEEKS, weeksKept)
  if (weeks < MIN_WEEKS) return null

  const totals: number[] = new Array(weeks).fill(0)
  const from = today - weeks * 7 * DAY_MS
  for (const t of transactions) {
    if (!isEverydaySpend(t) || skip?.(t)) continue
    const at = Date.parse(t.date)
    if (!Number.isFinite(at) || at < from || at >= today) continue
    const w = Math.floor((at - from) / (7 * DAY_MS))
    if (w >= 0 && w < weeks) totals[w] += priceOf(t)
  }
  return totals.sort((a, b) => a - b)
}

/** A row that is day-to-day spending, not something the forecast lays out on its own. */
function isEverydaySpend(t: Transaction): boolean {
  if (!isSpend(t)) return false
  if (t.recurringId != null || t.recurringSyncId) return false // a bill, projected as one
  if (isInstallmentRow(t)) return false // on the card already
  if (Array.isArray(t.settles) || t.category === 'Debt Payment') return false
  if (t.category === LOAN_INTEREST) return false // part of a loan payment
  return true
}
