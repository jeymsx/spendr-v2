import { useMemo } from 'react'

import { foldLoanPayments, interestCarried, unfoldLoanPayment } from '@/features/accounts/lib/loans'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { planFactor } from '@/features/transactions/lib/installments'
import { amountDisplay, TONE_CLASS } from '@/features/transactions/lib/txMoney'
import { txGlyphCat, txRowWords, planWords } from '@/features/transactions/lib/txRow'
import { fmt } from '@/shared/lib/money/money'
import { isoToDateInput } from '@/shared/lib/txDate'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'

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

function fmtGroupDate(dateKey: string | null | undefined) {
  if (!dateKey) return ''
  const d = new Date(dateKey + 'T00:00:00')
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const yest = new Date(now)
  yest.setDate(now.getDate() - 1)
  if (d.getTime() === now.getTime()) return 'Today'
  if (d.getTime() === yest.getTime()) return 'Yesterday'
  const isThisYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(isThisYear ? {} : { year: 'numeric' }),
  })
}

/* Sign and colour come from features/transactions/lib/txMoney, which sees the row rather than just
   its type: a refund is an expense stored at a negative amount, and a table
   keyed on type alone prints the minus twice. */

// Read by the tone amountDisplay names, which it types as a plain string.
const TONE_BY_NAME: Partial<Record<string, string>> = TONE_CLASS

const DOT_COLOR: Partial<Record<string, string>> = {
  expense: 'bg-red-400',
  inflow: 'bg-emerald-400',
  transfer: 'bg-blue-400',
}

const MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DOW_LABELS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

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
      <div
        className="cat-tile w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
        style={{ '--cat-color': glyph?.color ?? '#64748b' } as React.CSSProperties}
      >
        <CategoryGlyph cat={glyph} size={16} emoji="💸" />
      </div>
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
  year: number
  /** 0-11. */
  month: number
  onPrevMonth: () => void
  onNextMonth: () => void
  onGoToNow?: () => void
  selectedDate: string | null
  onSelectDate: (dateKey: string | null) => void
  catMap: Record<string, GlyphCategory>
  onTxClick: (tx: CalendarTx) => void
}

export default function CalendarView({
  transactions,
  year,
  month,
  onPrevMonth,
  onNextMonth,
  onGoToNow,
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

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1)
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    let startDow = firstDay.getDay()
    startDow = startDow === 0 ? 6 : startDow - 1 // Mon-first
    const totalCells = Math.ceil((startDow + daysInMonth) / 7) * 7
    const result: Array<{ dayNum: number; dateKey: string; txs: CalendarTx[] } | null> = []
    for (let i = 0; i < totalCells; i++) {
      const dayNum = i - startDow + 1
      if (dayNum < 1 || dayNum > daysInMonth) {
        result.push(null)
      } else {
        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
        result.push({ dayNum, dateKey, txs: dayMap[dateKey] ?? [] })
      }
    }
    return result
  }, [year, month, dayMap])

  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month

  const monthLabel = `${MONTH_NAMES_SHORT[month]} ${year}`

  const selectedTxs = useMemo(() => {
    if (!selectedDate) return []
    // A loan payment as one row; the day's dots still read both halves.
    return foldLoanPayments([...(dayMap[selectedDate] ?? [])].sort((a, b) => b.date.localeCompare(a.date)))
  }, [selectedDate, dayMap])

  return (
    <div>
      {/* Calendar card — month nav lives inside */}
      <Card clip className="mx-4">
        {/* Month nav — matches Insights MonthNav style, inside the card */}
        <div className="flex items-center justify-center gap-3 pt-3 pb-3 border-b border-slate-100 dark:border-primary/[0.10]">
          <button
            onClick={onPrevMonth}
            className="p-1 text-slate-400 dark:text-slate-500 active:text-slate-700 dark:active:text-slate-200"
            aria-label="Previous month"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <button
            onClick={() => {
              if (!isCurrentMonth) onGoToNow?.()
            }}
            className="press press-fade active:opacity-60 flex items-center gap-1.5"
            style={isCurrentMonth ? { pointerEvents: 'none' } : {}}
          >
            <span className="text-13 font-semibold text-slate-600 dark:text-slate-300">{monthLabel}</span>
            {!isCurrentMonth && (
              <span className="text-10 font-bold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">Now</span>
            )}
          </button>

          <button
            onClick={onNextMonth}
            disabled={isCurrentMonth}
            className="p-1 text-slate-400 dark:text-slate-500 active:text-slate-700 dark:active:text-slate-200 disabled:opacity-25"
            aria-label="Next month"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        {/* Day of week header */}
        <div className="grid grid-cols-7 border-b border-slate-100 dark:border-primary/[0.10]">
          {DOW_LABELS.map(d => (
            <div key={d} className="py-2.5 text-center text-11 font-semibold text-slate-400 dark:text-slate-500">
              {d}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 p-2 gap-1">
          {cells.map((cell, i) => {
            if (!cell) return <div key={i} className="h-12" />

            const { dayNum, dateKey, txs } = cell
            const isToday = dateKey === todayKey
            const isSelected = dateKey === selectedDate
            const typeSet = [...new Set(txs.map(t => t.type))].slice(0, 3)
            const hasTxs = txs.length > 0

            return (
              <button
                key={dateKey}
                onClick={() => onSelectDate(isSelected ? null : dateKey)}
                className={[
                  'relative flex flex-col items-center justify-center h-12 rounded-lg press press-icon',
                  isSelected
                    ? 'bg-primary'
                    : isToday
                      ? 'bg-primary/10 dark:bg-primary/[0.15]'
                      : hasTxs
                        ? 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                        : 'opacity-40',
                ].join(' ')}
              >
                <span
                  className={[
                    'text-14 leading-none',
                    isSelected
                      ? 'font-bold text-white'
                      : isToday
                        ? 'font-bold text-primary'
                        : hasTxs
                          ? 'font-semibold text-slate-800 dark:text-slate-100'
                          : 'font-medium text-slate-400 dark:text-slate-600',
                  ].join(' ')}
                >
                  {dayNum}
                </span>

                {/* Dots */}
                <div className="flex gap-[3px] mt-[4px] h-[5px] items-center">
                  {typeSet.map(type => (
                    <span
                      key={type}
                      className={`w-[5px] h-[5px] rounded-full ${isSelected ? 'bg-white/60' : DOT_COLOR[type]}`}
                    />
                  ))}
                </div>
              </button>
            )
          })}
        </div>
      </Card>

      {/* Selected date transactions */}
      {selectedDate && (
        <div className="mt-4">
          <div className="flex items-center gap-3 px-5 py-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {fmtGroupDate(selectedDate)}
            </span>
            <Divider className="flex-1" />
            <span className="text-11 text-slate-400 dark:text-slate-500 tabular-nums">
              {selectedTxs.length} {selectedTxs.length === 1 ? 'txn' : 'txns'}
            </span>
          </div>

          {selectedTxs.length === 0 ? (
            <EmptyState size="sm" art="ledger" title="No transactions on this date" />
          ) : (
            <Card clip className="mx-5">
              {selectedTxs.map((tx, i) => (
                <div key={tx.id}>
                  <TxRow tx={tx} catMap={catMap} onClick={onTxClick} />
                  {i < selectedTxs.length - 1 && <Divider inset="glyph" />}
                </div>
              ))}
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
