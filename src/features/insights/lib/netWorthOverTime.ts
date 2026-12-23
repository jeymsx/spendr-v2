import { useMemo } from 'react'

import db from '@/db/db'
import useNetWorthDebts from '@/features/insights/hooks/useNetWorthDebts'
import useNetWorthNow from '@/features/insights/hooks/useNetWorthNow'
import { monthKeyOf } from '@/features/recap/lib/recap'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { txBase } from '@/shared/lib/money/fxContext'

import { TREND_RANGES, buildNetWorthTrend, netWorthMoves } from './trend'

import type { Debt, Transaction } from '@/types'

/**
 * Net worth over time, for the Net worth card on Insights and the page it
 * opens - one reading, so the card's figure and the page's are the same.
 *
 * It keeps its own range, and ignores the page's period. A net-worth line is
 * anchored to TODAY's figure and walks back from it, the way an account's
 * balance does, so it cannot follow the month arrows: flipping to August
 * would still draw a line that ends now. Longer ranges only - over a day it
 * moves when you buy lunch, and says nothing.
 *
 * The combined figure, in the ledger's currency, whatever the wallet on Home
 * is set to show: a line needs one unit to be drawn in.
 */

export const NET_RANGES = TREND_RANGES.filter(r => ['1m', '3m', '6m', '1y', 'all'].includes(r.key))

/** What a change over each range is "in": "+₱12K in 6 months". */
export const NET_RANGE_WORDS: Record<string, string> = {
  '1m': 'in a month',
  '3m': 'in 3 months',
  '6m': 'in 6 months',
  '1y': 'in a year',
  all: 'since you started',
}

/** `key`: one of NET_RANGES. */
export function useNetWorthSeries(key: string) {
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], undefined)
  const txs = useLiveQuery(() => db.transactions.toArray(), [], undefined)
  const { include, debts } = useNetWorthDebts()
  const range = NET_RANGES.find(r => r.key === key) ?? NET_RANGES[2]
  /* Today's figure, read the way the wallet reads it - so the right-hand
     end of this line and the big number on Home are the same number. */
  const current = useNetWorthNow(accounts, txs)
  const data = useMemo(() => {
    if (current == null || !txs) return []
    return buildNetWorthTrend({ txs, debts, includeDebts: include, current, range, priceOf: txBase })
  }, [txs, debts, include, current, range])
  return {
    loading: !accounts || !txs || current == null,
    accounts: accounts ?? [],
    txs: txs ?? [],
    debts,
    includeDebts: include,
    current,
    range,
    data,
  }
}

/**
 * Net worth at the end of each recent month, newest first - this month's
 * "end" being now - and how each moved from the month before.
 *
 * Worked back from today's figure by undoing every movement after each
 * month's last moment, the same undoing the chart does, so the two agree.
 * Rows dated after today are in today's figure, so they are in this month's
 * row as well: it is the figure at the top of the page, to the centavo, and
 * the two once stood ₱1,500 apart on one screen. Months before the ledger's first entry are left out:
 * they would be a flat run of the opening balances.
 */
export function monthEnds({
  txs,
  current,
  months = 6,
  now = new Date(),
  priceOf = txBase,
  debts = [],
  includeDebts = false,
}: {
  txs: Transaction[]
  current: number
  months?: number
  now?: Date
  priceOf?: (tx: Transaction) => number
  debts?: Debt[]
  includeDebts?: boolean
}): Array<{ key: string; value: number; change: number | null }> {
  const moves = netWorthMoves({ txs, debts, includeDebts, priceOf }).sort((a, b) => b.t - a.t)
  if (!moves.length) return []
  const first = monthKeyOf(new Date(moves[moves.length - 1].t))
  let running = current
  let i = 0
  const out: Array<{ key: string; value: number }> = []
  for (let k = 0; k < months; k++) {
    const month = new Date(now.getFullYear(), now.getMonth() - k, 1)
    const key = monthKeyOf(month)
    if (key < first) break
    // The first moment of the month after, local time. This month has no end yet: nothing comes off.
    const end = k === 0 ? Infinity : new Date(now.getFullYear(), now.getMonth() - k + 1, 1).getTime()
    while (i < moves.length && moves[i].t >= end) {
      running -= moves[i].delta
      i++
    }
    out.push({ key, value: running })
  }
  /* The change for the oldest row needs the month before it, which is the
     figure once that month's own movements are undone too. */
  return out.map((m, j) => {
    if (j + 1 < out.length) return { ...m, change: m.value - out[j + 1].value }
    const start = new Date(now.getFullYear(), now.getMonth() - j, 1).getTime()
    let before = m.value
    for (const mv of moves)
      if (
        mv.t >= start &&
        mv.t < (j === 0 ? Infinity : new Date(now.getFullYear(), now.getMonth() - j + 1, 1).getTime())
      )
        before -= mv.delta
    return { ...m, change: m.value - before }
  })
}
