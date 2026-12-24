import { markWhere, markWords } from '@/features/recurring/lib/billMonth'
import { DUE_TONE } from '@/features/recurring/lib/recurring'
import { fmt } from '@/shared/lib/money/money'
import Card from '@/shared/ui/Card'
import ListRow from '@/shared/ui/ListRow'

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
          <ListRow
            key={m.key}
            onClick={() => onOpen(m)}
            tile={<MarkIcon mark={m} size="row" />}
            title={m.name}
            cut="middle"
            value={`${m.kind === 'income' ? '+' : ''}${fmt(m.amount, m.currency)}`}
            valueTone={m.kind === 'income' ? 'in' : 'plain'}
            sub={
              <>
                <span className={TONE[tone]}>{text}</span>
                {` · ${markWhere(m)}`}
              </>
            }
            opens
            line={i < marks.length - 1}
          />
        )
      })}
    </Card>
  )
}
