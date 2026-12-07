import { AnimatePresence, LayoutGroup, animate, motion } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'

import { achievementArt } from '@/features/achievements/lib/achievements'
import { Art } from '@/features/recap/components/Art'
import { useSlide } from '@/features/recap/components/Parts'
import { MONTH_NAMES } from '@/features/recap/lib/recap'
import { percent } from '@/features/recap/lib/recapCopy'
import { YEAR_GROUND, YEAR_TEXT } from '@/features/recap/lib/year/yearTheme'
import { useReduceMotion } from '@/shared/hooks/useReduceMotion'
import { glassBadgeSvg, svgUrl } from '@/shared/lib/glass'
import { fmt } from '@/shared/lib/money/money'

import type { YearWrapped } from '@/features/recap/lib/year/yearData'
import type { YearTone } from '@/features/recap/lib/year/yearTheme'
import type { ReactNode, CSSProperties } from 'react'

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
 */

const EASE_OUT: [number, number, number, number] = [0.3, 0.95, 0.85, 1]
// Slow off the mark, quick through the middle, settling on the last number.
const EASE_COUNT: [number, number, number, number] = [0.83, 0, 0.17, 1]
const COUNT_S = 1.95
const COUNT_DELAY = 0.35
// When the words under a counted figure come in: near the count's end.
const AFTER_COUNT = COUNT_DELAY + COUNT_S * 0.73

/** A year is read in whole pesos: "₱68,554", never "₱68,554.00". */
const money = (v: number, code: string) => fmt(Math.round(v), code).replace(/[.,]00$/, '')

/** The slide's key colour and what goes with it. */
function useTone() {
  const { tone, currency, pal } = useSlide()
  const t = tone as YearTone
  return { key: t.key ?? YEAR_TEXT, ink: t.ink ?? YEAR_GROUND, currency, hue: pal.accent }
}

/** The big number's size: as large as fits a phone. */
function heroSize(text: string) {
  const n = String(text).length
  return n <= 4 ? 'text-112' : n <= 7 ? 'text-88' : n <= 9 ? 'text-64' : 'text-56'
}

