import { groupFigure } from '@/features/recurring/lib/recurringList'
import Card from '@/shared/ui/Card'
import SectionLabel from '@/shared/ui/SectionLabel'

import BillRow from './BillRow'

import type { EnrichedRecurring, FrequencyGroup } from '@/features/recurring/lib/recurringList'

interface FrequencyGroupsProps {
  groups: FrequencyGroup[]
  onOpen: (rec: EnrichedRecurring) => void
}

/** The All tab: every bill, grouped by how often it repeats. */
export default function FrequencyGroups({ groups, onOpen }: FrequencyGroupsProps) {
  return (
    <div className="mt-5 flex flex-col gap-6">
      {groups.map(({ freq, label, items }) => (
        <section key={freq}>
          <SectionLabel
            inset="gutter"
            gap="tight"
            action={<span className="text-12 tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              {groupFigure(items)}
            </span>}
          >
            {label}
          </SectionLabel>
          <div className="px-5">
            <Card clip>
              {items.map((r, i) => (
                <BillRow
                  key={r.id}
                  rec={r}
                  onOpen={onOpen}
                  isLast={i === items.length - 1}
                />
              ))}
            </Card>
          </div>
        </section>
      ))}
    </div>
  )
}
