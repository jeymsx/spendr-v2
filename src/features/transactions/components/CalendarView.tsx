import { useMemo } from 'react'

import { foldLoanPayments, interestCarried, unfoldLoanPayment } from '@/features/accounts/lib/loans'
import CategoryTile from '@/features/categories/components/CategoryTile'
import { totalsOf } from '@/features/transactions/lib/dayTotals'
import { planFactor } from '@/features/transactions/lib/installments'
import { amountDisplay, TONE_CLASS } from '@/features/transactions/lib/txMoney'
import { txGlyphCat, txRowWords, planWords } from '@/features/transactions/lib/txRow'
import { fmt } from '@/shared/lib/money/money'
import { monthOf, monthWord } from '@/shared/lib/months'
import { isoToDateInput, toDateInput } from '@/shared/lib/txDate'
import Card from '@/shared/ui/Card'
import { cx } from '@/shared/ui/cx'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import MonthCalendar from '@/shared/ui/MonthCalendar'

import DayHeading from './DayHeading'

import type { LoanFolded } from '@/features/accounts/lib/loans'
import type { PlanLead } from '@/features/transactions/lib/installments'
import type { GlyphCategory } from '@/features/transactions/lib/txRow'
import type { Transaction } from '@/types'

/** A row as the list hands it over: a plan's purchase carries its plan. */
export type CalendarTx = Transaction & { plan?: PlanLead }

function fmtTime(isoStr: string | null | undefined) {
  if (!isoStr) return ''
  return new Date(isoStr).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', hour12: true })
}

/* Sign and colour come from features/transactions/lib/txMoney, which sees the row rather than just
   its type: a refund is an expense stored at a negative amount, and a table
   keyed on type alone prints the minus twice. */

// Read by the tone amountDisplay names, which it types as a plain string.
const TONE_BY_NAME: Partial<Record<string, string>> = TONE_CLASS

interface TxRowProps {
  tx: LoanFolded<CalendarTx>
  catMap: Record<string, GlyphCategory>
  onClick: (tx: CalendarTx) => void
}

function TxRow({ tx: row, catMap, onClick }: TxRowProps) {
  const tx = unfoldLoanPayment(row)
  const cat = catMap[tx.category ?? '']
  const glyph = txGlyphCat(tx, catMap)
  const words = txRowWords(tx, cat)
  const { sign, magnitude, tone, currency } = amountDisplay(tx)
  // An installment plan's purchase: its name, its term, its whole price (features/transactions/lib/installments).
  const plan = planWords(row)
  const title = plan?.title ?? words.title
  const { where } = words
  const kind = plan ? `${fmt(plan.each, currency)} × ${plan.count}` : words.kind
  const cls = TONE_BY_NAME[tone]
  return (
    <button
      onClick={() => onClick(tx)}
      className="w-full flex items-center gap-3 px-4 py-3 text-left
        active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
    >
      <CategoryTile cat={glyph} glyph={16} />
      <div className="flex-1 min-w-0">
        <p className="text-13 font-semibold text-slate-800 dark:text-slate-100 truncate leading-snug">{title}</p>
        <p className="text-11 text-slate-400 dark:text-slate-500 truncate mt-0.5">
          {/* One tone, a space either side of the dot - as Home's Recent has it. */}
          {where}
          {kind ? ` · ${kind}` : ''}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className={`text-13 font-bold tabular-nums ${cls}`}>
          {sign}
          {fmt(magnitude * planFactor(row) + interestCarried(row), currency)}
        </p>
        <p className="text-10 text-slate-400 dark:text-slate-500 mt-0.5">{fmtTime(tx.date)}</p>
      </div>
    </button>
  )
}

export interface CalendarViewProps {
  transactions: CalendarTx[]
  /** 'YYYY-MM'. */
  month: string
  onMonth: (month: string) => void
  selectedDate: string | null
  onSelectDate: (dateKey: string) => void
  catMap: Record<string, GlyphCategory>
  onTxClick: (tx: CalendarTx) => void
}

export default function CalendarView({
  transactions,
  month,
  onMonth,
  selectedDate,
  onSelectDate,
  catMap,
  onTxClick,
}: CalendarViewProps) {
  const dayMap = useMemo(() => {
    const map: Record<string, CalendarTx[]> = {}
    transactions.forEach(tx => {
      // Local, not UTC - see groupByDate in features/transactions/lib/shared.ts.
      const key = isoToDateInput(tx.date)
      if (!key) return
      if (!map[key]) map[key] = []
      map[key].push(tx)
    })
    return map
  }, [transactions])

  const today = toDateInput(new Date())

  /* There is always a day under the calendar: the one picked, or the month's
     last one with something on it. It opened with nothing chosen and a blank
     half screen below, asking for a tap before it said anything. */
  const day = useMemo(
    () =>
      selectedDate ??
      Object.keys(dayMap)
        .filter(key => monthOf(key) === month)
        .sort()
        .at(-1) ??
      null,
    [selectedDate, dayMap, month],
  )

  const dayTxs = useMemo(
    // A loan payment as one row; the day's totals still read both halves.
    () => (day ? foldLoanPayments([...(dayMap[day] ?? [])].sort((a, b) => b.date.localeCompare(a.date))) : []),
    [day, dayMap],
  )

  // From the rows themselves: a loan payment's interest is spending, and is its own row there.
  const dayTotals = useMemo(() => totalsOf(day ? (dayMap[day] ?? []) : []), [day, dayMap])
  return (
    <div>
      <MonthCalendar
        className="px-3"
        month={month}
        last={monthOf(today)}
        onMonth={onMonth}
        today={today}
        picked={day}
        onDay={onSelectDate}
        markRoom="h-1.5"
        dayOf={date => {
          const txs = dayMap[date]
          if (!txs) return null
          // One quiet dot says there is something here; a green one, that money came in.
          const cameIn = txs.some(tx => tx.type === 'inflow')
          return {
            label: `${txs.length} ${txs.length === 1 ? 'transaction' : 'transactions'}${cameIn ? ', money in' : ''}`,
            mark: (
              <span
                className={cx(
                  'w-[5px] h-[5px] rounded-full',
                  cameIn ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-slate-300 dark:bg-slate-600',
                )}
              />
            ),
          }
        }}
      />

      <div className="mt-4">
        {day && <DayHeading date={day} totals={dayTotals} />}
        {dayTxs.length === 0 ? (
          <EmptyState size="sm" art="ledger" title={`Nothing in ${monthWord(month)}`} />
        ) : (
          <Card clip className="mx-5">
            {dayTxs.map((tx, i) => (
              <div key={tx.id}>
                <TxRow tx={tx} catMap={catMap} onClick={onTxClick} />
                {i < dayTxs.length - 1 && <Divider inset="glyph" />}
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  )
}
