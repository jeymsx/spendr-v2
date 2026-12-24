import useWeek from '@/features/week/hooks/useWeek'
import { answerTry } from '@/features/week/lib/weekStore'
import { weekTitle } from '@/features/week/lib/weekWords'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Sheet from '@/shared/ui/Sheet'

import WeekLines from './WeekLines'

import type { WeekTry } from '@/features/week/lib/weekTry'

export interface WeekSheetProps {
  open: boolean
  onClose: () => void
  /** Any day of the week to look at. */
  day: Date | null
}

/** A week's summary, opened from the bell: a sheet on the phone, a dialog on a computer. */
export default function WeekSheet({ open, onClose, day }: WeekSheetProps) {
  const week = useWeek(day)
  const { showToast } = useToast()
  const look = week?.look ?? null
  const idea = week?.current && week.answer !== 'no' ? look?.idea : null

  const say = async (answer: WeekTry['answer']) => {
    if (!week || !idea) return
    onClose()
    try {
      await answerTry({ week: week.next, category: idea.category, limit: idea.limit, currency: week.currency, answer })
      if (answer === 'yes') showToast('The next summary says how it went')
    } catch (e) {
      console.error('[week] could not keep the answer:', e)
      showToast('Could not save that. Try again.', 'error')
    }
  }

  return (
    <Sheet
      open={open && !!week}
      onClose={onClose}
      title={look ? weekTitle(look) : 'Your week'}
      footer={
        idea ? (
          <div className="sheet-foot-fill flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={() => say('no')}>
              Not this week
            </Button>
            {week?.answer === 'yes' ? (
              <Button className="flex-1" onClick={onClose}>
                Done
              </Button>
            ) : (
              <Button className="flex-1" onClick={() => say('yes')}>
                Try it
              </Button>
            )}
          </div>
        ) : (
          <Button block onClick={onClose}>
            Done
          </Button>
        )
      }
    >
      {week && look ? (
        <WeekLines week={{ ...week, look }} />
      ) : (
        <p className="pb-2 text-14 leading-snug text-slate-600 dark:text-slate-300 text-pretty">
          The entries for that week have changed, and there is not enough left to sum up.
        </p>
      )}
    </Sheet>
  )
}
