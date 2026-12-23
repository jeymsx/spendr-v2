import { markWhere, markWords } from '@/features/recurring/lib/billMonth'
import { DUE_TONE } from '@/features/recurring/lib/recurring'
import { IconChevronRight } from '@/shared/components/Icons'
import { fmt } from '@/shared/lib/money/money'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import MiddleTruncate from '@/shared/ui/MiddleTruncate'

import MarkIcon from './MarkIcon'

import type { DayMark } from '@/features/recurring/lib/billMonth'

const TONE = {
  done: 'text-emerald-600 dark:text-emerald-400 font-medium',
  late: DUE_TONE.late,
  waiting: DUE_TONE.soon,
  calm: DUE_TONE.calm,
}

interface MonthListProps {
  marks: DayMark[]
  onOpen: (mark: DayMark) => void
}

/**
 * What falls on some days, as rows: the calendar's logos with the words and
 * the amount they had no room for. A bill due twice in the stretch is two
 * rows, each with its own date, where the All list has it once.
 */
export default function MonthList({ marks, onOpen }: MonthListProps) {
  return (
    <Card clip>
      {marks.map((m, i) => {
        const { text, tone } = markWords(m)
        return (
          <div key={m.key}>
            <button
              type="button"
              onClick={() => onOpen(m)}
              className="w-full flex items-center gap-3 px-4 py-4 text-left active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
            >
              <MarkIcon mark={m} size="row" />
              <span className="flex-1 min-w-0">
                <span className="flex items-baseline justify-between gap-3 text-14 font-semibold">
                  <MiddleTruncate text={m.name} className="min-w-0 text-slate-800 dark:text-white" />
                  <span
                    className={`shrink-0 tabular-nums ${
                      m.kind === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-white'
                    }`}
                  >
                    {m.kind === 'income' ? '+' : ''}
                    {fmt(m.amount, m.currency)}
                  </span>
                </span>
                <span className="block mt-0.5 text-11 truncate">
                  <span className={TONE[tone]}>{text}</span>
                  <span className="text-slate-500 dark:text-slate-400"> · {markWhere(m)}</span>
                </span>
              </span>
              <span className="shrink-0 text-slate-300 dark:text-slate-600">
                <IconChevronRight size={15} strokeWidth="2" />
              </span>
            </button>
            {i < marks.length - 1 && <Divider inset="glyph" />}
          </div>
        )
      })}
    </Card>
  )
}
