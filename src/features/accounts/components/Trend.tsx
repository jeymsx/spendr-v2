import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

import { TREND_RANGES } from '@/features/insights/lib/trend'
import { useChartMotion } from '@/shared/hooks/useChartMotion'
import { fmt } from '@/shared/lib/money/money'
import { QUIET } from '@/shared/lib/tones'
import { EmptyArt } from '@/shared/ui/EmptyState'
import { EASE_OUT } from '@/shared/ui/motion'

/* The arithmetic moved to features/insights/lib/trend.ts when the category page needed
   `buildSpendTrend` beside `buildTrend`. Re-exported, not redefined, so every
   `from './accounts/Trend'` import still resolves - see the note there. */
export {
  forwardDelta,
  DAY_MS,
  HOUR_MS,
  TREND_RANGES,
  RANGE_TITLE,
  trendLabeller,
  buildTrend,
  buildSpendTrend,
  SPEND_TREND_RANGES,
  spendSpan,
  spendBaseline,
  BASELINE_MIN_DAYS,
  BASELINE_MIN_ROWS,
} from '@/features/insights/lib/trend'

/**
 * The Insights page's chip row, at eight options instead of five.
 *
 * `ranges` so a chart can offer fewer: the category page drops the hour and
 * the day, which are a flat zero on any spending history. The pill is sized
 * from the list it is given rather than from the full set, or six chips would
 * be tracked by a pill built for eight.
 */
export interface TrendRangeChipsProps {
  range: string
  onRange: (key: string) => void
  ranges?: ReadonlyArray<{ key: string; label: string }>
}

