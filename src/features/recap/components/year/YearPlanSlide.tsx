import { AnimatePresence, LayoutGroup, motion } from 'motion/react'

import { Art } from '@/features/recap/components/Art'
import { usePlanSteps } from '@/features/recap/hooks/usePlanSteps'
import { useYearTone } from '@/features/recap/hooks/useYearTone'
import { EXIT } from '@/features/recap/lib/theme'
import { EASE_OUT, RISE, RULE } from '@/features/recap/lib/year/yearSlideKit'

import { Beat } from './slides/Beats'

import type { YearWrapped } from '@/features/recap/lib/year/yearData'

export interface YearPlanSlideProps {
  y: YearWrapped
  taken: boolean
  /** the year is not over: the plan is there to look at, and taken from January 1 */
  soFar?: boolean
  onUse: () => void
}

export function YearPlanSlide({ y, taken, soFar = false, onUse }: YearPlanSlideProps) {
  const { key, ink } = useYearTone()
  const next = y.recap.year + 1
  const moves = y.plan
  const end = moves.length + 1
  // The scene in steps: 0 the year on its own, 1..n each move on its own,
  // then the whole plan as a list. The slide's time waits for the steps.
  const step = usePlanSteps(end)
  const move = step >= 1 && step < end ? moves[step - 1] : null
  const MORPH = { layout: { duration: 0.8, ease: EASE_OUT } }
  // The title once the year has gone up: a quiet line over each move, then
  // the list's heading. Over a move it is small and low, just over the
  // picture, so it stays off the field's heat at the top and leaves the
  // move's own words the loud ones.
  const title = (big: boolean) => (
    <p
      className={`flex items-baseline justify-center gap-[0.3em] leading-none ${big ? 'text-28 font-semibold tracking-tighter' : 'text-17 font-medium tracking-tight'}`}
      style={{ color: key, opacity: big ? 1 : 0.8 }}
    >
      <motion.span layoutId="plan-for" transition={MORPH} className="inline-block">
        Your game plan for
      </motion.span>
      <motion.span layoutId="plan-year" transition={MORPH} className="inline-block tabular-nums">
        {next}
      </motion.span>
    </p>
  )

  return (
    <LayoutGroup>
      <div className="relative h-full flex flex-col items-center text-center px-6 pt-[24cqh]">
        {/* The year, big in the middle, then up into the title. */}
        {step === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6">
            <motion.p
              layoutId="plan-for"
              transition={MORPH}
              initial={RISE.hidden}
              animate={RISE.shown}
              className="text-22 font-semibold tracking-tight"
              style={{ color: key }}
            >
              Your game plan for
            </motion.p>
            <motion.p
              layoutId="plan-year"
              transition={MORPH}
              initial={RISE.hidden}
              animate={{ ...RISE.shown, transition: { ...RISE.shown.transition, delay: 0.15 } }}
              className="text-112 font-semibold leading-[0.9] tracking-[-0.05em] tabular-nums"
              style={{ color: key }}
            >
              {next}
            </motion.p>
          </div>
        ) : (
          step < end && title(false)
        )}

        {/* Each move on its own: its picture, then what to do. */}
        <AnimatePresence>
          {move && (
            <motion.div
              key={move.kind}
              className="absolute inset-x-6 top-[29%] flex flex-col items-center gap-4"
              initial={{ opacity: 0, y: 36, filter: 'blur(8px)' }}
              animate={{
                opacity: 1,
                y: 0,
                filter: 'blur(0px)',
                transition: { duration: 0.6, ease: EASE_OUT, delay: step === 1 ? 0.5 : 0 },
              }}
              exit={{ opacity: 0, y: -28, filter: 'blur(8px)', transition: EXIT }}
            >
              <div className="relative w-full h-[26cqh]">
                <Art
                  name={move.art}
                  size="min(44cqw, 24cqh)"
                  className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                  shadow
                />
              </div>
              <p
                className="text-15 font-medium tabular-nums"
                style={{ color: key, opacity: 0.75 }}
              >{`Move ${step} of ${moves.length}`}</p>
              <p className="text-34 font-semibold leading-[1.08] tracking-tighter text-balance" style={{ color: key }}>
                {move.title}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Then the whole plan, one line a move. Why, and what each is worth,
            are in the sheet Use this plan opens. */}
        {step >= end && (
          <motion.div
            className="absolute inset-x-6 top-1/2 -translate-y-1/2 flex flex-col"
            initial="hidden"
            animate="shown"
            variants={{ shown: { transition: { staggerChildren: 0.1, delayChildren: 0.25 } } }}
          >
            {/* The title comes down to sit on the list, the two read as one. */}
            {title(true)}
            <div className="w-full mt-5 flex flex-col text-left">
              {moves.map((m, i) => (
                <Beat
                  key={m.kind}
                  className="grid items-baseline gap-4 py-4"
                  style={{ gridTemplateColumns: '18px 1fr', ...(i ? RULE(key) : {}) }}
                >
                  <span className="text-15 font-medium text-center tabular-nums" style={{ color: key, opacity: 0.7 }}>
                    {i + 1}
                  </span>
                  <span className="text-20 font-semibold tracking-tight leading-snug" style={{ color: key }}>
                    {m.title}
                  </span>
                </Beat>
              ))}
            </div>
            <Beat className="w-full mt-6">
              <button
                type="button"
                data-interactive
                onClick={onUse}
                className="w-full h-[52px] rounded-full bg-white hover:bg-white/90 text-16 font-semibold press"
                style={{ color: ink }}
              >
                {taken || soFar ? 'See your plan' : 'Use this plan'}
              </button>
            </Beat>
          </motion.div>
        )}
      </div>
    </LayoutGroup>
  )
}
