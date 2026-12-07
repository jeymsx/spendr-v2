import Card from '@/shared/ui/Card'
import EmptyState from '@/shared/ui/EmptyState'
import SectionLabel from '@/shared/ui/SectionLabel'

import BillRow from './BillRow'

import type { EnrichedRecurring } from '@/features/recurring/lib/recurringList'
import type { ReactNode } from 'react'

interface UpcomingBillsProps {
  /** The card statements and loan payments, which lead the tab. */
  dueSections: ReactNode
  upcoming: EnrichedRecurring[]
  onOpen: (rec: EnrichedRecurring) => void
}

/** The Upcoming tab: what is owed, then the bills of the next 30 days. */
export default function UpcomingBills({ dueSections, upcoming, onOpen }: UpcomingBillsProps) {
  return (
    <section className="mt-5">
      {dueSections}

      <SectionLabel inset="gutter" gap="tight"
        action={<span className="text-12 tabular-nums text-slate-500 dark:text-slate-400 shrink-0">Next 30 days</span>}
      >Coming up</SectionLabel>
      <div className="px-5">
        <Card clip>
          {upcoming.length === 0 ? (
            <EmptyState
              size="sm"
              tone="good"
              art="allClear"
              title="All clear"
              body="Nothing due in the next 30 days."
            />
          ) : (
            upcoming.map((r, i) => (
              <BillRow
                key={r.id}
                rec={r}
                onOpen={onOpen}
                isLast={i === upcoming.length - 1}
              />
            ))
          )}
        </Card>
      </div>
    </section>
  )
}
