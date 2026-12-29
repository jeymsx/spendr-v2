import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import ShareSheet from '@/features/recap/components/ShareSheet'
import StoryShell from '@/features/recap/components/StoryShell'
import { recapPalette } from '@/features/recap/lib/theme'
import { yearSlides } from '@/features/recap/lib/year/yearData'
import { SOUND_KEY, createYearMusic } from '@/features/recap/lib/year/yearMusic'
import { yearCards, yearPictureName } from '@/features/recap/lib/year/yearPicture'
import { YEAR_BACKDROP, YEAR_SLIDES, toneOf } from '@/features/recap/lib/year/yearTheme'
import { YEAR_PLAN_KEY, readYearPlan } from '@/features/recap/lib/yearPlan'
import { useMeta } from '@/shared/hooks/useTable'
import { plural } from '@/shared/lib/plural'

import PlanSheet from './PlanSheet'
import { YearCardsSlide } from './YearCardsSlide'
import YearField from './YearField'
import { YearBadges, YearBudgets, YearDays, YearLineSlide, YearNetWorth, YearPersonalitySlide } from './YearHabitSlides'
import { YearPlanSlide } from './YearPlanSlide'
import { YearBiggest, YearCategories, YearIntro, YearMonths, YearSpent, YearTeaser } from './YearSlides'

import type { YearWrapped } from '@/features/recap/lib/year/yearData'
import type { YearMusic } from '@/features/recap/lib/year/yearMusic'

/** What each slide is, for a screen reader moving through them. */
const NAMES = {
  intro: 'Your year',
  money: 'Where the money went',
  spent: 'What you spent',
  months: 'Month by month',
  categories: 'Top categories',
  biggest: 'Biggest buy',
  habits: 'Your habits',
  days: 'Days logged',
  budgets: 'Budgets',
  networth: 'Net worth',
  badges: 'Badges',
  you: 'Who you were',
  personality: 'Your money personality',
  line: 'One thing about your year',
  plan: 'Your game plan',
  outro: 'The end of the year',
  cards: 'Cards to share',
}

/** Which card a slide's share button sends, when it is not the cards slide. */
const CARD_FOR = { spent: 'spent', personality: 'personality', categories: 'top' } as Record<string, string>

export interface YearStoryProps {
  y: YearWrapped
  currency: string
  accent: string
  globalRollover: boolean
  soFar?: boolean
  onClose: () => void
}

/**
 * The yearly Wrapped: the same story player as the month (StoryShell), the
 * year's own slides and colours (yearTheme.ts), one moving field under them
 * all (YearField.tsx), and the game plan's sheet, which holds the story still
 * while it is open.
 *
 * It runs in chapters, each opened by a line of its own, and ends on cards
 * to share (yearPicture.ts). Each slide stays as long as it takes to read;
 * share comes in once it has been.
 *
 *        soFar: the year is not over yet - the header says so, and the plan can be looked at but not taken.
 */
