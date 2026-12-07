import { useState } from 'react'

import { artUrl } from '@/features/recap/lib/assets'
import { takeYearPlan } from '@/features/recap/lib/yearPlanStore'
import { fmt } from '@/shared/lib/money/money'
import { DEFAULT_ACCENT } from '@/shared/lib/tones'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import Sheet from '@/shared/ui/Sheet'
import Switch from '@/shared/ui/Switch'

import type { PlanMove } from '@/features/recap/lib/yearPlan'
import type { YearPlan } from '@/features/recap/lib/yearPlanStore'

/** What a move sets up, in a few words. */
function setsUp(m: PlanMove) {
  if (m.kind === 'cap') return `Sets a ${m.category} budget`
  if (m.kind === 'fund' || m.kind === 'save') return `Starts a goal: ${m.goalName}`
  return 'Lists them to look at'
}

export interface PlanSheetProps {
  open: boolean
  onClose: () => void
  year: number
  moves: PlanMove[]
  taken: YearPlan | null
  globalRollover: boolean
  currency: string
  preview?: boolean
  z?: number
}

/**
 * "Use this plan?": the plan's moves, each with a switch, and one button that
 * sets up every move left on (features/recap/lib/yearPlanStore.ts takeYearPlan). A plan
 * already taken shows what was taken instead, with nothing to change here -
 * its budget and goals are changed where they live.
 *
 *        preview: the year is not over, so nothing is written - a plan taken in
 *        December would set real budgets and goals before the year it is for.
 */
export default function PlanSheet({
  open,
  onClose,
  year,
  moves,
  taken,
  globalRollover,
  currency,
  preview = false,
  z = 40,
}: PlanSheetProps) {
  const { showToast } = useToast()
  const [on, setOn] = useState(() => moves.map(() => true))
  const [saving, setSaving] = useState(false)
  const count = on.filter(Boolean).length
  const shown = taken ? taken.moves : moves.map((m, i) => ({ ...m, on: on[i] }))

  async function use() {
    if (preview) {
      showToast('Preview: nothing was saved')
      onClose()
      return
    }
    setSaving(true)
    try {
      await takeYearPlan({ year, moves: moves.map((m, i) => ({ ...m, on: on[i] })), globalRollover })
      showToast(`Your ${year} plan is set`)
      onClose()
    } catch (e) {
      console.error('[Wrapped] plan failed:', e)
      showToast('Could not set the plan', 'error')
    } finally {
      setSaving(false)
    }
  }

  const footer = taken ? (
    <Button block onClick={onClose}>
      Done
    </Button>
  ) : (
    <div className="flex gap-3">
      <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
        Not now
      </Button>
      <Button className="flex-[2]" onClick={use} loading={saving} disabled={count === 0}>
        {count === 0 ? 'Pick a move' : `Use ${count} ${count === 1 ? 'move' : 'moves'}`}
      </Button>
    </div>
  )

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={taken ? `Your ${year} plan` : 'Use this plan?'}
      footer={footer}
      dismissible={!saving}
      z={z}
    >
      <p className="px-1 text-14 text-slate-500 dark:text-slate-400">
        {taken
          ? 'Each month of the year ends its Wrapped with how this is going.'
          : preview
            ? 'A preview: on January 1 each move sets itself up. Nothing is saved now.'
            : 'Each move sets itself up. Switch off any you don’t want.'}
      </p>
      <Card surface="recessed" clip className="mt-4">
        {shown.map((m, i) => (
          <div key={m.kind}>
            {i > 0 && <Divider inset="row" />}
            <div className="flex items-center gap-3 px-4 py-3.5">
              <img
                src={artUrl(m.art, DEFAULT_ACCENT, 0)}
                alt=""
                aria-hidden="true"
                width={40}
                height={40}
                className="shrink-0"
              />
              <span className="flex-1 min-w-0">
                <span className="block text-14 font-semibold text-slate-800 dark:text-white">{m.title}</span>
                <span className="block text-12 text-slate-400 dark:text-slate-500">
                  {taken ? (m.on ? 'On' : 'Left out') : setsUp(m)}
                </span>
              </span>
              {!taken && (
                <Switch
                  label={m.title}
                  on={!!on[i]}
                  onChange={v => setOn(prev => prev.map((x, j) => (j === i ? v : x)))}
                  disabled={saving}
                />
              )}
            </div>
          </div>
        ))}
      </Card>
      {!taken && moves.some(m => m.kind === 'repeats') && (
        <div className="mt-4">
          <p className="px-1 text-12 font-semibold text-slate-500 dark:text-slate-400">The repeat charges</p>
          <ul className="mt-1.5 px-1 flex flex-col gap-1">
            {(moves.find(m => m.kind === 'repeats')?.charges ?? []).map(c => (
              <li key={c.label} className="flex justify-between gap-3 text-13 text-slate-600 dark:text-slate-300">
                <span className="truncate">{c.label}</span>
                <span className="shrink-0 tabular-nums text-slate-400 dark:text-slate-500">
                  {fmt(Math.round(c.usual), currency).replace(/[.,]00$/, '')} a month
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  )
}