/** "March 14" from "2026-03-14". */
function dayName(day: string) {
  const [, m, d] = day.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${d}`
}

// ── Beats ─────────────────────────────────────────────────────────────────

/* Reduce motion turns all of this into a plain appearance (MotionConfig in
   StoryShell). */
const RISE = {
  hidden: { opacity: 0, y: 40, filter: 'blur(6px)' },
  shown: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.65, ease: EASE_OUT } },
}

interface BeatsProps {
  children: ReactNode
  className?: string
}

function Beats({ children, className = '' }: BeatsProps) {
  return (
    <motion.div
      className={`relative h-full flex flex-col items-center text-center px-6 ${className}`}
      initial="hidden"
      animate="shown"
      variants={{ shown: { transition: { staggerChildren: 0.1, delayChildren: 0.2 } } }}
    >
      {children}
    </motion.div>
  )
}

interface BeatProps {
  children: ReactNode
  className?: string
  style?: CSSProperties
}

/** One line, rising in its turn. */
function Beat({ children, className = '', style }: BeatProps) {
  return <motion.div className={className} style={style} variants={RISE}>{children}</motion.div>
}

interface LaterProps {
  children: ReactNode
  after?: number
  className?: string
  style?: CSSProperties
}

/**
 * Words that fade in on their own, `after` seconds in: what a figure means,
 * once the figure is there.
 */
function Later({ children, after = 0.75, className = '', style }: LaterProps) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.77, ease: 'linear', delay: after }}
    >
      {children}
    </motion.div>
  )
}

interface KickerProps {
  children: ReactNode
}

/** A short line over what follows. */
function Kicker({ children }: KickerProps) {
  const { key } = useTone()
  return <Beat><p className="text-22 font-semibold tracking-tight" style={{ color: key }}>{children}</p></Beat>
}

interface HeadlineProps {
  children: ReactNode
}

/** The slide's sentence: one size on every slide. */
function Headline({ children }: HeadlineProps) {
  const { key } = useTone()
  return <Beat><p className="text-34 font-semibold leading-[1.08] tracking-tighter text-balance" style={{ color: key }}>{children}</p></Beat>
}

interface HeroProps {
  text: string
}

/** A big figure that stands still. */
function Hero({ text }: HeroProps) {
  const { key } = useTone()
  return (
    <Beat>
      <p className={`${heroSize(text)} font-semibold leading-[0.9] tracking-[-0.05em] tabular-nums`} style={{ color: key }}>{text}</p>
    </Beat>
  )
}

interface CountHeroProps {
  to: number
  format: (v: number) => string
}

/**
 * The slide's one big number, counting up from zero in whole steps. The
 * slide's time waits for it (StoryShell's wait). Reduce motion shows the
 * number as it ends.
 */
function CountHero({ to, format }: CountHeroProps) {
  const { key } = useTone()
  const { wait } = useSlide()
  const reduce = useReduceMotion()
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduce) { el.textContent = format(to); return }
    wait?.(true)
    const c = animate(0, to, {
      duration: COUNT_S, delay: COUNT_DELAY, ease: EASE_COUNT,
      onUpdate: (v) => { el.textContent = format(v) },
      onComplete: () => wait?.(false),
    })
    return () => { c.stop(); wait?.(false) }
    // The count runs once per figure; format and wait are made afresh each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, reduce])
  const end = format(to)
  return (
    <Beat>
      <p ref={ref} className={`${heroSize(end)} font-semibold leading-[0.9] tracking-[-0.05em] tabular-nums`} style={{ color: key }} aria-label={end}>
        {format(reduce ? to : 0)}
      </p>
    </Beat>
  )
}

interface BodyProps {
  children: ReactNode
  after?: number
}

/** Words. */
function Body({ children, after }: BodyProps) {
  const { key } = useTone()
  const p = <p className="text-17 leading-snug max-w-[320px] font-medium text-pretty" style={{ color: key }}>{children}</p>
  return after != null ? <Later after={after}>{p}</Later> : <Beat>{p}</Beat>
}

interface TProps {
  children: ReactNode
}

/** A figure inside words, heavier. */
function T({ children }: TProps) {
  return <b className="font-semibold">{children}</b>
}

interface CaptionProps {
  children: ReactNode
  after?: number
}

/** A small, quieter line. */
function Caption({ children, after }: CaptionProps) {
  const { key } = useTone()
  const p = <p className="text-13 font-semibold text-pretty" style={{ color: key, opacity: 0.75 }}>{children}</p>
  return after != null ? <Later after={after}>{p}</Later> : <Beat>{p}</Beat>
}

interface FiguresProps {
  items: Array<{ value: string; label: string}>
  after?: number
}

/** Figures side by side, figure over label, with nothing round them. */
function Figures({ items, after }: FiguresProps) {
  const { key } = useTone()
  const row = (
    <div className="w-full grid gap-4" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(c => (
        <span key={c.label} className="flex flex-col items-center gap-1.5" style={{ color: key }}>
          <b className="text-28 font-semibold tracking-tight tabular-nums leading-none">{c.value}</b>
          <span className="text-13 font-medium leading-tight" style={{ opacity: 0.75 }}>{c.label}</span>
        </span>
      ))}
    </div>
  )
  return after != null ? <Later after={after} className="w-full">{row}</Later> : <Beat className="w-full">{row}</Beat>
}

/** The hairline between a list's rows: the key, faint. */
const RULE = (key: string) => ({ borderTop: `1px solid ${key}33` })

interface FactProps {
  value: string
  label: string
  note?: string
  after?: number
}

/** Big figure beside what it means. */
function Fact({ value, label, note, after }: FactProps) {
  const { key } = useTone()
  const row = (
    <div className="w-full grid items-center gap-3 text-left" style={{ gridTemplateColumns: '46% 1fr' }}>
      <b className={`${value.length > 7 ? 'text-28' : 'text-34'} font-semibold tracking-tight leading-none text-right tabular-nums whitespace-nowrap`} style={{ color: key }}>{value}</b>
      <span className="text-15 leading-snug font-medium" style={{ color: key }}>
        {label}
        {note && <em className="block not-italic text-12 mt-0.5" style={{ opacity: 0.7 }}>{note}</em>}
      </span>
    </div>
  )
  return after != null ? <Later after={after} className="w-full">{row}</Later> : <Beat className="w-full">{row}</Beat>
}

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
  const { key } = useTone()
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
        <Art name="gift" size="min(46cqw, 26cqh)" className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" delay={0.5} shadow />
      </div>
      <Hero text={String(r.year)} />
      <Body after={1.1}><T>{r.transactionCount.toLocaleString('en-US')}</T> transactions across <T>{r.activeMonths}</T> {r.activeMonths === 1 ? 'month' : 'months'}{since}.</Body>
    </Beats>
  )
}

export interface YearSpentProps {
  y: YearWrapped
}

// ── The money ─────────────────────────────────────────────────────────────

export function YearSpent({ y }: YearSpentProps) {
  const { currency } = useTone()
  const r = y.recap
  const perDay = r.trackedDays > 0 ? Math.max(0, r.spent) / r.trackedDays : 0
  const chips = r.income > 0
    ? [{ value: money(r.income, currency), label: 'came in' }, { value: money(Math.max(0, r.net), currency), label: 'you kept' }]
    : []
  return (
    <Beats className="justify-center gap-3">
      <Kicker>This year you spent</Kicker>
      <CountHero to={Math.max(0, r.spent)} format={(v) => money(v, currency)} />
      <Body after={AFTER_COUNT}>About <T>{money(perDay, currency)}</T> a day, <T>{money(r.spent / Math.max(1, r.activeMonths), currency)}</T> a month.</Body>
      <div className="relative w-full h-[20cqh]">
        <Art name="coins" size="min(34cqw, 18cqh)" className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" delay={AFTER_COUNT} />
      </div>
      {chips.length > 0 && <Figures items={chips} after={AFTER_COUNT + 0.3} />}
    </Beats>
  )
}

export interface YearMonthsProps {
  y: YearWrapped
}

export function YearMonths({ y }: YearMonthsProps) {
  const { key, currency } = useTone()
  const r = y.recap
  const max = Math.max(...r.months.map(m => m.spent), 1)
  return (
    <Beats className="justify-center gap-4">
      <Headline>{r.peak ? `${r.peak.label} cost the most.` : 'Your year, month by month.'}{r.lightest ? ` ${r.lightest.label}, the least.` : ''}</Headline>
      <Beat className="w-full">
        <div className="w-full h-[42cqh] flex items-end gap-1.5" role="img" aria-label={`Spending each month of ${r.year}`}>
          {r.months.map((m, i) => {
            const peak = m.month === r.peak?.month
            return (
              <div key={m.month} className="flex-1 h-full flex flex-col justify-end items-center gap-2 relative">
                {peak && <span className="absolute text-12 font-semibold whitespace-nowrap" style={{ color: YEAR_TEXT, bottom: `calc(${(m.spent / max) * 82}% + 30px)` }}>{money(m.spent, currency)}</span>}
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
                <span className="text-12 font-semibold" style={{ color: key, opacity: 0.75 }}>{MONTH_NAMES[i][0]}</span>
              </div>
            )
          })}
        </div>
      </Beat>
      {r.peak && <Body after={1.4}>A usual month was <T>{money(r.usualMonth, currency)}</T>.</Body>}
    </Beats>
  )
}

export interface YearCategoriesProps {
  y: YearWrapped
}

export function YearCategories({ y }: YearCategoriesProps) {
  const { key, currency } = useTone()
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
            <Beat key={c.name} className="grid items-center gap-4 py-3.5" style={{ gridTemplateColumns: '18px 1fr auto', ...(i ? RULE(key) : {}) }}>
              <span className="text-17 font-semibold text-center tabular-nums" style={{ color: ink, opacity: i === 0 ? 1 : 0.75 }}>{i + 1}</span>
              <span className="min-w-0">
                <span className="block text-20 font-semibold tracking-tight leading-none truncate" style={{ color: ink }}>{c.name}</span>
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
                <span className="block text-15 font-semibold tabular-nums" style={{ color: ink }}>{money(c.amount, currency)}</span>
                <span className="block text-12 font-semibold" style={{ color: ink, opacity: 0.7 }}>{percent(c.share)}</span>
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
  const { key, currency } = useTone()
  const r = y.recap
  const b = r.biggest
  return (
    <Beats className="justify-center gap-3">
      {b && (
        <>
          <Kicker>Your biggest buy</Kicker>
          <div className="relative w-full h-[28cqh]">
            <Art name="bag" size="min(46cqw, 26cqh)" className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" delay={0.4} shadow />
          </div>
          <Headline><span className="line-clamp-2 break-words">{b.description}</span></Headline>
          <Beat><p className="text-56 font-semibold tracking-[-0.04em] leading-none tabular-nums" style={{ color: key }}>{money(b.amount, currency)}</p></Beat>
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

export interface YearDaysProps {
  y: YearWrapped
}

// ── The habits ────────────────────────────────────────────────────────────

export function YearDays({ y }: YearDaysProps) {
  const { key } = useTone()
  const r = y.recap
  // One dot a day from the first logged: lit for a day with anything in it.
  const ratio = r.trackedDays > 0 ? r.daysLogged / r.trackedDays : 0
  const dots = Math.min(r.trackedDays, 364)
  const lit = Math.round(dots * ratio)
  return (
    <Beats className="justify-center gap-3">
      <Kicker>This year you logged on</Kicker>
      <CountHero to={r.daysLogged} format={(v) => String(Math.round(v))} />
      <Body after={AFTER_COUNT}>days out of <T>{r.trackedDays}</T>.</Body>
      <Later after={AFTER_COUNT} className="w-full mt-2">
        <div className="grid gap-[3px] w-full" style={{ gridTemplateColumns: 'repeat(26, minmax(0, 1fr))' }} aria-hidden="true">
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
        {r.longestNoSpend && <Fact after={AFTER_COUNT + 0.9} value={`${r.longestNoSpend.days} days`} label="Longest run without spending" note={`${dayName(r.longestNoSpend.from)} to ${dayName(r.longestNoSpend.to)}`} />}
        {r.busiestDay && <Fact after={AFTER_COUNT + 1.1} value={dayName(r.busiestDay.date)} label="Your busiest day" note={`${r.busiestDay.count} ${r.busiestDay.count === 1 ? 'buy' : 'buys'}`} />}
      </div>
    </Beats>
  )
}

export interface YearBudgetsProps {
  y: YearWrapped
}

export function YearBudgets({ y }: YearBudgetsProps) {
  const { key, ink } = useTone()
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
            style={m.onBudget === true
              ? { background: key, color: ink }
              : m.onBudget === false
                ? { boxShadow: `inset 0 0 0 1.5px ${key}`, color: key }
                : { color: key, opacity: 0.3 }}
            aria-label={`${m.label}: ${m.onBudget === true ? 'on track' : m.onBudget === false ? 'went over' : 'no budgets yet'}`}
          >
            {m.label.slice(0, 3)}
          </span>
        ))}
      </Beat>
      {over.length > 0 && (
        <Caption after={1}>{over.length === 1 ? `${over[0]} went over`
          : over.length <= 3 ? `${over.slice(0, -1).join(', ')} and ${over[over.length - 1]} went over`
            : `${over.length} months went over`}</Caption>
      )}
    </Beats>
  )
}

export interface YearNetWorthProps {
  y: YearWrapped
}

export function YearNetWorth({ y }: YearNetWorthProps) {
  const { key, currency } = useTone()
  const nw = y.recap.netWorth
  if (!nw) return null
  const up = nw.change >= 0
  const pts = [nw.start, ...y.recap.months.filter(m => m.active && m.netWorthEnd != null).map(m => (m.netWorthEnd as number))]
  const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1
  // The line keeps to the chart's top 10-55%; below it the fill runs to the screen's foot.
  const xy = pts.map((v, i) => [(i / Math.max(1, pts.length - 1)) * 100, 55 - ((v - lo) / span) * 45])
  const path = xy.map(([x, yy], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${yy.toFixed(2)}`).join(' ')
  const end = xy[xy.length - 1]
  return (
    <Beats className="justify-start gap-3 pt-[17cqh]">
      <Kicker>{`Your net worth ${up ? 'grew' : 'fell'}`}</Kicker>
      <Hero text={nw.pct != null ? `${up ? '+' : '−'}${Math.abs(nw.pct)}%` : money(Math.abs(nw.change), currency)} />
      <Body after={0.9}>From <T>{money(nw.start, currency)}</T> to <T>{money(nw.end, currency)}</T>. Up in <T>{nw.monthsUp}</T> of {y.recap.activeMonths} months.</Body>
      <NetWorthChart path={path} end={end} label={money(nw.end, currency)} color={key} />
    </Beats>
  )
}

