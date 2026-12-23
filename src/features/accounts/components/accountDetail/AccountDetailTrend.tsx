import { TrendDelta } from '@/features/accounts/components/DetailBits'
import { RANGE_TITLE, TREND_RANGES, BalanceTrend } from '@/features/accounts/components/Trend'
import RangePills from '@/shared/ui/RangePills'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { TrendPoint, TrendRange } from '@/features/insights/lib/trend'
import type { Account } from '@/types'

export interface AccountDetailTrendProps {
  range: TrendRange
  trend: TrendPoint[]
  isOwed: boolean
  account?: Account
  trendColor: string
  isInvestment: boolean
  setTrendRange: (key: string) => void
}

/** An account's balance over time. Part of ../AccountDetail.tsx. */
export default function AccountDetailTrend({
  range,
  trend,
  isOwed,
  account,
  trendColor,
  isInvestment,
  setTrendRange,
}: AccountDetailTrendProps) {
  return (
    <>
      {/* ── Balance over time ──────────────────────────────────────────────

          Chips below the chart, not above it: the reading order is "here is
          the shape, and here is the span it covers", and it keeps the tap
          targets away from the thumb's path across the line itself. ── */}
      <section className="mt-7">
        <div className="flex items-baseline justify-between px-5">
          <SectionLabel>{RANGE_TITLE[range.key]}</SectionLabel>
          <TrendDelta data={trend} isCredit={isOwed} currency={account?.currency} />
        </div>
        <BalanceTrend
          data={trend}
          color={trendColor}
          isCredit={isOwed}
          {...(isInvestment ? { valueLabel: 'Value' } : {})}
          currency={account?.currency}
          rangeKey={range.key}
          rangeTitle={RANGE_TITLE[range.key]}
        />
        <div className="mt-2.5">
          <RangePills options={TREND_RANGES} value={range.key} onChange={setTrendRange} />
        </div>
      </section>
    </>
  )
}
