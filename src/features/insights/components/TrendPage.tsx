import { Sliders04 } from '@untitledui/icons'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { useInsightsData } from '@/features/insights/hooks/useInsightsData'
import useTrendSettings from '@/features/insights/hooks/useTrendSettings'
import { changeOf, usePeriod } from '@/features/insights/lib/period'
import { useTrend } from '@/features/insights/lib/trendData'
import { TREND_SERIES, TREND_SETTINGS_PATH } from '@/features/insights/lib/trendSettings'
import { useArrival, useZoomBack } from '@/features/insights/lib/zoom'
import { monthKeyOf, monthName } from '@/features/recap/lib/recap'
import SubPage from '@/shared/components/SubPage'
import { txBase } from '@/shared/lib/money/fxContext'
import { fmtCompact } from '@/shared/lib/money/money'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import IconButton from '@/shared/ui/IconButton'
import SectionHeading from '@/shared/ui/SectionHeading'

import MonthBars from './MonthBars'
import { PeriodControls } from './PeriodBar'
import { TrendSkeleton } from './Skeleton'
import { SpendingTrend, trendTitle } from './Trend'

import type { PeriodSum } from '@/features/insights/hooks/useInsightsData'
import type { TrendSeriesKey } from '@/features/insights/lib/trendSettings'

/**
 * How the period's money moved: the chart the overview used to carry, with
 * the room to say what it means.
 *
 * Under the chart, the period against the one before - the same days of last
 * month while this one is running - and then its shape in a few figures: an
 * average day, the busiest one, the heaviest day of the week. For the longer
 * ranges, which have no "before", what each month kept or ran over by.
 *
 * Opened from the Trend card, or from Income or Net on the overview with
 * that series already chosen (?type=). Otherwise it opens on the series the
 * Trend settings say, and is drawn as they say - a line, a line with a fill,
 * or bars - with the same toggle for every range.
 */

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

const isSeriesKey = (k: string | null): k is TrendSeriesKey => (TREND_SERIES as readonly (string | null)[]).includes(k)

interface CompareRowProps {
  label: string
  now: number
  before: number
  goodWhenUp: boolean
  signed?: boolean
}

/**
 * One line of the comparison: what it is, now, before, and which way it
 * went - as a share for spending and income, and as an amount for net, which
 * can cross zero, where a percentage stops meaning anything.
 */
function CompareRow({ label, now, before, goodWhenUp, signed = false }: CompareRowProps) {
  const money = (v: number) => `${signed ? (v >= 0 ? '+' : '−') : ''}${fmtCompact(Math.abs(v))}`
  let text = ''
  let tone = 'text-slate-400 dark:text-slate-500'
  if (signed) {
    const diff = now - before
    if (Math.abs(diff) >= 0.5) {
      text = `${diff > 0 ? '↑' : '↓'} ${fmtCompact(Math.abs(diff))}`
      tone = diff > 0 === goodWhenUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
    } else text = 'Same'
  } else {
    const change = changeOf(now, before)
    if (change) {
      text = change.same ? 'Same' : `${change.up ? '↑' : '↓'} ${change.pct}%`
      if (!change.same)
        tone =
          change.up === goodWhenUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
    }
  }
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="flex-1 min-w-0 text-13 text-slate-600 dark:text-slate-300 truncate">{label}</span>
      <span className="text-right shrink-0">
        <span className="block text-13 font-semibold text-slate-900 dark:text-white tabular-nums">{money(now)}</span>
        <span className="block text-11 text-slate-400 dark:text-slate-500 tabular-nums">was {money(before)}</span>
      </span>
      <span className={`w-16 text-right shrink-0 text-12 font-semibold tabular-nums ${tone}`}>{text}</span>
    </div>
  )
}

interface FactProps {
  label: string
  value: string
}

/** A figure with what it is under it. */
function Fact({ label, value }: FactProps) {
  return (
    <Card padding="sm" className="min-w-0">
      <p className="text-12 text-slate-500 dark:text-slate-400 truncate">{label}</p>
      <p className="mt-0.5 text-15 font-semibold text-slate-900 dark:text-white tabular-nums truncate">{value}</p>
    </Card>
  )
}

/**
 * Each month (or year, over a long history) against itself: what came in,
 * what was spent, and what that left. The bars over the rows are what was
 * left, so a month that ran over is seen before it is read. What was left
 * leads each row, since the chart above already draws the other two.
 */