interface NetWorthChartProps {
  path: string
  end: number[]
  label: string
  color: string
}

/**
 * The year's net worth as a landscape across the screen's lower half: edge
 * to edge and down to the screen's foot, under the share button. Drawn in
 * from the left. The fill fades from the key into the ground, so the field
 * behind it is hidden low down and the line is the one thing that reads.
 */
function NetWorthChart({ path, end, label, color }: NetWorthChartProps) {
  const id = useId().replace(/:/g, '')
  return (
    <div
      className="absolute inset-x-0 pointer-events-none"
      // From the middle of the slide past the stage's foot, to the screen's bottom edge.
      style={{ top: '48%', bottom: 'calc(-1 * (max(16px, env(safe-area-inset-bottom)) + 64px))' }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.42" />
            <stop offset="0.4" stopColor={color} stopOpacity="0.16" />
            {/* Clear by the foot, so the field shows through rather than a dark band. */}
            <stop offset="0.85" stopColor={color} stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${id}-in`}>
            <motion.rect x="0" y="-10" height="120" initial={{ width: 0 }} animate={{ width: 100 }} transition={{ duration: 1.8, ease: EASE_COUNT, delay: 0.9 }} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-in)`}>
          <path d={`${path} L100 100 L0 100 Z`} fill={`url(#${id}-fill)`} />
          <path d={path} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      <motion.span
        className="absolute -translate-x-1/2 -translate-y-[170%] text-17 font-semibold whitespace-nowrap"
        style={{ left: `${Math.min(84, Math.max(16, end[0]))}%`, top: `${end[1]}%`, color: YEAR_TEXT }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.7 }}
      >
        {label}
      </motion.span>
    </div>
  )
}

