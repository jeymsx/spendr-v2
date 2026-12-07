import { motion } from 'motion/react'

import { Art } from '@/features/recap/components/Art'
import { useYearTone } from '@/features/recap/hooks/useYearTone'
import { MONTH_NAMES } from '@/features/recap/lib/recap'
import { percent } from '@/features/recap/lib/recapCopy'
import { AFTER_COUNT, EASE_OUT, RULE, money } from '@/features/recap/lib/year/yearSlideKit'
import { YEAR_TEXT } from '@/features/recap/lib/year/yearTheme'

import { Beat, Beats, Later } from './slides/Beats'
import { Figures } from './slides/Figures'
import { Body, Caption, CountHero, Headline, Hero, Kicker, T } from './slides/Words'

import type { YearWrapped } from '@/features/recap/lib/year/yearData'

/*
 * The yearly Wrapped's slides (yearData.ts yearSlides has the order).
 *
 * The look (DESIGN.md, The yearly Wrapped), after the Spotify Wrapped study:
 * one key colour a slide, and every word in it. White only for a list's
 * picked-out row and the story's own controls. Everything centred over a
 * dark middle, with the field of heat at the edges (YearField.tsx).
 *
 * Motion: each line rises once, 40 points out of a light blur, 100ms after
 * the one before, then holds still. Words under a figure fade in on their
 * own, after it. A slide's one big number counts up from zero, and its
 * slide waits for the count before its time starts. No bounce.
 *
 * Spendr's own type, Inter, at its named sizes, semibold and set tight.
 *
 * This file has the openers and the money; YearHabitSlides.tsx the habits
 * and who you were, then YearPlanSlide.tsx and YearCardsSlide.tsx. The
 * pieces they are made of are in slides/.
 */

export interface YearTeaserProps {
  title: string
  line?: string
}

// ── Openers ───────────────────────────────────────────────────────────────

/**
 * A chapter's first slide: one line, and one under it. Short, so it is read
 * in the three seconds it stays.
 */
export function YearTeaser({ title, line }: YearTeaserProps) {
  return (
    <Beats className="justify-center gap-4">
      <Headline>{title}</Headline>
      {line && <Body after={0.8}>{line}</Body>}
    </Beats>
  )
}

export interface YearIntroProps {
  y: YearWrapped
}

export function YearIntro({ y }: YearIntroProps) {
  const { key } = useYearTone()
  const r = y.recap
  const since = r.partial ? `, since ${MONTH_NAMES[Number(r.firstMonth.slice(5)) - 1]}` : ''
  return (
    <Beats className="justify-center gap-3">
      {/* A wordmark rather than a line of text: the name small, Wrapped large,
          semibold and set tight so it reads as a title, not a heavy slab. */}
      <Beat>
        <p className="flex flex-col items-center gap-1.5 leading-none" style={{ color: key }}>
          <span className="text-20 font-semibold tracking-tight opacity-75">Spendr</span>
          <span className="text-56 font-semibold tracking-tighter">Wrapped</span>
        </p>
      </Beat>
      <div className="relative w-full h-[28cqh] my-2">
        <Art
          name="gift"
          size="min(46cqw, 26cqh)"
          className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          delay={0.5}
          shadow
        />
      </div>
      <Hero text={String(r.year)} />
      <Body after={1.1}>
        <T>{r.transactionCount.toLocaleString('en-US')}</T> transactions across <T>{r.activeMonths}</T>{' '}
        {r.activeMonths === 1 ? 'month' : 'months'}
        {since}.
      </Body>
    </Beats>
  )
}

export interface YearSpentProps {
  y: YearWrapped
}

// ── The money ─────────────────────────────────────────────────────────────

export function YearSpent({ y }: YearSpentProps) {
  const { currency } = useYearTone()
  const r = y.recap
  const perDay = r.trackedDays > 0 ? Math.max(0, r.spent) / r.trackedDays : 0
  const chips =
    r.income > 0
      ? [
          { value: money(r.income, currency), label: 'came in' },
          { value: money(Math.max(0, r.net), currency), label: 'you kept' },
        ]
      : []
  return (
    <Beats className="justify-center gap-3">
      <Kicker>This year you spent</Kicker>
      <CountHero to={Math.max(0, r.spent)} format={v => money(v, currency)} />
      <Body after={AFTER_COUNT}>
        About <T>{money(perDay, currency)}</T> a day, <T>{money(r.spent / Math.max(1, r.activeMonths), currency)}</T> a
        month.
      </Body>
      <div className="relative w-full h-[20cqh]">
        <Art
          name="coins"
          size="min(34cqw, 18cqh)"
          className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          delay={AFTER_COUNT}
        />
      </div>
      {chips.length > 0 && <Figures items={chips} after={AFTER_COUNT + 0.3} />}
    </Beats>
  )
}

export interface YearMonthsProps {
  y: YearWrapped
}

