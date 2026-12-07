import { monthName } from '@/features/recap/lib/recap'
import { planProgress } from '@/features/recap/lib/yearPlan'
import { fmt } from '@/shared/lib/money/money'
import Divider from '@/shared/ui/Divider'

import { Eyebrow, Piece, Stack, useSlide } from './Parts'

import type { Recap } from '@/features/recap/lib/recap'
import type { YearPlan } from '@/features/recap/lib/yearPlanStore'

export interface PlanCheckSlideProps {
  recap: Recap
  plan: YearPlan
}

/**
 * The plan, one month in: how each move taken at the end of last year's
 * Wrapped is going this month (features/recap/lib/yearPlan.ts planProgress). It ends every
 * monthly Wrapped of the plan's year, just before the summary, so the plan is
 * something you come back to rather than a slide you saw once.
 *
 * In the month's own colours, like the slides around it.
 */
export default function PlanCheckSlide({ recap, plan }: PlanCheckSlideProps) {
  const { pal, currency } = useSlide()
  const money = (v: number) => fmt(Math.round(v), currency).replace(/[.,]00$/, '')
  const rows = planProgress(plan.moves, recap, money)
  const measured = rows.filter(r => r.ok !== null)
  const onTrack = measured.filter(r => r.ok).length
  return (
    <Stack className="relative h-full flex flex-col p-6">
      <Eyebrow emoji="🎯">{`Your ${plan.year} plan`}</Eyebrow>
      <Piece className="mt-4">
        <p className="text-56 font-semibold tracking-tight leading-none tabular-nums" style={{ color: pal.ink }}>
          {measured.length ? `${onTrack} of ${measured.length}` : 'On it'}
        </p>
      </Piece>
      <Piece className="mt-2">
        <p className="text-15" style={{ color: pal.muted }}>
          {measured.length
            ? `moves on track in ${monthName(recap.month)}`
            : `Your plan for ${plan.year}, still in play`}
        </p>
      </Piece>
      <Piece className="mt-6 rounded-3xl overflow-hidden" style={{ backgroundColor: pal.paper }}>
        {rows.map((r, i) => (
          <div key={r.kind}>
            {i > 0 && <Divider inset="row" />}
            <div className="flex items-center gap-3 px-4 py-3.5">
              <span
                className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: r.ok ? pal.paperGood : 'transparent',
                  border: r.ok ? 'none' : `1.5px dashed ${pal.paperMuted}`,
                  color: r.ok ? '#ffffff' : pal.paperMuted,
                }}
                aria-hidden="true"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {r.ok ? (
                    <path d="M20 6 9 17l-5-5" />
                  ) : r.ok === false ? (
                    <path d="M12 7v5l3 2" />
                  ) : (
                    <path d="M5 12h14" />
                  )}
                </svg>
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-14 font-semibold leading-snug" style={{ color: pal.paperInk }}>
                  {r.title}
                </span>
                <span className="block text-13" style={{ color: r.ok ? pal.paperGood : pal.paperMuted }}>
                  {r.detail}
                </span>
              </span>
              <span className="sr-only">{r.ok ? 'On track' : r.ok === false ? 'Not yet' : 'To look at'}</span>
            </div>
          </div>
        ))}
      </Piece>
    </Stack>
  )
}
