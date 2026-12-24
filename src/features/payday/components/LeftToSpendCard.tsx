import BudgetMeter from '@/features/budget/components/BudgetMeter'
import { figuresFor, freshPay, leftWords, periodWords } from '@/features/payday/lib/leftWords'
import Card from '@/shared/ui/Card'
import RollingNumber from '@/shared/ui/RollingNumber'
import RowChevron from '@/shared/ui/RowChevron'
import SectionHeading from '@/shared/ui/SectionHeading'

import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'

/**
 * Left to spend, on the phone's Home: the figure, what it is a day, and how
 * much of it is gone. What it is made of is a tap in.
 *
 * The bar stays in the accent however little is left. Most of it being gone
 * the day before payday is how a payday goes, not a warning; amber is for
 * when more is due than there is.
 */
export interface LeftToSpendCardProps {
  l: LeftToSpend
  onOpen: () => void
  onPlan: () => void
}

export default function LeftToSpendCard({ l, onOpen, onPlan }: LeftToSpendCardProps) {
  const words = leftWords(l)
  return (
    <section className="px-5 mt-8">
      <SectionHeading
        inset="none"
        gap="none"
        subtitle={periodWords(l.period)}
        // For the first days after pay lands, until it is planned.
        actionLabel={freshPay(l) ? 'Plan it' : null}
        onAction={onPlan}
      >
        Left to spend
      </SectionHeading>
      <Card as="button" type="button" onClick={onOpen} padding="md" interactive className="block mt-3">
        <span className="flex items-start gap-3">
          <span className="flex-1 min-w-0">
            <span className="block text-15 text-slate-800 dark:text-white">
              <span className={`font-bold tabular-nums ${words.short ? 'text-amber-600 dark:text-amber-400' : ''}`}>
                <RollingNumber id="home:left" value={words.value} format={figuresFor([words.value])} />
              </span>{' '}
              {words.label}
            </span>{' '}
            <span className="block mt-0.5 text-12 text-slate-500 dark:text-slate-400 tabular-nums truncate">
              {words.line}
            </span>
          </span>
          <RowChevron className="mt-0.5" />
        </span>
        <BudgetMeter pct={l.pct} level={words.short ? 'near' : 'ok'} className="mt-3.5" />
      </Card>
    </section>
  )
}