export interface YearBadgesProps {
  y: YearWrapped
}

export function YearBadges({ y }: YearBadgesProps) {
  const { key, hue } = useTone()
  const r = y.recap
  // A badge can be earned in more than one month: count each kind once, most earned first.
  const kinds = useMemo(() => {
    const tally: Map<string, { key: string; name: string; n: number}> = new Map()
    for (const b of r.badges) tally.set(b.key, { ...b, n: (tally.get(b.key)?.n ?? 0) + 1 })
    return [...tally.values()].sort((a, b) => b.n - a.n)
  }, [r.badges])
  const top = kinds.slice(0, 3)
  return (
    // Laid along the rows' slant: the line high on the left, the list low on the right.
    <Beats className="justify-start items-stretch gap-3 pt-[8cqh]">
      <Beat><p className="text-34 font-semibold leading-[1.08] tracking-tighter text-left max-w-[90%]" style={{ color: key }}>{`You earned ${r.badges.length} ${r.badges.length === 1 ? 'badge' : 'badges'}.`}</p></Beat>
      {/* The rows take a band of their own, so the list below stays on the
          dark middle, above the field's heat at the foot. */}
      <div className="relative h-[30cqh] shrink-0 -mx-6">
        <BadgeMarquee kinds={kinds} hue={hue} />
      </div>
      {/* Then which ones came most, under the moving rows. */}
      <Later after={2.2} className="w-[78%] self-end">
        {top.map((b, i) => (
          <div key={b.key} className="flex items-baseline justify-between gap-4 py-3" style={i ? RULE(key) : {}}>
            <span className="text-20 font-semibold tracking-tight text-left truncate" style={{ color: i === 0 ? YEAR_TEXT : key }}>{b.name}</span>
            <span className="text-15 font-medium tabular-nums whitespace-nowrap" style={{ color: key, opacity: 0.8 }}>{b.n === 1 ? 'once' : `${b.n} times`}</span>
          </div>
        ))}
      </Later>
    </Beats>
  )
}

