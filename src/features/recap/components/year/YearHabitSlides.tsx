import { motion } from 'motion/react'
import { useMemo } from 'react'

import { Art } from '@/features/recap/components/Art'
import { useYearTone } from '@/features/recap/hooks/useYearTone'
import { AFTER_COUNT, RULE, dayName, money } from '@/features/recap/lib/year/yearSlideKit'
import { YEAR_TEXT } from '@/features/recap/lib/year/yearTheme'
import { plural } from '@/shared/lib/plural'

import { BadgeMarquee } from './slides/BadgeMarquee'
import { Beat, Beats, Later } from './slides/Beats'
import { Fact } from './slides/Figures'
import { NetWorthChart } from './slides/NetWorthChart'
import { Body, Caption, CountHero, Headline, Hero, Kicker, T } from './slides/Words'

import type { YearWrapped } from '@/features/recap/lib/year/yearData'

export interface YearDaysProps {
  y: YearWrapped
}

// ── The habits ────────────────────────────────────────────────────────────

export function YearDays({ y }: YearDaysProps) {
  const { key } = useYearTone()
  const r = y.recap
  // One dot a day from the first logged: lit for a day with anything in it.
  const ratio = r.trackedDays > 0 ? r.daysLogged / r.trackedDays : 0
  const dots = Math.min(r.trackedDays, 364)
  const lit = Math.round(dots * ratio)
  return (
    <Beats className="justify-center gap-3">
      <Kicker>This year you logged on</Kicker>
      <CountHero to={r.daysLogged} format={v => String(Math.round(v))} />
      <Body after={AFTER_COUNT}>
        days out of <T>{r.trackedDays}</T>.
      </Body>
      <Later after={AFTER_COUNT} className="w-full mt-2">
        <div
          className="grid gap-[3px] w-full"
          style={{ gridTemplateColumns: 'repeat(26, minmax(0, 1fr))' }}
          aria-hidden="true"
        >
          {Array.from({ length: dots }, (_, i) => (
            <motion.span
              key={i}
              className="aspect-square rounded-full"
              style={{ background: key, opacity: i < lit ? 1 : 0.15 }}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.3, delay: AFTER_COUNT + (i / dots) * 0.9 }}
            />
          ))}
        </div>
      </Later>
      <div className="w-full mt-4 flex flex-col gap-3">
        {r.longestNoSpend && (
          <Fact
            after={AFTER_COUNT + 0.9}
            value={plural(r.longestNoSpend.days, 'day')}
            label="Longest run without spending"
            note={`${dayName(r.longestNoSpend.from)} to ${dayName(r.longestNoSpend.to)}`}
          />
        )}
        {r.busiestDay && (
          <Fact
            after={AFTER_COUNT + 1.1}
            value={dayName(r.busiestDay.date)}
            label="Your busiest day"
            note={`${r.busiestDay.count} ${r.busiestDay.count === 1 ? 'buy' : 'buys'}`}
          />
        )}
      </div>
    </Beats>
  )
}

export interface YearBudgetsProps {
  y: YearWrapped
}

export function YearBudgets({ y }: YearBudgetsProps) {
  const { key, ink } = useYearTone()
  const r = y.recap
  const b = r.budgets
  if (!b) return null
  const over = r.months.filter(m => m.onBudget === false).map(m => m.label)
  return (
    <Beats className="justify-center gap-4">
      <Headline>{`${b.onBudget} of ${b.tracked} months stayed on budget.`}</Headline>
      <Beat className="w-full mt-2 grid grid-cols-4 gap-2">
        {r.months.map(m => (
          <span
            key={m.month}
            className="h-12 rounded-2xl flex items-center justify-center text-15 font-semibold"
            style={
              m.onBudget === true
                ? { background: key, color: ink }
                : m.onBudget === false
                  ? { boxShadow: `inset 0 0 0 1.5px ${key}`, color: key }
                  : { color: key, opacity: 0.3 }
            }
            aria-label={`${m.label}: ${m.onBudget === true ? 'on track' : m.onBudget === false ? 'went over' : m.month === r.running ? 'not over yet' : 'no budgets yet'}`}
          >
            {m.label.slice(0, 3)}
          </span>
        ))}
      </Beat>
      {over.length > 0 && (
        <Caption after={1}>
          {over.length === 1
            ? `${over[0]} went over`
            : over.length <= 3
              ? `${over.slice(0, -1).join(', ')} and ${over[over.length - 1]} went over`
              : `${over.length} months went over`}
        </Caption>
      )}
    </Beats>
  )
}

export interface YearNetWorthProps {
  y: YearWrapped
}