export function TrendRangeChips({ range, onRange, ranges = TREND_RANGES }: TrendRangeChipsProps) {
  const activeIdx = ranges.findIndex(r => r.key === range)
  return (
    <div className="relative flex items-center justify-center">
      <div className="relative flex items-center">
        {/* sliding frosted glass pill */}
        <div
          className="absolute top-0 bottom-0 rounded-xl border bg-primary/[0.10] dark:bg-primary/[0.12]
            border-primary/30 dark:border-primary/[0.25] pointer-events-none"
          style={{
            width: `${100 / ranges.length}%`,
            transform: `translateX(${activeIdx * 100}%)`,
            // The app's ease-out: nothing in Spendr overshoots and bounces back.
            transition: `transform var(--dur-slow) ${EASE_OUT}`,
          }}
        />
        {ranges.map(r => (
          <button
            key={r.key}
            onClick={() => onRange(r.key)}
            aria-pressed={range === r.key}
            className={`relative z-10 hit-slop [--hit-x:0px] [--hit-y:-8px] w-[38px] py-1.5 text-10 font-bold text-center
              transition-colors duration-base ${
                range === r.key ? 'text-primary' : 'text-slate-400 dark:text-slate-500'
              }`}
          >
            {r.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export interface BalanceTrendProps {
  data: Array<{ value: number }>
  color: string
  isCredit?: boolean
  rangeKey: string
  rangeTitle: string
  currency?: string
  /** What the tooltip's figure IS. */
  valueLabel?: string
  emptyTitle?: string | null
  emptyBody?: string
  /** A second, dashed series. */
  baselineKey?: string | null
  /** Its name in the tooltip. */
  baselineLabel?: string
  /** The chart's own side padding. */
  padClass?: string
}

export function BalanceTrend({
  data,
  color,
  isCredit,
  rangeKey,
  rangeTitle,
  /* Whose money this is. The category page draws the same chart from a
     figure already converted to the ledger's currency and passes none,
     which is correct for it; the account page passes the account's. */
  currency,
  /* The three strings that were hardcoded to the account page's question.
     The category page draws the identical chart from a different number, and
     the only thing that differs is what to call it - so they are props with
     the old values as defaults, and AccountDetail passes none of them. */
  valueLabel = isCredit ? 'Outstanding' : 'Balance',
  emptyTitle = null,
  emptyBody = isCredit ? 'No charges or payments' : 'Nothing in or out of this account',
  baselineKey = null,
  baselineLabel = 'Usual',
  /* Replaced, not appended - `cx` resolves no conflicts, so a caller that
     could only ADD a class could never take this one off. The account page
     sits the chart straight on the page and wants the page gutter; the
     category page sits it inside a card that has already paid for one. */
  padClass = 'px-5',
}: BalanceTrendProps) {
  const { moved, motion, lineMotion } = useChartMotion(rangeKey)
  const values = data.map(d => d.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const flat = max - min < 0.005

  if (flat) {
    // No filled panel behind this. A grey card reads as a component that
    // failed to load - a thing gone wrong - when the truth is milder and
    // more specific: the balance genuinely did not move. So the empty state
    // is drawn in the chart's own language, as the line it would have been:
    // a chart with a dashed baseline across it, flat, because flat is the
    // answer. A rising line would have been the wrong picture - it implies
    // data. It is the glass picture every other empty state draws now, a
    // size down, so it does not outweigh the figure above it.
    //
    // The height matches the real chart's 132px so switching ranges never
    // shifts the page.
    return (
      <div className={padClass}>
        <div className="h-[132px] flex flex-col items-center justify-center text-center">
          <EmptyArt name="chartFlat" size={56} />
          <p className="text-13 font-medium text-slate-500 dark:text-slate-400 mt-2">
            {emptyTitle ?? `Flat · ${rangeTitle.toLowerCase()}`}
          </p>
          <p className="text-11 text-slate-400 dark:text-slate-500 mt-0.5">{emptyBody}</p>
        </div>
      </div>
    )
  }

  // No axes, no gridlines. This is a shape - "your balance did this over the
  // last month" - and the exact figure behind any point is what the tooltip
  // is for, so the scaffolding was only competing with the line. Both axes
  // are still declared, because removing them would change the plot: the
  // XAxis carries the dataKey the tooltip labels itself with, and the YAxis
  // carries the domain. `hide` renders nothing and reserves no space, which
  // is also what lets the line sit centred in the full width.
  return (
    <div className={`[&_*]:outline-none [&_*]:focus:outline-none ${padClass}`}>
      <ResponsiveContainer width="100%" height={132}>
        <LineChart data={data} margin={{ top: 10, right: 6, left: 6, bottom: 10 }}>
          <XAxis dataKey="day" hide />
          <YAxis
            hide
            // A balance chart is about the shape of the change, and a forced
            // zero baseline flattens a month of movement on a large balance
            // into a straight line.
            domain={['auto', 'auto']}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null
              /* Found by key, not by index. With a baseline there are two
                 series and recharts orders them by declaration, so reading
                 payload[0] would have printed the dashed line's figure as
                 the headline on every category page. */
              const main = payload.find(p => p.dataKey === 'value') ?? payload[0]
              const base = baselineKey ? payload.find(p => p.dataKey === baselineKey) : null
              return (
                <div className="bg-lifted border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 shadow-lg text-xs">
                  <p className="font-semibold mb-0.5" style={{ color }}>
                    {label}
                  </p>
                  <p className="font-medium text-slate-700 dark:text-white tabular-nums">
                    {/* recharts types a value as number or string; these series are numbers. */}
                    {fmt(main.value as number, currency)}
                  </p>
                  <p className="text-10 text-slate-400 dark:text-slate-500 mt-0.5">{valueLabel}</p>
                  {base && (
                    <p className="text-10 text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
                      {baselineLabel} {fmt(base.value as number, currency)}
                    </p>
                  )}
                </div>
              )
            }}
            cursor={{ stroke: color, strokeWidth: 1, strokeDasharray: '4 2' }}
          />
          {/* Declared FIRST so the real line paints over it where they
              cross - the reference is the thing you read the real line
              against, not a series in its own right. Slate rather than a
              tint of the category's colour, so it cannot be mistaken for
              more of the same data, and unanimated at first because a
              reference that flies in draws the eye it is supposed to give
              away. It does follow the line to a new range: left behind, it
              would jump while everything around it glides. */}
          {baselineKey && (
            <Line
              type="linear"
              dataKey={baselineKey}
              stroke={QUIET}
              strokeWidth={1.5}
              strokeDasharray="5 4"
              strokeOpacity={0.75}
              dot={false}
              activeDot={false}
              {...lineMotion('5 4')}
              isAnimationActive={moved && motion.isAnimationActive}
            />
          )}
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 5, fill: color, stroke: 'white', strokeWidth: 2 }}
            {...lineMotion()}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Icons ──────────────────────────────────────────────────────────────────────

export function IconChevronLeft() {
  return (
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
      <path d="M15 18l-6-6 6-6" />
    </svg>
  )
}

export function IconQr() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="5" y="5" width="3" height="3" fill="currentColor" stroke="none" />
      <rect x="16" y="5" width="3" height="3" fill="currentColor" stroke="none" />
      <rect x="5" y="16" width="3" height="3" fill="currentColor" stroke="none" />
      <path d="M14 14h3v3" />
      <path d="M14 20h7" />
      <path d="M21 14v7" />
    </svg>
  )
}
