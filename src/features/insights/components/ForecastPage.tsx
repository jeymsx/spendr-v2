import { Sliders04 } from '@untitledui/icons'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { toUpcomingItem } from '@/features/home/components/Upcoming'
import useForecast from '@/features/insights/hooks/useForecast'
import { FORECAST_SETTINGS_PATH } from '@/features/insights/lib/forecast'
import { AHEAD_RANGES, setInsights, useInsightsState } from '@/features/insights/lib/period'
import { useArrival, useZoomBack } from '@/features/insights/lib/zoom'
import { LeftOut, LeftRows } from '@/features/payday/components/LeftBreakdown'
import PlanSheet from '@/features/payday/components/plan/PlanSheet'
import useLeftToSpend from '@/features/payday/hooks/useLeftToSpend'
import { leftNote, leftWords, periodWords } from '@/features/payday/lib/leftWords'
import SubPage from '@/shared/components/SubPage'
import { useTable } from '@/shared/hooks/useTable'
import { onDay } from '@/shared/lib/dayWords'
import { fmt } from '@/shared/lib/money/money'
import { CAVEAT, MONEY_IN, MONEY_OUT } from '@/shared/lib/tones'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'
import ListRow from '@/shared/ui/ListRow'
import RangePills from '@/shared/ui/RangePills'
import RollingNumber from '@/shared/ui/RollingNumber'
import SectionHeading from '@/shared/ui/SectionHeading'
import SectionLabel from '@/shared/ui/SectionLabel'
import { SkeletonHero } from '@/shared/ui/Skeleton'

import { ForecastChart } from './Charts'
import ComingUp from './ComingUp'
import FloorSheet from './FloorSheet'
import { NetWorthSkeleton } from './Skeleton'

import type { ForecastChartRow } from './Charts'

const DAY_LABEL = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })
/** "Sep 14". */
const short = (d: Date) => DAY_LABEL.format(d)

/**
 * What happens to your money from here.
 *
 * The one page on Insights that looks forward, so like Net worth it keeps a
 * range of its own and ignores the page's period - a forecast cannot follow
 * the month arrows back to August.
 *
 * Top to bottom it answers three questions, in the order people ask them:
 *
 *   Can I spend today?   Left to spend, the figure Home leads with, and until when.
 *   When is it tight?    The line, the floor on it, the tightest day.
 *   What makes it so?    What left to spend adds up from, what the line
 *                        counts, then every bill, payday and payment ahead.
 *
 * Nothing on it is typed in here except the floor - everything comes from
 * Recurring, your loans, your debts, your cards and the pay your history
 * shows (features/insights/lib/forecast.ts), which is what keeps it honest: there is no second
 * list to forget to update. How it is worked out and drawn is the settings
 * page behind the sliders at the top right (ForecastSettings.tsx).
 */