// The rows' wrapper is 180% of the screen wide: this fades each row out at the screen's own edges.
const FEATHER = 'linear-gradient(90deg, transparent 18%, black 34%, black 66%, transparent 82%)'

interface BadgeMarqueeProps {
  kinds: Array<{ key: string; name: string}>
  hue: string
}

/**
 * Every kind of badge earned, on three rows that slide past each other at the
 * field's own slant: the year's collection, all at once. Held still with
 * Reduce motion.
 */
function BadgeMarquee({ kinds, hue }: BadgeMarqueeProps) {
  const reduce = useReduceMotion()
  // Each badge drawn once, as a picture every copy in the rows shares: tens of
  // live glass drawings made the rows stutter with many badges.
  const arts = useMemo(() => kinds.flatMap(k => {
    const a = achievementArt(k.key)
    return a ? [{ key: k.key, src: svgUrl(glassBadgeSvg({ glyph: a.glyph, hue, shape: a.shape, shadow: true, id: 'gb' })) }] : []
  }), [kinds, hue])
  if (!arts.length) return null
  // Three rows, each starting a different badge along, so no two line up.
  const rows = [0, 1, 2].map(r => arts.map((_, i) => arts[(i + r) % arts.length]))
  return (
    <motion.div
      className="absolute left-[-40%] right-[-40%] top-[46%] -translate-y-1/2 flex flex-col gap-1 pointer-events-none"
      style={{ rotate: -8 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.9, ease: 'linear', delay: 0.6 }}
      aria-hidden="true"
    >
      {rows.map((row, r) => {
        // Enough badges in one pass to run past the screen's edge, then the
        // pass twice, so sliding by exactly one pass loops without a seam.
        const pass = []
        while (pass.length < 10) pass.push(...row)
        const from = r % 2 ? '-50%' : '0%'
        const to = r % 2 ? '0%' : '-50%'
        return (
          // Feathered at both ends, so a row fades in and out rather than cut off.
          <div key={r} className="flex" style={{ maskImage: FEATHER, WebkitMaskImage: FEATHER }}>
            <motion.div
              className="flex w-max shrink-0 will-change-transform"
              initial={{ x: from }}
              animate={reduce ? { x: from } : { x: [from, to] }}
              transition={{ duration: pass.length * 2.4, ease: 'linear', repeat: Infinity }}
            >
              {[...pass, ...pass].map((b, i) => (
                <img key={i} src={b.src} alt="" width={72} height={72} draggable={false} decoding="async" className="mx-1 shrink-0 select-none" />
              ))}
            </motion.div>
          </div>
        )
      })}
    </motion.div>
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
  const { key } = useTone()
  const r = y.recap
  const p = y.personality
  return (
    <Beats className="justify-center gap-4">
      <Kicker>Your money personality is</Kicker>
      <div className="relative w-full h-[32cqh]">
        <Art name={p.top.art} size="min(56cqw, 30cqh)" className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" delay={0.7} shadow />
      </div>
      <Later after={1.5} className="flex flex-col items-center gap-2">
        <p className="text-44 font-semibold leading-[1] tracking-[-0.03em]" style={{ color: key }}>{p.top.name}</p>
        <p className="text-17 leading-snug max-w-[320px] font-medium text-pretty" style={{ color: key }}>{p.top.line}</p>
        {p.runnerUp && <p className="text-13 font-semibold text-pretty" style={{ color: key, opacity: 0.75 }}>{`A close second: ${p.runnerUp.name}`}</p>}
      </Later>
      <span className="sr-only">{`In ${r.year}`}</span>
    </Beats>
  )
}

export interface YearPlanSlideProps {
  y: YearWrapped
  taken: boolean
  onUse: () => void
}

export function YearPlanSlide({ y, taken, onUse }: YearPlanSlideProps) {
  const { key, ink } = useTone()
  const { wait } = useSlide()
  const reduce = useReduceMotion()
  const next = y.recap.year + 1
  const moves = y.plan
  const end = moves.length + 1
  // The scene in steps: 0 the year on its own, 1..n each move on its own,
  // then the whole plan as a list. The slide's time waits for the steps.
  const [step, setStep] = useState(reduce ? end : 0)
  useEffect(() => {
    if (reduce || step >= end) { wait?.(false); return }
    wait?.(true)
    const t = setTimeout(() => setStep(s => s + 1), step === 0 ? 1800 : 2100)
    return () => clearTimeout(t)
    // wait is made afresh each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, end, reduce])
  useEffect(() => () => wait?.(false), []) // eslint-disable-line react-hooks/exhaustive-deps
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
      <motion.span layoutId="plan-for" transition={MORPH} className="inline-block">Your game plan for</motion.span>
      <motion.span layoutId="plan-year" transition={MORPH} className="inline-block tabular-nums">{next}</motion.span>
    </p>
  )

  return (
    <LayoutGroup>
      <div className="relative h-full flex flex-col items-center text-center px-6 pt-[24cqh]">
        {/* The year, big in the middle, then up into the title. */}
        {step === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6">
            <motion.p layoutId="plan-for" transition={MORPH} initial={RISE.hidden} animate={RISE.shown}
              className="text-22 font-semibold tracking-tight" style={{ color: key }}>Your game plan for</motion.p>
            <motion.p layoutId="plan-year" transition={MORPH} initial={RISE.hidden} animate={{ ...RISE.shown, transition: { ...RISE.shown.transition, delay: 0.15 } }}
              className="text-112 font-semibold leading-[0.9] tracking-[-0.05em] tabular-nums" style={{ color: key }}>{next}</motion.p>
          </div>
        ) : step < end && title(false)}

        {/* Each move on its own: its picture, then what to do. */}
        <AnimatePresence mode="wait">
          {move && (
            <motion.div
              key={move.kind}
              className="absolute inset-x-6 top-[29%] flex flex-col items-center gap-4"
              initial={{ opacity: 0, y: 36, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease: EASE_OUT, delay: step === 1 ? 0.5 : 0 } }}
              exit={{ opacity: 0, y: -28, filter: 'blur(8px)', transition: { duration: 0.4, ease: 'easeIn' } }}
            >
              <div className="relative w-full h-[26cqh]">
                <Art name={move.art} size="min(44cqw, 24cqh)" className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" shadow />
              </div>
              <p className="text-15 font-medium tabular-nums" style={{ color: key, opacity: 0.75 }}>{`Move ${step} of ${moves.length}`}</p>
              <p className="text-34 font-semibold leading-[1.08] tracking-tighter text-balance" style={{ color: key }}>{move.title}</p>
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
                <Beat key={m.kind} className="grid items-baseline gap-4 py-4" style={{ gridTemplateColumns: '18px 1fr', ...(i ? RULE(key) : {}) }}>
                  <span className="text-15 font-medium text-center tabular-nums" style={{ color: key, opacity: 0.7 }}>{i + 1}</span>
                  <span className="text-20 font-semibold tracking-tight leading-snug" style={{ color: key }}>{m.title}</span>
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
                {taken ? 'See your plan' : 'Use this plan'}
              </button>
            </Beat>
          </motion.div>
        )}
      </div>
    </LayoutGroup>
  )
}