export default function YearStory({
  y: opened,
  currency,
  accent,
  globalRollover,
  soFar = false,
  onClose,
}: YearStoryProps) {
  // The year as it was when the story opened: a sync mid-story must not rebuild it.
  const [y] = useState(opened)
  const ids = useMemo(() => yearSlides(y), [y])
  // Clear, so the one moving field under the story shows through every slide.
  const backgrounds = useMemo(() => ids.map(() => 'transparent'), [ids])
  const pal = useMemo(() => recapPalette(accent, 'dark'), [accent])
  const [planOpen, setPlanOpen] = useState(false)
  const planRow = useMeta(YEAR_PLAN_KEY)
  const stored = useMemo(() => readYearPlan(planRow), [planRow])
  const taken = stored && stored.year === y.recap.year + 1 ? stored : null
  const year = y.recap.year

  // Each card twice over: drawn plain for the last slide, and with amounts
  // hidden or not for the share sheet.
  const cards = useMemo(
    () =>
      yearCards(y).map(c => ({
        id: c.id,
        name: c.name,
        draw: c.render,
        render: () => c.render({ y, currency }),
      })),
    [y, currency],
  )
  const [picked, setPicked] = useState(0)

  /* The glass on each slide takes that slide's own hue: Art reads pal.accent
     (art.tsx), so each slide is handed a palette with its hue as the accent. */
  const slideContext = useCallback(
    (i: number) => ({
      pal: { ...pal, accent: toneOf(ids[i]).art },
      tone: toneOf(ids[i]),
      currency,
    }),
    [pal, ids, currency],
  )

  const slideMs = useCallback((i: number) => toneOf(ids[i]).ms, [ids])

  // ── The music: one track a chapter (yearMusic.ts) ──
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem(SOUND_KEY) !== 'off'
    } catch {
      return true
    }
  })
  const music = useRef<YearMusic | null>(null)
  const where = useRef({ index: 0, still: false })
  useEffect(() => {
    const m = createYearMusic()
    music.current = m
    // The browser checks (dev/qa/year-wrapped.mjs) read what is playing from here.
    if (import.meta.env.DEV) (window as Window & { __spendrYearMusic?: YearMusic }).__spendrYearMusic = m
    m.setOn(sound)
    m.setChapter(YEAR_SLIDES[ids[where.current.index]]?.theme ?? 'blue')
    // Sound may only start from a tap; the story's first one, or a key, will do.
    const unlock = () => m.unlock()
    m.unlock()
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('keydown', unlock, true)
    return () => {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
      m.dispose()
      music.current = null
    }
    // One player for the story's life; the switch and the slide reach it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const onState = useCallback(
    (st: { index: number; still: boolean }) => {
      where.current = st
      music.current?.setChapter(YEAR_SLIDES[ids[st.index]]?.theme ?? '')
      music.current?.setStill(st.still)
    },
    [ids],
  )
  const toggleSound = () => {
    const on = !sound
    setSound(on)
    try {
      localStorage.setItem(SOUND_KEY, on ? 'on' : 'off')
    } catch {
      /* private mode: for this story only */
    }
    music.current?.setOn(on)
  }

  const renderSlide = (id: string) => {
    switch (id) {
      case 'intro':
        return <YearIntro y={y} />
      case 'money':
        return <YearTeaser title="First, let's follow the money." />
      case 'spent':
        return <YearSpent y={y} />
      case 'months':
        return <YearMonths y={y} />
      case 'categories':
        return <YearCategories y={y} />
      case 'biggest':
        return <YearBiggest y={y} />
      case 'habits':
        return <YearTeaser title="Now, the habits behind it." />
      case 'days':
        return <YearDays y={y} />
      case 'budgets':
        return <YearBudgets y={y} />
      case 'networth':
        return <YearNetWorth y={y} />
      case 'badges':
        return <YearBadges y={y} />
      case 'you':
        return (
          <YearTeaser
            title="Time to meet your money self."
            line={
              y.recap.transactionCount === 1
                ? 'From your one transaction.'
                : `From all ${plural(y.recap.transactionCount, 'transaction')}.`
            }
          />
        )
      case 'personality':
        return <YearPersonalitySlide y={y} />
      case 'line':
        return <YearLineSlide y={y} />
      case 'plan':
        return <YearPlanSlide y={y} taken={!!taken} soFar={soFar} onUse={() => setPlanOpen(true)} />
      case 'outro':
        return <YearTeaser title={`That was your ${year}.`} line="See you next year." />
      default:
        return <YearCardsSlide cards={cards} picked={picked} onPick={setPicked} />
    }
  }

  return (
    <StoryShell
      ids={ids}
      names={NAMES}
      title={`${year} Wrapped`}
      titleNote={soFar ? 'So far' : ''}
      backdrop={YEAR_BACKDROP}
      backgrounds={backgrounds}
      texture={false}
      renderUnderlay={id => <YearField tone={toneOf(id)} />}
      slideContext={slideContext}
      slideMs={slideMs}
      shareDelay={1800}
      hint={{ key: 'spendr-year-wrapped-hint', text: 'Tap to go on, hold to pause' }}
      onState={onState}
      headerExtra={
        <button
          type="button"
          onClick={toggleSound}
          aria-label={sound ? 'Turn the music off' : 'Turn the music on'}
          aria-pressed={sound}
          className="w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/15 press press-icon"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
            {sound ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6M21 9l-5 6" />}
          </svg>
        </button>
      }
      renderSlide={renderSlide}
      shareLabel={`Share your ${year}`}
      shareLastLabel="Share this card"
      shareOnLast={false}
      hold={planOpen}
      renderShare={({ open, onClose: close, id }) => {
        // The cards slide shares the card picked; a slide with a card of its own shares that.
        const want = id === 'cards' ? cards[picked]?.id : (CARD_FOR[id] ?? 'summary')
        const card = cards.find(c => c.id === want) ?? cards[0]
        return (
          <>
            <ShareSheet
              open={open}
              onClose={close}
              id={id}
              recap={null}
              currency={currency}
              pal={pal}
              draw={(o: { hideAmounts: boolean }) => card.draw({ y, currency, hideAmounts: o.hideAmounts })}
              drawKey={`year-${year}-${card.id}-${currency}`}
              fileName={yearPictureName(year, card.id)}
              title={card.name === 'Your year' ? `Share your ${year}` : `Share ${card.name.toLowerCase()}`}
              z={40}
            />
            <PlanSheet
              open={planOpen}
              onClose={() => setPlanOpen(false)}
              year={year + 1}
              moves={y.plan}
              taken={taken}
              globalRollover={globalRollover}
              currency={currency}
              soFar={soFar}
              z={40}
            />
          </>
        )
      }}
      onClose={onClose}
    />
  )
}
