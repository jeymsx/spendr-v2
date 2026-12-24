import { PLAN_TONE } from '@/features/payday/lib/planWords'

import type { PlanRow } from '@/features/payday/lib/planWords'

/** Where the money goes, as one bar: each thing that comes off it in its own colour, and the rest in the accent. */
export interface PlanBarProps {
  rows: PlanRow[]
}

export default function PlanBar({ rows }: PlanBarProps) {
  const parts = rows.filter(r => r.kind !== 'money' && r.amount > 0.005)
  return (
    <div className="mt-4 mb-1 flex gap-1 h-2" aria-hidden="true">
      {parts.map(r => (
        <span
          key={r.key}
          className="h-full min-w-2 basis-0 rounded-full transition-[flex-grow] duration-slow ease-[var(--ease-out)]"
          style={{ flexGrow: r.amount, background: PLAN_TONE[r.kind] }}
        />
      ))}
      {/* Nothing to plan with yet: the bar keeps its place. */}
      {parts.length === 0 && <span className="flex-1 h-full rounded-full bg-slate-200 dark:bg-white/10" />}
    </div>
  )
}