export function YearMonths({ y }: YearMonthsProps) {
  const { key, currency } = useYearTone()
  const r = y.recap
  const max = Math.max(...r.months.map(m => m.spent), 1)
  return (
    <Beats className="justify-center gap-4">
      <Headline>
        {r.peak ? `${r.peak.label} cost the most.` : 'Your year, month by month.'}
        {r.lightest ? ` ${r.lightest.label}, the least.` : ''}
      </Headline>
      <Beat className="w-full">
        <div
          className="w-full h-[42cqh] flex items-end gap-1.5"
          role="img"
          aria-label={`Spending each month of ${r.year}`}
        >
          {r.months.map((m, i) => {
            const peak = m.month === r.peak?.month
            return (
              <div key={m.month} className="flex-1 h-full flex flex-col justify-end items-center gap-2 relative">
                {peak && (
                  <span
                    className="absolute text-12 font-semibold whitespace-nowrap"
                    style={{ color: YEAR_TEXT, bottom: `calc(${(m.spent / max) * 82}% + 30px)` }}
                  >
                    {money(m.spent, currency)}
                  </span>
                )}
                <motion.div
                  className="w-full rounded-xl origin-bottom"
                  style={{
                    height: `${Math.max(m.active ? 3 : 0, (m.spent / max) * 82)}%`,
                    background: peak ? YEAR_TEXT : key,
                    opacity: peak ? 1 : 0.45,
                  }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.5 + i * 0.05 }}
                />
                <span className="text-12 font-semibold" style={{ color: key, opacity: 0.75 }}>
                  {MONTH_NAMES[i][0]}
                </span>
              </div>
            )
          })}
        </div>
      </Beat>
      {r.peak && (
        <Body after={1.4}>
          A usual month was <T>{money(r.usualMonth, currency)}</T>.
        </Body>
      )}
    </Beats>
  )
}

export interface YearCategoriesProps {
  y: YearWrapped
}

export function YearCategories({ y }: YearCategoriesProps) {
  const { key, currency } = useYearTone()
  const r = y.recap
  const top = r.categories[0]
  const max = top?.amount || 1
  return (
    <Beats className="justify-center gap-3">
      <Headline>{top ? `${top.name} led the year.` : 'Where it went.'}</Headline>
      {r.grew && <Caption>{`${r.grew.name} grew the most, up ${r.grew.pct}% after June`}</Caption>}
      <div className="w-full mt-4 flex flex-col text-left">
        {r.categories.slice(0, 5).map((c, i) => {
          // The first row is picked out in white; the rest are in the key.
          const ink = i === 0 ? YEAR_TEXT : key
          return (
            <Beat
              key={c.name}
              className="grid items-center gap-4 py-3.5"
              style={{ gridTemplateColumns: '18px 1fr auto', ...(i ? RULE(key) : {}) }}
            >
              <span
                className="text-17 font-semibold text-center tabular-nums"
                style={{ color: ink, opacity: i === 0 ? 1 : 0.75 }}
              >
                {i + 1}
              </span>
              <span className="min-w-0">
                <span
                  className="block text-20 font-semibold tracking-tight leading-none truncate"
                  style={{ color: ink }}
                >
                  {c.name}
                </span>
                <span className="block mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <motion.span
                    className="block h-full rounded-full origin-left"
                    style={{ width: `${(c.amount / max) * 100}%`, background: ink }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.6 + i * 0.1 }}
                  />
                </span>
              </span>
              <span className="text-right">
                <span className="block text-15 font-semibold tabular-nums" style={{ color: ink }}>
                  {money(c.amount, currency)}
                </span>
                <span className="block text-12 font-semibold" style={{ color: ink, opacity: 0.7 }}>
                  {percent(c.share)}
                </span>
              </span>
            </Beat>
          )
        })}
      </div>
    </Beats>
  )
}

export interface YearBiggestProps {
  y: YearWrapped
}

export function YearBiggest({ y }: YearBiggestProps) {
  const { key, currency } = useYearTone()
  const r = y.recap
  const b = r.biggest
  return (
    <Beats className="justify-center gap-3">
      {b && (
        <>
          <Kicker>Your biggest buy</Kicker>
          <div className="relative w-full h-[28cqh]">
            <Art
              name="bag"
              size="min(46cqw, 26cqh)"
              className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              delay={0.4}
              shadow
            />
          </div>
          <Headline>
            <span className="line-clamp-2 break-words">{b.description}</span>
          </Headline>
          <Beat>
            <p className="text-56 font-semibold tracking-[-0.04em] leading-none tabular-nums" style={{ color: key }}>
              {money(b.amount, currency)}
            </p>
          </Beat>
          <Caption after={1}>{`${MONTH_NAMES[Number(b.month.slice(5)) - 1]} ${b.day}`}</Caption>
        </>
      )}
      {r.goTo && (
        <Later after={b ? 1.3 : 0.4} className="w-full mt-5 pt-5" style={RULE(key)}>
          <p className="text-17 font-medium text-pretty" style={{ color: key }}>
            Your go-to place was <T>{r.goTo.label}</T>, <T>{r.goTo.count}</T> visits.
          </p>
        </Later>
      )}
    </Beats>
  )
}