function PeriodList({ sums }: { sums: PeriodSum[] }) {
  const rows = [...sums].reverse()
  const yearly = rows[0].key.length === 4
  const thisMonth = monthKeyOf(new Date())
  const current = yearly ? thisMonth.slice(0, 4) : thisMonth
  const nameOf = (key: string) =>
    yearly ? key : `${monthName(key)}${key.slice(0, 4) === thisMonth.slice(0, 4) ? '' : ` ${key.slice(0, 4)}`}`
  return (
    <section className="mt-8">
      <SectionHeading>{yearly ? 'Year by year' : 'Month by month'}</SectionHeading>
      <Card clip className="mx-5">
        <MonthBars
          months={rows.map(m => ({
            key: m.key,
            label: yearly ? m.key : monthName(m.key).slice(0, 3),
            change: m.income - m.expense,
          }))}
          current={current}
          loss="amber"
        />
        {rows.map((m, i) => {
          const left = m.income - m.expense
          const even = Math.abs(left) < 0.5
          const share = m.income > 0 ? Math.round((Math.abs(left) / m.income) * 100) : null
          return (
            <div key={m.key}>
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="flex-1 min-w-0">
                  <span className="block text-13 font-medium text-slate-800 dark:text-white truncate">
                    {nameOf(m.key)}
                    {m.key === current ? ', so far' : ''}
                  </span>
                  <span className="block text-11 text-slate-500 dark:text-slate-400 tabular-nums">
                    {m.income || m.expense
                      ? `${fmtCompact(m.income)} in, ${fmtCompact(m.expense)} spent`
                      : 'Nothing logged'}
                  </span>
                </span>
                <span
                  className={`text-right shrink-0 tabular-nums ${
                    even
                      ? 'text-slate-400 dark:text-slate-500'
                      : left > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <span className="block text-13 font-semibold">
                    {even ? '' : left > 0 ? '+' : '−'}
                    {fmtCompact(even ? 0 : Math.abs(left))}
                  </span>
                  {share != null && !even && (
                    <span className="block text-11">
                      {share}% {left > 0 ? 'kept' : 'over'}
                    </span>
                  )}
                </span>
              </div>
              {i < rows.length - 1 && <Divider inset="row" />}
            </div>
          )
        })}
      </Card>
    </section>
  )
}

export default function TrendPage() {
  const back = useZoomBack('/insights')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { settings, ready } = useTrendSettings()
  /* What the toggle was last set to. Held here, above the chart, so changing
     the period does not put it back. Until it is touched the series is the
     address's, or the settings'. */
  const [picked, setPicked] = useState<TrendSeriesKey[] | null>(null)
  const asked = params.get('type')
  const series = picked ?? (isSeriesKey(asked) ? [asked] : settings.series)
  const { period } = usePeriod()
  const data = useInsightsData(period)
  // Grown out of its card once its figures are in (zoom.ts).
  const arrival = useArrival(!data.loading)
  const isArea = period.range === '1m' || period.range === '7d'
  const { series: trend } = useTrend(data, period, settings.grain)

  /* The shape of the days that have happened. */
  const facts = useMemo(() => {
    if (!isArea) return []
    const lived = data.lived
    const days = lived.length
    if (!days || !data.expenses.length) return []
    const peak = lived.reduce((b, d) => (d.expense > b.expense ? d : b), lived[0])
    const quiet = lived.filter(d => d.expense === 0).length
    const byDow = [0, 0, 0, 0, 0, 0, 0]
    for (const t of data.expenses) byDow[new Date(t.date).getDay()] += txBase(t)
    const heaviest = byDow.indexOf(Math.max(...byDow))
    return [
      { label: 'Average day', value: fmtCompact(data.totalSpent / days) },
      { label: 'Biggest day', value: peak.expense > 0 ? `${peak.label} · ${fmtCompact(peak.expense)}` : 'None' },
      { label: 'No-spend days', value: `${quiet} of ${days}` },
      { label: 'Busiest weekday', value: WEEKDAYS[heaviest] },
    ]
  }, [isArea, data.lived, data.expenses, data.totalSpent])

  const net = data.totalEarned - data.totalSpent
  const prev = data.previous
  const tune = (
    <IconButton label="Trend settings" onClick={() => navigate(TREND_SETTINGS_PATH)}>
      <Sliders04 size={18} strokeWidth={1.8} aria-hidden="true" />
    </IconButton>
  )

  return (
    <SubPage title="Trend" onBack={back} action={tune}>
      <div className={arrival}>
        <PeriodControls className="mb-6" />

        {data.loading || !ready ? (
          <TrendSkeleton />
        ) : (
          <SpendingTrend
            trend={trend}
            series={series}
            onSeries={setPicked}
            settings={settings}
            title={trendTitle(period)}
            animKey={`${period.range}-${period.month ?? ''}`}
          />
        )}

        {!data.loading && prev && (
          <section className="mt-8">
            <SectionHeading>vs {prev.label}</SectionHeading>
            <Card clip className="mx-5">
              <CompareRow label="Spent" now={data.totalSpent} before={prev.spent} goodWhenUp={false} />
              <Divider inset="row" />
              <CompareRow label="Came in" now={data.totalEarned} before={prev.earned} goodWhenUp />
              <Divider inset="row" />
              <CompareRow label="Net" now={net} before={prev.earned - prev.spent} goodWhenUp signed />
            </Card>
          </section>
        )}

        {!data.loading && facts.length > 0 && (
          <section className="mt-8">
            <SectionHeading>Days</SectionHeading>
            <div className="px-5 grid grid-cols-2 gap-3">
              {facts.map(f => (
                <Fact key={f.label} label={f.label} value={f.value} />
              ))}
            </div>
          </section>
        )}

        {!data.loading && !isArea && data.multiBarData.length > 0 && <PeriodList sums={data.multiBarData} />}
      </div>
    </SubPage>
  )
}
