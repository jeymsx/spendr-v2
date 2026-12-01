import { useCallback, useMemo, useState } from 'react'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import db from '../../../db/db'
import { YEAR_PLAN_KEY, readYearPlan } from '../../../lib/yearPlan'
import StoryShell from '../StoryShell'
import ShareSheet from '../ShareSheet'
import { recapPalette } from '../theme'
import PlanSheet from './PlanSheet'
import { YEAR_BACKDROP, toneOf, yearBackground } from './yearTheme'
import { yearSlides } from './yearData'
import { renderYearPicture, yearPictureName } from './yearPicture'
import {
  YearBadges, YearBiggest, YearBudgets, YearCategories, YearDays, YearIntro, YearMonths,
  YearNetWorth, YearPersonalitySlide, YearPlanSlide, YearSpent, YearSummary,
} from './YearSlides'

/** What each slide is, for a screen reader moving through them. */
const NAMES = {
  intro: 'Your year',
  spent: 'What you spent',
  months: 'Month by month',
  categories: 'Top categories',
  biggest: 'Biggest buy',
  days: 'Days logged',
  budgets: 'Budgets',
  networth: 'Net worth',
  badges: 'Badges',
  personality: 'Your money personality',
  plan: 'Your game plan',
  summary: 'Summary',
}

/**
 * The yearly Wrapped: the same story player as the month (StoryShell), the
 * year's own slides and colours (yearTheme.js), and the game plan's sheet,
 * which holds the story still while it is open.
 *
 * Every slide shares the same picture: the year, summed up
 * (yearPicture.js). A slide of a year is rarely worth posting on its own;
 * the summary is.
 *
 * @param {{y: import('./yearData').YearWrapped, currency: string, accent: string,
 *          globalRollover: boolean, preview?: boolean, onClose: () => void}} props
 *        preview: the year so far, before it is over - the plan can be looked at but not taken.
 */
export default function YearStory({ y: opened, currency, accent, globalRollover, preview = false, onClose }) {
  // The year as it was when the story opened: a sync mid-story must not rebuild it.
  const [y] = useState(opened)
  const ids = useMemo(() => yearSlides(y), [y])
  const backgrounds = useMemo(() => ids.map(id => yearBackground(toneOf(id))), [ids])
  const pal = useMemo(() => recapPalette(accent, 'dark'), [accent])
  const [planOpen, setPlanOpen] = useState(false)
  const stored = useLiveQuery(async () => readYearPlan((await db.meta.get(YEAR_PLAN_KEY))?.value), [], null)
  const taken = stored && stored.year === y.recap.year + 1 ? stored : null

  /* The glass on each slide takes that slide's own hue: Art reads pal.accent
     (art.jsx), so each slide is handed a palette with its hue as the accent. */
  const slideContext = useCallback((/** @type {number} */ i) => ({
    pal: { ...pal, accent: toneOf(ids[i]).art },
    tone: { background: backgrounds[i], light: '', deep: '' },
    currency,
  }), [pal, ids, backgrounds, currency])

  /** @param {string} id */
  const renderSlide = (id) => {
    switch (id) {
      case 'intro': return <YearIntro y={y} />
      case 'spent': return <YearSpent y={y} />
      case 'months': return <YearMonths y={y} />
      case 'categories': return <YearCategories y={y} />
      case 'biggest': return <YearBiggest y={y} />
      case 'days': return <YearDays y={y} />
      case 'budgets': return <YearBudgets y={y} />
      case 'networth': return <YearNetWorth y={y} />
      case 'badges': return <YearBadges y={y} />
      case 'personality': return <YearPersonalitySlide y={y} />
      case 'plan': return <YearPlanSlide y={y} taken={!!taken} onUse={() => setPlanOpen(true)} />
      default: return <YearSummary y={y} />
    }
  }

  const draw = useCallback((/** @type {{hideAmounts: boolean}} */ o) => renderYearPicture({ y, currency, hideAmounts: o.hideAmounts }), [y, currency])

  return (
    <StoryShell
      ids={ids}
      names={NAMES}
      title={`${y.recap.year} Wrapped`}
      titleNote={preview ? 'Preview' : ''}
      backdrop={YEAR_BACKDROP}
      backgrounds={backgrounds}
      texture={false}
      slideContext={slideContext}
      renderSlide={renderSlide}
      shareLabel={`Share your ${y.recap.year}`}
      shareLastLabel={`Share your ${y.recap.year}`}
      hold={planOpen}
      renderShare={({ open, onClose: close, id }) => (
        <>
          <ShareSheet
            open={open}
            onClose={close}
            id={id}
            recap={null}
            currency={currency}
            pal={pal}
            draw={draw}
            drawKey={`year-${y.recap.year}-${currency}`}
            fileName={yearPictureName(y.recap.year)}
            title={`Share your ${y.recap.year}`}
            z={40}
          />
          <PlanSheet
            open={planOpen}
            onClose={() => setPlanOpen(false)}
            year={y.recap.year + 1}
            moves={y.plan}
            taken={taken}
            globalRollover={globalRollover}
            currency={currency}
            preview={preview}
            z={40}
          />
        </>
      )}
      onClose={onClose}
    />
  )
}
