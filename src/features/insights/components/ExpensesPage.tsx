import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { DetailTxRow } from '@/features/accounts/components/DetailParts'
import { useInsightsData } from '@/features/insights/hooks/useInsightsData'
import useWhyOver from '@/features/insights/hooks/useWhyOver'
import { periodPhrase, usePeriod } from '@/features/insights/lib/period'
import { whyTitle } from '@/features/insights/lib/whyOver'
import { useArrival, useZoomBack } from '@/features/insights/lib/zoom'
import TxDetailSheet from '@/features/transactions/components/TxDetailSheet'
import { editTransaction } from '@/features/transactions/lib/editTransaction'
import SubPage from '@/shared/components/SubPage'
import { txBase } from '@/shared/lib/money/fxContext'
import { fmtCompact } from '@/shared/lib/money/money'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import { ListEnd, useInfiniteList } from '@/shared/ui/InfiniteList'
import SectionLabel from '@/shared/ui/SectionLabel'
import { SkeletonList } from '@/shared/ui/Skeleton'

import { PeriodControls } from './PeriodBar'
import WhyRows from './WhyRows'

import type { Transaction } from '@/types'

/**
 * Every expense in the period, biggest first.
 *
 * The overview used to list the top five and stop, so the sixth-biggest
 * purchase of the month was nowhere on the page that is about where the
 * money went. All of them are here, fifty at a time as you scroll
 * (ui/InfiniteList), each opening the same detail sheet the Transactions
 * list does.
 *
 * Refunds are left out: money back is not something you bought.
 *
 * A month that went over leads with why (lib/whyOver.ts). Any other month
 * says nothing about it.
 */

export default function ExpensesPage() {
  const back = useZoomBack('/insights')
  const navigate = useNavigate()
  const { period } = usePeriod()
  const data = useInsightsData(period)
  // Grown out of its card once its figures are in (zoom.ts).
  const arrival = useArrival(!data.loading)
  const list = data.rankedExpenses
  const periodKey = `${period.range}-${period.month ?? ''}`
  const paged = useInfiniteList(list, { resetKey: periodKey })
  const [selected, setSelected] = useState<Transaction | null>(null)
  const why = useWhyOver(period)
  const total = list.reduce((s, t) => s + txBase(t), 0)

  return (
    <SubPage title="Top expenses" onBack={back}>
      <div className={arrival}>
        <PeriodControls className="mb-6" />
        <section className="px-5">
          {data.loading ? (
            <SkeletonList rows={6} />
          ) : !list.length ? (
            <EmptyState art="receipt" title={`No expenses ${periodPhrase(period)}`} />
          ) : (
            <>
              {why && (
                <div className="mb-6">
                  <SectionLabel gap="loose">{whyTitle(why)}</SectionLabel>
                  <Card clip>
                    <WhyRows why={why} />
                  </Card>
                </div>
              )}
              <SectionLabel gap="loose">
                {list.length} expense{list.length === 1 ? '' : 's'} · {fmtCompact(total)}
              </SectionLabel>
              <Card clip>
                {paged.visible.map((tx, i, rows) => (
                  <div key={tx.id ?? i}>
                    <DetailTxRow tx={tx} accountName={tx.account} onSelect={setSelected} catMap={data.catMap} />
                    {i < rows.length - 1 && <Divider inset="row" />}
                  </div>
                ))}
              </Card>
              <ListEnd list={paged} done={`All ${list.length} expenses`} />
            </>
          )}
        </section>
      </div>

      <TxDetailSheet
        onEdit={t => editTransaction(navigate, t, () => setSelected(null))}
        open={!!selected}
        onClose={() => setSelected(null)}
        transaction={selected}
        accounts={data.accounts}
        categories={data.categories}
      />
    </SubPage>
  )
}
