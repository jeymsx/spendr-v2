import { useCallback, useMemo, useState } from 'react'

import { parseMonth } from '@/features/recap/lib/recap'
import { recapSlides, wrappedTitle } from '@/features/recap/lib/recapCopy'
import { recapPalette, tonesFor } from '@/features/recap/lib/theme'

import PlanCheckSlide from './PlanCheckSlide'
import ShareSheet from './ShareSheet'
import {
  BadgesSlide,
  BiggestSlide,
  BudgetsSlide,
  CategoriesSlide,
  DaysSlide,
  GoToSlide,
  IntroSlide,
  KeptSlide,
  NetWorthSlide,
  PersonalitySlide,
  SpentSlide,
} from './Slides'
import StoryShell, { StoryBackdrop } from './StoryShell'
import SummarySlide from './SummarySlide'

import type { Recap } from '@/features/recap/lib/recap'
import type { RecapPalette } from '@/features/recap/lib/theme'
import type { YearPlan } from '@/features/recap/lib/yearPlanStore'

/**
 * The monthly recap, as a story: "August Wrapped", full screen, one slide at
 * a time. The player - taps, swipes, keys, autoplay, closing - is StoryShell,
 * shared with the yearly Wrapped; this is the month's slides, in the month's
 * colours (theme.ts): every card a gradient of the accent you chose, with the
 * wallet card's grain and light.
 */

const SLIDES = {
  intro: IntroSlide,
  spent: SpentSlide,
  kept: KeptSlide,
  categories: CategoriesSlide,
  days: DaysSlide,
  biggest: BiggestSlide,
  goto: GoToSlide,
  budgets: BudgetsSlide,
  networth: NetWorthSlide,
  badges: BadgesSlide,
  personality: PersonalitySlide,
}

/** What each slide is, for a screen reader moving through them. */
const SLIDE_NAMES = {
  intro: 'Your month',
  spent: 'What you spent',
  kept: 'What you kept',
  categories: 'Where it went',
  days: 'Day by day',
  biggest: 'Biggest purchase',
  goto: 'Your go-to',
  budgets: 'Budgets',
  networth: 'Net worth',
  badges: 'New badges',
  personality: 'Your money personality',
  plan: 'Your plan for the year',
  summary: 'Summary',
}

export interface RecapBackdropProps {
  pal: RecapPalette
}

/**
 * The story's own screen, empty: shown while the recap loads.
 */
export function RecapBackdrop({ pal }: RecapBackdropProps) {
  return <StoryBackdrop background={pal.backdrop} />
}

export interface RecapStoryProps {
  recap: Recap
  currency: string
  accent: string
  theme: 'light' | 'dark'
  name?: string
  plan?: YearPlan | null
  onClose: () => void
}

/**
 *        plan: the year's game plan, when this month is in its year - a slide before the summary says how it is going.
 */
export default function RecapStory({
  recap: opened,
  currency,
  accent,
  theme,
  name,
  plan = null,
  onClose,
}: RecapStoryProps) {
  /* The month as it was when the story opened. A sync landing mid-story
     would otherwise rebuild the slides under the person reading them. */
  const [recap] = useState(opened)
  const ids = useMemo(() => {
    const base = recapSlides(recap)
    return plan?.moves.some(m => m.on !== false) ? [...base.slice(0, -1), 'plan', base[base.length - 1]] : base
  }, [recap, plan])
  const pal = useMemo(() => recapPalette(accent, theme), [accent, theme])
  const tones = useMemo(() => tonesFor(ids).map(t => pal.tones[t]), [ids, pal])
  const backgrounds = useMemo(() => tones.map(t => t.background), [tones])
  const { year } = parseMonth(recap.month)

  const slideContext = useCallback((i: number) => ({ pal, tone: tones[i], currency }), [pal, tones, currency])

  const renderSlide = (id: string) => {
    if (id === 'summary') return <SummarySlide recap={recap} name={name} />
    if (id === 'plan' && plan) return <PlanCheckSlide recap={recap} plan={plan} />
    const Slide = SLIDES[id as keyof typeof SLIDES]
    return Slide ? <Slide recap={recap} name={name} /> : null
  }

  return (
    <StoryShell
      ids={ids}
      names={SLIDE_NAMES}
      title={wrappedTitle(recap.month)}
      titleNote={String(year)}
      backdrop={pal.backdrop}
      backgrounds={backgrounds}
      slideContext={slideContext}
      renderSlide={renderSlide}
      renderShare={({ open, onClose: close, id, index }) => (
        <ShareSheet
          open={open}
          onClose={close}
          id={id}
          recap={recap}
          currency={currency}
          pal={pal}
          tone={tones[index]}
          name={name}
          z={40}
        />
      )}
      onClose={onClose}
    />
  )
}
