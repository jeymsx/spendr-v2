import CategoryTile from '@/features/categories/components/CategoryTile'
import { whyFoot } from '@/features/insights/lib/whyOver'
import { plainMoney } from '@/features/payday/lib/leftWords'
import ListRow from '@/shared/ui/ListRow'

import type { WhyOver } from '@/features/insights/lib/whyOver'

/** The categories that took a month over, and what was different in each. The same in both layouts. */
export interface WhyRowsProps {
  why: WhyOver
}

export default function WhyRows({ why }: WhyRowsProps) {
  const foot = whyFoot(why)
  return (
    <>
      {why.rows.map((r, i) => (
        <ListRow
          key={r.name}
          tile={<CategoryTile cat={r.category ?? { name: r.name }} />}
          title={r.name}
          sub={r.reason}
          value={`+${plainMoney(r.over)}`}
          valueTone="warn"
          line={!!foot || i < why.rows.length - 1}
        />
      ))}
      {foot && <p className="px-4 py-3 text-13 text-slate-600 dark:text-slate-300 text-pretty tabular-nums">{foot}</p>}
    </>
  )
}
