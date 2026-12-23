import { fmt, fmtCompact } from '@/shared/lib/money/money'
import RollingNumber from '@/shared/ui/RollingNumber'
import SectionLabel from '@/shared/ui/SectionLabel'

interface MonthFigureProps {
  /** What the figure is: "Bills left in December" (lib/billMonth monthFigure). */
  label: string
  amount: number
  totalMonthly: number
  activeBillCount: number
  monthlyIncome: number
}

/**
 * The page's one big figure, for the month the calendar is on: what is still
 * to pay in this one, all of one ahead, what was paid in one gone by. It rolls
 * as the page turns. Under it, what the bills come to in any month, which was
 * the big figure before there was a calendar and does not change with it.
 */
export default function MonthFigure({ label, amount, totalMonthly, activeBillCount, monthlyIncome }: MonthFigureProps) {
  return (
    <section className="px-5" aria-live="polite">
      <SectionLabel className="text-center">{label}</SectionLabel>
      <p className="mt-0.5 text-center text-38 leading-none font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
        <RollingNumber id="recurring:month" value={amount} format={fmt} />
      </p>
      <p className="mt-2 text-center text-13 text-slate-500 dark:text-slate-400 tabular-nums text-balance">
        {activeBillCount} {activeBillCount === 1 ? 'bill' : 'bills'}, {fmtCompact(totalMonthly)} a month
        {monthlyIncome > 0 && ` · ${fmtCompact(monthlyIncome)} income`}
      </p>
    </section>
  )
}
