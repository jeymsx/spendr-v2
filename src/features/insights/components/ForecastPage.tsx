import { Sliders04 } from '@untitledui/icons'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import db from '@/db/db'
import { TrendRangeChips } from '@/features/accounts/components/Trend'
import { toUpcomingItem } from '@/features/home/components/Upcoming'
import useForecast from '@/features/insights/hooks/useForecast'
import useToSpend from '@/features/insights/hooks/useToSpend'
import { FORECAST_SETTINGS_PATH } from '@/features/insights/lib/forecast'
import { AHEAD_RANGES, setInsights, useInsightsState } from '@/features/insights/lib/period'
import { safeUntilWords } from '@/features/insights/lib/safeWords'
import { useArrival, useZoomBack } from '@/features/insights/lib/zoom'
import SubPage from '@/shared/components/SubPage'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { inSentence, onDay } from '@/shared/lib/dayWords'
import { fmt } from '@/shared/lib/money/money'
import { CAVEAT, MONEY_IN, MONEY_OUT } from '@/shared/lib/tones'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import DetailRow from '@/shared/ui/DetailRow'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'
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
 *   Can I spend today?   Safe to spend, as a pace for each day, and until when.
 *   When is it tight?    The line, the floor on it, the tightest day.
 *   What makes it so?    The sum up to payday, then every bill, payday and
 *                        payment ahead.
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
  const safe = useToSpend(forecast)
  /* The likely range is a setting, and has nothing to draw around a figure
     you set yourself - that is what you said, not a guess from weeks that vary. */
  const showBand = settings.band && settings.spend !== 'custom'
  // Grown out of its card once its figures are in (zoom.ts).
  const arrival = useArrival(!!forecast)
  const [floorOpen, setFloorOpen] = useState(false)

  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])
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

  if (!forecast || !safe) {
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
  const sum = forecast.safeSum
  /* Keeping to the usual day would go under the floor before payday, so the
     pace is less than usual: said, or it reads as the usual one. */
  const slower = forecast.safePerDay != null && forecast.dailySpend != null && forecast.safePerDay < forecast.dailySpend
  const tuneIt = () => navigate(FORECAST_SETTINGS_PATH)

  return (
    <SubPage title="Forecast" onBack={back} action={tune}>
      <div className={arrival}>
        {/* ── Can I spend today? ── */}
        <section className="px-5 text-center">
          <SectionLabel inset="none">Safe to spend</SectionLabel>
          <p className="mt-2 text-38 leading-none font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
            <RollingNumber id="forecast:safe" value={safe.value} format={v => fmt(v, base)} />
            {safe.unit && (
              <span className="text-17 font-medium tracking-normal text-slate-500 dark:text-slate-400">
                {' '}
                {safe.unit}
              </span>
            )}
          </p>
          <p className="mt-2 text-13 text-slate-500 dark:text-slate-400">{safe.line}</p>
          {/* The budget is the tighter of the two, so what the money itself
              allows is said under it: it is what the rest of the page is about. */}
          {safe.money != null && (
            <p className="mt-1 text-13 text-slate-500 dark:text-slate-400 text-balance">
              Your money allows {fmt(safe.money, base)} a day {inSentence(safeUntilWords(forecast))}
            </p>
          )}
          {safe.money == null && slower && (
            <p className="mt-1 text-13 font-medium text-amber-600 dark:text-amber-400">
              Your usual is {fmt(forecast.dailySpend ?? 0, base)} a day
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
            <TrendRangeChips range={range.key} onRange={key => setInsights({ ahead: key })} ranges={AHEAD_RANGES} />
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

        {/* ── The sum, from today to the lowest day before payday ── */}
        <section className="mt-8">
          <SectionHeading>{forecast.safeUntil ? 'Until payday' : 'The next 2 weeks'}</SectionHeading>
          <Card clip className="mx-5">
            <DetailRow
              label={settings.savings ? 'Cash and banks' : 'Spending accounts'}
              value={fmt(forecast.start, base)}
              sub="Less what cards owe"
            />
            {sum.comingIn > 0.005 && <DetailRow label="Coming in" value={`+${fmt(sum.comingIn, base)}`} />}
            {sum.due > 0.005 && (
              <DetailRow
                label="Bills due"
                value={`−${fmt(sum.due, base)}`}
                sub={sum.dueCount === 1 ? '1 payment' : `${sum.dueCount} payments`}
              />
            )}
            {!(sum.days === 0 && forecast.dailySpend) && (
              <Tunable onOpen={tuneIt}>
                <DetailRow
                  label="Everyday spending"
                  value={
                    forecast.dailySpend
                      ? `−${fmt(sum.everyday, base)}`
                      : settings.spend === 'custom'
                        ? 'None'
                        : 'Not yet'
                  }
                  sub={
                    forecast.dailySpend
                      ? `${sum.days} ${sum.days === 1 ? 'day' : 'days'} of ${fmt(forecast.dailySpend, base)}`
                      : settings.spend === 'custom'
                        ? 'Set by you'
                        : 'Needs a few weeks of spending'
                  }
                />
              </Tunable>
            )}
            <button
              type="button"
              onClick={() => setFloorOpen(true)}
              className="w-full text-left active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
            >
              <DetailRow
                label="Floor"
                value={floor > 0 ? `−${fmt(floor, base)}` : 'None'}
                sub="The least you want to keep"
              />
            </button>
            <div className="flex items-baseline justify-between gap-4 px-4 py-3.5">
              <span className="text-14 font-semibold text-slate-800 dark:text-white">
                {sum.left < 0 ? 'Short by' : 'To spare'}
              </span>
              <span className="text-right">
                <span
                  className={`block text-15 font-bold tabular-nums ${
                    sum.left < 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {fmt(Math.abs(sum.left), base)}
                </span>
                {sum.left > 0 && sum.mostlySavings && (
                  <span className="block mt-0.5 text-11 text-slate-400 dark:text-slate-500">Mostly your savings</span>
                )}
              </span>
            </div>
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

      <FloorSheet open={floorOpen} onClose={() => setFloorOpen(false)} floor={floor} currency={base} />
    </SubPage>
  )
}

interface TunableProps {
  onOpen: () => void
  children: React.ReactNode
}

/** A row of the sum that opens the settings behind it. */
function Tunable({ onOpen, children }: TunableProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
    >
      {children}
    </button>
  )
}
