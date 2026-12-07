import { useMemo } from 'react'

import { foldLoanPayments } from '@/features/accounts/lib/loans'
import { fmtCompact } from '@/shared/lib/money/money'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import { ListEnd, useInfiniteList } from '@/shared/ui/InfiniteList'

import { DetailTxRow } from './DetailParts'

import type { DetailTx } from './DetailParts'
import type { GlyphCategory } from '@/features/transactions/lib/txRow'

// ── Bits ───────────────────────────────────────────────────────────────────────

/** An account's history, a page at a time as you scroll (ui/InfiniteList),
 *  with each loan payment as one row (features/accounts/lib/loans.ts foldLoanPayments). */
export interface TxListProps {
  txs: DetailTx[]
  accountName: string
  onSelect?: (tx: DetailTx) => void
  catMap?: Record<string, GlyphCategory>
}

export function TxList({ txs, accountName, onSelect, catMap }: TxListProps) {
  const rows = useMemo(() => foldLoanPayments(txs), [txs])
  const list = useInfiniteList(rows, { resetKey: accountName })
  return (
    <div className="mb-4">
      <Card clip>
        {list.visible.map((tx, i) => (
          <div key={tx.id ?? i}>
            <DetailTxRow tx={tx} accountName={accountName} onSelect={onSelect} catMap={catMap} />
            {i < list.visible.length - 1 && <Divider inset="row" />}
          </div>
        ))}
      </Card>
      <ListEnd list={list} done={`All ${rows.length} transactions`} />
    </div>
  )
}

/**
 * Net change across the window, which is the question the chart's shape
 * prompts. For a credit card or a loan a rise is money owed, so the colours
 * invert - the prop is named for the card, which came first.
 */
export interface TrendDeltaProps {
  data: Array<{ value: number }>
  isCredit?: boolean
  currency?: string
}

export function TrendDelta({ data, isCredit, currency }: TrendDeltaProps) {
  if (data.length < 2) return null
  const delta = data[data.length - 1].value - data[0].value
  if (Math.abs(delta) < 0.005) {
    return <span className="text-11 text-slate-400 dark:text-slate-500">no change</span>
  }
  const bad  = isCredit ? delta > 0 : delta < 0
  const tone = bad
    ? 'text-red-500 dark:text-red-400'
    : 'text-emerald-600 dark:text-emerald-400'
  return (
    <span className={`text-11 font-semibold tabular-nums ${tone}`}>
      {delta > 0 ? '+' : '−'}{fmtCompact(Math.abs(delta), currency)}
    </span>
  )
}