export function YearNetWorth({ y }: YearNetWorthProps) {
  const { key, currency } = useYearTone()
  const nw = y.recap.netWorth
  if (!nw) return null
  const up = nw.change >= 0
  const pts = [
    nw.start,
    ...y.recap.months.filter(m => m.active && m.netWorthEnd != null).map(m => m.netWorthEnd as number),
  ]
  const lo = Math.min(...pts),
    hi = Math.max(...pts),
    span = hi - lo || 1
  // The line keeps to the chart's top 10-55%; below it the fill runs to the screen's foot.
  const xy = pts.map((v, i) => [(i / Math.max(1, pts.length - 1)) * 100, 55 - ((v - lo) / span) * 45])
  const path = xy.map(([x, yy], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${yy.toFixed(2)}`).join(' ')
  const end = xy[xy.length - 1]
  return (
    <Beats className="justify-start gap-3 pt-[17cqh]">
      <Kicker>{`Your net worth ${up ? 'grew' : 'fell'}`}</Kicker>
      <Hero text={nw.pct != null ? `${up ? '+' : '−'}${Math.abs(nw.pct)}%` : money(Math.abs(nw.change), currency)} />
      <Body after={0.9}>
        From <T>{money(nw.start, currency)}</T> to <T>{money(nw.end, currency)}</T>. Up in <T>{nw.monthsUp}</T>
        {' of '}
        {plural(y.recap.activeMonths, 'month')}.
      </Body>
      <NetWorthChart path={path} end={end} label={money(nw.end, currency)} color={key} />
    </Beats>
  )
}

export interface YearBadgesProps {
  y: YearWrapped
}

export function YearBadges({ y }: YearBadgesProps) {
  const { key, hue } = useYearTone()
  const r = y.recap
  // A badge can be earned in more than one month: count each kind once, most earned first.
  const kinds = useMemo(() => {
    const tally: Map<string, { key: string; name: string; n: number }> = new Map()
    for (const b of r.badges) tally.set(b.key, { ...b, n: (tally.get(b.key)?.n ?? 0) + 1 })
    return [...tally.values()].sort((a, b) => b.n - a.n)
  }, [r.badges])
  const top = kinds.slice(0, 3)
  return (
    // Laid along the rows' slant: the line high on the left, the list low on the right.
    <Beats className="justify-start items-stretch gap-3 pt-[8cqh]">
      <Beat>
        <p
          className="text-34 font-semibold leading-[1.08] tracking-tighter text-left max-w-[90%]"
          style={{ color: key }}
        >{`You earned ${r.badges.length} ${r.badges.length === 1 ? 'badge' : 'badges'}.`}</p>
      </Beat>
      {/* The rows take a band of their own, so the list below stays on the
          dark middle, above the field's heat at the foot. */}
      <div className="relative h-[30cqh] shrink-0 -mx-6">
        <BadgeMarquee kinds={kinds} hue={hue} />
      </div>
      {/* Then which ones came most, under the moving rows. */}
      <Later after={2.2} className="w-[78%] self-end">
        {top.map((b, i) => (
          <div key={b.key} className="flex items-baseline justify-between gap-4 py-3" style={i ? RULE(key) : {}}>
            <span
              className="text-20 font-semibold tracking-tight text-left truncate"
              style={{ color: i === 0 ? YEAR_TEXT : key }}
            >
              {b.name}
            </span>
            <span className="text-15 font-medium tabular-nums whitespace-nowrap" style={{ color: key, opacity: 0.8 }}>
              {b.n === 1 ? 'once' : `${b.n} times`}
            </span>
          </div>
        ))}
      </Later>
    </Beats>
  )
}

export interface YearPersonalitySlideProps {
  y: YearWrapped
}

// ── Who you were ──────────────────────────────────────────────────────────

/**
 * The reveal, told in three beats: the line, then the glass art on its own
 * (no card behind it), then the name and what it means.
 */
export function YearPersonalitySlide({ y }: YearPersonalitySlideProps) {
  const { key } = useYearTone()
  const r = y.recap
  const p = y.personality
  return (
    <Beats className="justify-center gap-4">
      <Kicker>Your money personality is</Kicker>
      <div className="relative w-full h-[32cqh]">
        <Art
          name={p.top.art}
          size="min(56cqw, 30cqh)"
          className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          delay={0.7}
          shadow
        />
      </div>
      <Later after={1.5} className="flex flex-col items-center gap-2">
        <p className="text-44 font-semibold leading-[1] tracking-[-0.03em]" style={{ color: key }}>
          {p.top.name}
        </p>
        <p className="text-17 leading-snug max-w-[320px] font-medium text-pretty" style={{ color: key }}>
          {p.top.line}
        </p>
        {p.runnerUp && (
          <p
            className="text-13 font-semibold text-pretty"
            style={{ color: key, opacity: 0.75 }}
          >{`A close second: ${p.runnerUp.name}`}</p>
        )}
      </Later>
      <span className="sr-only">{`In ${r.year}`}</span>
    </Beats>
  )
}

export interface YearLineSlideProps {
  y: YearWrapped
}

/** The one sentence about this year that no other slide says, and the figures behind it. */
export function YearLineSlide({ y }: YearLineSlideProps) {
  if (!y.line) return null
  return (
    <Beats className="justify-center gap-4">
      <Headline>
        <span className="break-words tabular-nums">{y.line.text}</span>
      </Headline>
      <Caption after={1}>{y.line.sub}</Caption>
    </Beats>
  )
}
