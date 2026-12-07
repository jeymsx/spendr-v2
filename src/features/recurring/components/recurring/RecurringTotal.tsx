import { fmt, fmtCompact } from '@/shared/lib/money/money'
import SectionLabel from '@/shared/ui/SectionLabel'
import StatTrio from '@/shared/ui/StatTrio'

import type { BillStats } from '@/features/recurring/lib/recurringList'

interface RecurringTotalProps {
  totalMonthly: number
  activeBillCount: number
  monthlyIncome: number
  stats: BillStats
}

/* ── The whole commitment, in one figure ──
   The same shape Goals and AccountDetail lead with: a small caps
   label, the number, and a line of context. It replaced a violet
   gradient panel with a white-on-violet frequency table in it -
   the only violet surface in the app, and a second accent nothing
   else answered to. */
export default function RecurringTotal({ totalMonthly, activeBillCount, monthlyIncome, stats }: RecurringTotalProps) {
  return (
    <section className="px-5">
      <SectionLabel className="text-center">Bills a month</SectionLabel>
      <p className="mt-0.5 text-center text-38 leading-none font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
        {fmt(totalMonthly)}
      </p>
      <p className="mt-2 text-center text-13 text-slate-500 dark:text-slate-400 tabular-nums">
        {activeBillCount} active {activeBillCount === 1 ? 'bill' : 'bills'}
        {monthlyIncome > 0 && ` · ${fmtCompact(monthlyIncome)} income a month`}
      </p>

      {/* The tiles are gone. They were here because three small labels
          floated in open space and the top of the page read as
          unfinished - but the answer to that is the figure being large
          and first, which is what StatTrio does, and what every other
          page's stat row now does too. */}
      <StatTrio
        className="mt-5"
        items={[
          {
            label: 'Due now',
            value: stats.dueNow,
            tone: stats.dueNow > 0 ? 'text-red-500 dark:text-red-400' : '',
          },
          { label: 'This week', value: stats.thisWeek },
          { label: 'Paused', value: stats.paused },
        ]}
      />
    </section>
  )
}
