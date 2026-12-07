import { useInsightsData } from '@/features/insights/hooks/useInsightsData'
import { periodPhrase, usePeriod } from '@/features/insights/lib/period'
import { useArrival, useZoomBack } from '@/features/insights/lib/zoom'
import SubPage from '@/shared/components/SubPage'
import { fmtCompact } from '@/shared/lib/money/money'
import EmptyState from '@/shared/ui/EmptyState'
import SectionLabel from '@/shared/ui/SectionLabel'
import { SkeletonList } from '@/shared/ui/Skeleton'

import { PeriodControls } from './PeriodBar'
import { AccountBreakdown } from './Tables'

/**
 * Which accounts the period's spending came out of, and how much of it each
 * paid. Each account opens its own page, where its balance and history are.
 */
export default function AccountsPage() {
  const back = useZoomBack('/insights')
  const { period } = usePeriod()
  const data = useInsightsData(period)
  // Grown out of its card once its figures are in (zoom.ts).
  const arrival = useArrival(!data.loading)
  const rows = data.accountBreakdown
  const total = rows.reduce((s, a) => s + a.value, 0)

  return (
    <SubPage title="By account" onBack={back}>
      <div className={arrival}>
        <PeriodControls className="mb-6" />
        {data.loading ? (
          <div className="px-5">
            <SkeletonList rows={3} />
          </div>
        ) : !rows.length ? (
          <EmptyState art="wallet" title={`No expenses ${periodPhrase(period)}`} />
        ) : (
          <section>
            <SectionLabel inset="gutter" gap="loose">
              Spent from {rows.length} account{rows.length === 1 ? '' : 's'} · {fmtCompact(total)}
            </SectionLabel>
            <AccountBreakdown data={rows} total={total} animKey={`${period.range}-${period.month ?? ''}`} />
          </section>
        )}
      </div>
    </SubPage>
  )
}