export default function ForecastPage() {
  const back = useZoomBack('/insights')
  const navigate = useNavigate()
  const base = useBaseCurrency()
  const kept = useInsightsState()
  const range = AHEAD_RANGES.find(r => r.key === kept.ahead) ?? AHEAD_RANGES[0]
  /* How much of the past leads into the projection: about a third of the
     chart, so today sits left of centre and most of the width is ahead. */
  const { forecast, floor, settings } = useForecast(range.days, Math.min(60, Math.max(14, Math.round(range.days / 3))))
  const left = useLeftToSpend()
  /* The likely range is a setting, and has nothing to draw around a figure
     you set yourself - that is what you said, not a guess from weeks that vary. */
  const showBand = settings.band && settings.spend !== 'custom'
  // Grown out of its card once its figures are in (zoom.ts).
  const arrival = useArrival(!!forecast)
  const [floorOpen, setFloorOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)

  const categories = useTable('categories', [])
  const accounts = useTable('accounts', [])
  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])
  const acctByName = useMemo(() => Object.fromEntries((accounts ?? []).map(a => [a.name, a])), [accounts])

  /* One row per day, past then ahead. The past carries `past`, the days ahead
     `value` and `band`; today carries both, so the solid line and the dashed
     one meet on it. */
  const data = useMemo((): ForecastChartRow[] => {
    if (!forecast) return []
    const past = (forecast.past ?? []).slice(0, -1).map(d => ({ day: short(d.date), iso: d.iso, past: d.balance }))
    const ahead = forecast.days.map((d, i): ForecastChartRow => ({
      day: i === 0 ? 'Today' : short(d.date),
      iso: d.iso,
      value: d.balance,
      // The likely range is a setting; without it the line stands alone.
      ...(showBand ? { band: [d.low, d.high] as [number, number] } : {}),
      ...(i === 0 ? { past: forecast.start } : {}),
    }))
    return [...past, ...ahead]
  }, [forecast, showBand])
  const todayIndex = Math.max(0, (forecast?.past?.length ?? 1) - 1)

  const items = useMemo(
    () => (forecast?.events ?? []).map(e => toUpcomingItem(e, catMap, acctByName)),
    [forecast, catMap, acctByName],
  )

  const tune = (
    <IconButton label="Forecast settings" onClick={() => navigate(FORECAST_SETTINGS_PATH)}>
      <Sliders04 size={18} strokeWidth={1.8} aria-hidden="true" />
    </IconButton>
  )

  if (!forecast || !left) {
    return (
      <SubPage title="Forecast" onBack={back} action={tune}>
        <div className={arrival}>
          <SkeletonHero className="mb-6" />
          <NetWorthSkeleton chips={AHEAD_RANGES.length} />
        </div>
      </SubPage>
    )
  }

  const low = forecast.lowest
  const neg = forecast.firstNegative
  const under = forecast.firstBelowFloor
  const color = neg ? MONEY_OUT : under ? CAVEAT : MONEY_IN
  const words = leftWords(left)
  // Less a day than your usual day costs: said, or it reads as the usual one.
  const usual = forecast.dailySpend ?? 0
  const slower = !words.sentence && left.perDay < usual
  const tuneIt = () => navigate(FORECAST_SETTINGS_PATH)

  return (
    <SubPage title="Forecast" onBack={back} action={tune}>
      <div className={arrival}>
        {/* ── Can I spend today? ── */}
        <section className="px-5 text-center">
          <SectionLabel inset="none">Left to spend</SectionLabel>
          <p
            className={`mt-2 text-38 leading-none font-semibold tracking-tight tabular-nums ${
              words.short ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'
            }`}
          >
            <RollingNumber id="forecast:left" value={left.left} format={v => fmt(v, base)} />
          </p>
          <p className="mt-2 text-13 text-slate-500 dark:text-slate-400">{leftNote(left)}</p>
          {slower && (
            <p className="mt-1 text-13 font-medium text-amber-600 dark:text-amber-400">
              Your usual is {fmt(usual, base)} a day
            </p>
          )}
        </section>

        {/* ── When is it tight? ── */}
        <section className="mt-6">
          <ForecastChart
            data={data}
            todayIndex={todayIndex}
            color={color}
            currency={base}
            rangeKey={range.key}
            floor={floor}
            lowest={low}
            band={showBand}
          />
          <div className="mt-2.5 px-5">
            <RangePills options={AHEAD_RANGES} value={range.key} onChange={key => setInsights({ ahead: key })} />
          </div>
          <div className="mt-4 px-5 text-center">
            <p className="text-13 text-slate-600 dark:text-slate-300 tabular-nums">
              {'Tightest day: '}
              <span className="font-semibold">{low.iso === forecast.days[0]?.iso ? 'today' : short(low.date)}</span>
              {' at '}
              <span className="font-semibold">{fmt(low.balance, base)}</span>
            </p>
            {neg ? (
              <p className="mt-1 text-13 font-semibold text-red-500 dark:text-red-400">You run out {onDay(neg.date)}</p>
            ) : under ? (
              <p className="mt-1 text-13 font-semibold text-amber-600 dark:text-amber-400">
                {under.iso === forecast.days[0]?.iso
                  ? 'Below your floor today'
                  : `Drops below your floor ${onDay(under.date)}`}
              </p>
            ) : null}
          </div>
        </section>

        {/* ── What left to spend adds up from ── */}
        <section className="mt-8">
          <SectionHeading
            subtitle={periodWords(left.period)}
            actionLabel={left.period.planned ? 'Change the plan' : 'Plan it'}
            onAction={() => setPlanOpen(true)}
          >
            What it adds up from
          </SectionHeading>
          <Card clip className="mx-5">
            <LeftRows l={left} />
            {(left.uncounted.length > 0 || left.missing.length > 0) && <Divider />}
            <LeftOut l={left} />
          </Card>
          {!forecast.hasIncome && (
            <Card padding="md" className="mt-3 mx-5">
              <p className="text-13 text-slate-600 dark:text-slate-300">
                {settings.income === 'recurring'
                  ? 'No pay on Recurring yet, so only spending is counted.'
                  : 'No regular pay found yet, so only spending is counted.'}
              </p>
              <Button
                variant="tint"
                size="sm"
                className="mt-3 px-4"
                onClick={() => navigate('/recurring/new?type=income')}
              >
                Add your payday
              </Button>
            </Card>
          )}
        </section>

        {/* ── What the line counts besides what is coming up ── */}
        <section className="mt-8">
          <SectionHeading>What the line counts</SectionHeading>
          <Card clip className="mx-5">
            <ListRow
              onClick={tuneIt}
              title="Starts from"
              sub={`${settings.savings ? 'Cash and banks' : 'Spending accounts'}, less what cards owe`}
              value={fmt(forecast.start, base)}
              opens
              line
            />
            <ListRow
              onClick={tuneIt}
              title="Everyday spending"
              sub={
                forecast.dailySpend
                  ? settings.spend === 'custom'
                    ? 'Set by you'
                    : settings.spend === 'cautious'
                      ? 'From a busier week than usual'
                      : 'From your usual week'
                  : settings.spend === 'custom'
                    ? 'Set by you'
                    : 'Needs a few weeks of spending'
              }
              value={
                forecast.dailySpend
                  ? `${fmt(forecast.dailySpend, base)} a day`
                  : settings.spend === 'custom'
                    ? 'None'
                    : 'Not yet'
              }
              opens
              line
            />
            <ListRow
              onClick={() => setFloorOpen(true)}
              title="Floor"
              sub="The least you want to keep"
              value={floor > 0 ? fmt(floor, base) : 'None'}
              opens
            />
          </Card>
        </section>

        {/* ── Every event ahead, by day ── */}
        <section className="mt-8">
          <SectionHeading>Coming up</SectionHeading>
          {items.length === 0 ? (
            <EmptyState
              art="calendar"
              size="sm"
              title="Nothing scheduled"
              body="Bills and pay on Recurring show up here."
            />
          ) : (
            <ComingUp items={items} currency={base} />
          )}
        </section>
      </div>

      <PlanSheet open={planOpen} onClose={() => setPlanOpen(false)} />
      <FloorSheet open={floorOpen} onClose={() => setFloorOpen(false)} floor={floor} currency={base} />
    </SubPage>
  )
}