export interface YearCardsSlideProps {
  cards: Array<{ id: string; name: string; render: () => Promise<Blob> }>
  picked: number
  onPick: (i: number) => void
}

// ── The close ─────────────────────────────────────────────────────────────

/**
 * The last slide: the cards to share, side by side, the one in the middle
 * picked. Swipe between them, or tap one; Share sends the picked one.
 */
export function YearCardsSlide({ cards, picked, onPick }: YearCardsSlideProps) {
  const { ink } = useTone()
  const { share } = useSlide()
  const [urls, setUrls] = useState<Record<string, string>>({})
  const rail = useRef<HTMLDivElement>(null)

  // Each card drawn once, as the picture that will be shared.
  useEffect(() => {
    let alive = true
    const made: string[] = []
    for (const c of cards) {
      c.render().then((blob) => {
        const url = URL.createObjectURL(blob)
        made.push(url)
        if (alive) setUrls(s => ({ ...s, [c.id]: url }))
      }).catch(() => { /* the slot stays an empty card */ })
    }
    return () => { alive = false; made.forEach(u => URL.revokeObjectURL(u)) }
  }, [cards])

  const step = () => {
    const el = rail.current
    const first = (el?.firstElementChild ?? null) as HTMLElement | null
    return first ? first.offsetWidth + 16 : 1
  }
  const go = (i: number) => rail.current?.scrollTo({ left: i * step(), behavior: 'smooth' })

  return (
    <Beats className="justify-center gap-4">
      <Headline>Share your year</Headline>
      <Beat className="w-[calc(100%+3rem)] -mx-6">
        <div
          ref={rail}
          data-interactive
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ touchAction: 'pan-x', paddingInline: 'calc(50% - min(25cqw, 15cqh))' }}
          onScroll={(e) => {
            const i = Math.round(e.currentTarget.scrollLeft / step())
            if (i !== picked && i >= 0 && i < cards.length) onPick(i)
          }}
        >
          {cards.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => go(i)}
              aria-label={c.name}
              aria-current={i === picked ? 'true' : undefined}
              className="snap-center shrink-0 rounded-[12px] overflow-hidden bg-white/[0.06] transition-[opacity,transform] duration-300"
              style={{ width: 'min(50cqw, 30cqh)', aspectRatio: '9 / 16', opacity: i === picked ? 1 : 0.55, transform: `scale(${i === picked ? 1 : 0.94})` }}
            >
              {urls[c.id] && <img src={urls[c.id]} alt="" className="w-full h-full object-cover" draggable={false} />}
            </button>
          ))}
        </div>
      </Beat>
      <Beat>
        <button
          type="button"
          data-interactive
          onClick={() => share?.()}
          className="h-12 px-7 rounded-full bg-white hover:bg-white/90 text-16 font-semibold press"
          style={{ color: ink }}
        >
          Share this card
        </button>
      </Beat>
      <span className="sr-only">{cards[picked]?.name}</span>
    </Beats>
  )
}
