import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { ForecastChart } from '@/features/insights/components/Charts'
import Highlights from '@/features/insights/components/Highlights'
import WhyRows from '@/features/insights/components/WhyRows'
import useForecast from '@/features/insights/hooks/useForecast'
import { useInsightsData } from '@/features/insights/hooks/useInsightsData'
import useTrendSettings from '@/features/insights/hooks/useTrendSettings'
import useWhyOver from '@/features/insights/hooks/useWhyOver'
import { FORECAST_SETTINGS_PATH } from '@/features/insights/lib/forecast'
import { useNetWorthSeries, monthEnds, NET_RANGES, NET_RANGE_WORDS } from '@/features/insights/lib/netWorthOverTime'
import {
  RANGES,
  AHEAD_RANGES,
  MONTHS,
  changeOf,
  monthOfPeriod,
  periodName,
  periodPhrase,
  usePeriod,
  useInsightsState,
  setInsights,
} from '@/features/insights/lib/period'
import { grainTitle, useTrend } from '@/features/insights/lib/trendData'
import { TREND_SETTINGS_PATH } from '@/features/insights/lib/trendSettings'
import { whyTitle } from '@/features/insights/lib/whyOver'
import LeftStat from '@/features/payday/components/desktop/LeftStat'
import useLeftToSpend from '@/features/payday/hooks/useLeftToSpend'
import { useRecapMonth } from '@/features/recap/hooks/useRecapMonth'
import { useYearHasActivity } from '@/features/recap/hooks/useYearHasActivity'
import { artUrl } from '@/features/recap/lib/assets'
import { primeYearMusic } from '@/features/recap/lib/year/yearMusic'
import { YEAR_GROUND, YEAR_GROUND_IMAGE } from '@/features/recap/lib/year/yearTheme'
import { wrappedYear, yearWrappedOnHome } from '@/features/recap/lib/yearRecap'
import { shortDate, TxDescription, TxAmount, TxAccount } from '@/features/transactions/components/desktop/TxParts'
import TxDetailSheet from '@/features/transactions/components/TxDetailSheet'
import { editTransaction } from '@/features/transactions/lib/editTransaction'
import { useTable } from '@/shared/hooks/useTable'
import { cardGradient } from '@/shared/lib/accentTheme'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import { CAVEAT, MONEY_IN, MONEY_OUT, QUIET } from '@/shared/lib/tones'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import { useTheme } from '@/shared/providers/ThemeContext'
import Btn from '@/shared/ui/desktop/Button'
import { AreaTrend, Bars, InOutBars, Ring, TREND_COLORS, TrendPlot } from '@/shared/ui/desktop/Charts'
import { MultiSegmented, Segmented, Tabs } from '@/shared/ui/desktop/Controls'
import DataTable from '@/shared/ui/desktop/DataTable'
import { Stat, CategoryTile, AccountTile, Progress, Empty, Money, Roll, signedFmt } from '@/shared/ui/desktop/Display'
import Feather from '@/shared/ui/desktop/Feather'
import { IChevronLeft, IChevronRight, ISliders } from '@/shared/ui/desktop/Icons'
import Page from '@/shared/ui/desktop/Page'
import Panel from '@/shared/ui/desktop/Panel'
import { ChartPanelSkeleton, InsightsSkeleton, PanelSkeleton, StatsSkeleton } from '@/shared/ui/desktop/Skeletons'
import MiddleTruncate from '@/shared/ui/MiddleTruncate'

import CashFlow from './CashFlow'

import type { Period } from '@/features/insights/lib/period'
import type { TrendSeriesKey } from '@/features/insights/lib/trendSettings'
import type { ChartHeight } from '@/shared/ui/desktop/Charts'
import type { Transaction } from '@/types'

/**
 * Insights on a computer: the phone's Insights, read across a wide screen.
 *
 * One period for the whole page - the phone's own (features/insights/lib/period,
 * kept in the same session store, so the phone and the desktop show the
 * same month) - and five views of it: an overview, where the money went,
 * how it moved day by day or month by month, net worth over time, and the
 * forecast ahead. Every figure is useInsightsData, useNetWorthSeries and
 * useForecast, so nothing here can disagree with the phone.
 *
 * The phone's addresses still land: /insights/trend, /expenses, /accounts,
 * /net-worth and /forecast open the matching view.
 */

const VIEWS = [
  { value: 'overview', label: 'Overview' },
  { value: 'spending', label: 'Spending' },
  { value: 'trend', label: 'Trend' },
  { value: 'net-worth', label: 'Net worth' },
  { value: 'forecast', label: 'Forecast' },
]
/** The phone's page addresses, onto the desktop's views. */
const FROM_PHONE: Record<string, string> = { expenses: 'spending', accounts: 'spending' }

export default function WebInsights() {
  const page = useLocation().pathname.split('/')[2]
  const navigate = useNavigate()
  const view = FROM_PHONE[page ?? ''] ?? (VIEWS.some(v => v.value === page) ? (page as string) : 'overview')
  const { period, setRange, setMonth } = usePeriod()
  const data = useInsightsData(period)
  const periodBound = view === 'overview' || view === 'spending' || view === 'trend'

  const month = monthOfPeriod(period)
  const step = (n: number) => {
    const [y, m] = month.split('-').map(Number)
    const d = new Date(y, m - 1 + n, 1)
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  const atNow = !period.month

  return (
    <Page
      /* Every tab has the line, in months or not: without it the tabs moved
         up 21px under the mouse that had just pressed one of them. */
      eyebrow={periodBound ? periodName(period) : 'As of today'}
      title="Insights"
      actions={
        periodBound && (
          <>
            {period.range === '1m' && (
              <div className="flex items-center gap-1">
                <Btn
                  variant="ghost"
                  icon={<IChevronLeft size={16} />}
                  label="Previous month"
                  onClick={() => step(-1)}
                />
                <Btn
                  variant="ghost"
                  icon={<IChevronRight size={16} />}
                  label="Next month"
                  disabled={atNow}
                  onClick={() => step(1)}
                />
              </div>
            )}
            <Segmented
              label="Period"
              value={period.range}
              onChange={setRange}
              options={RANGES.map(r => ({ value: r.key, label: r.label }))}
            />
          </>
        )
      }
    >
      <Tabs
        className="mb-7"
        label="Insights"
        tabs={VIEWS}
        value={view}
        onChange={v => navigate(v === 'overview' ? '/insights' : `/insights/${v}`)}
      />
      {/* Nothing here says "nothing spent" before the month has been read. */}
      {periodBound && data.loading ? (
        <InsightsSkeleton />
      ) : (
        <>
          {view === 'overview' && <Overview data={data} period={period} />}
          {view === 'spending' && <Spending data={data} period={period} />}
          {view === 'trend' && <Trend data={data} period={period} />}
        </>
      )}
      {view === 'net-worth' && <NetWorth />}
      {view === 'forecast' && <Forecast />}
    </Page>
  )
}

type Data = ReturnType<typeof useInsightsData>

interface FiguresProps {
  data: Data
  period: Period
}

function Figures({ data, period }: FiguresProps) {
  const spentChange = data.previous ? changeOf(data.totalSpent, data.previous.spent) : null
  const earnedChange = data.previous ? changeOf(data.totalEarned, data.previous.earned) : null
  const net = data.totalEarned - data.totalSpent
  const top = data.categorySegments[0]
  const shownMonth = period.range === '1m' ? monthOfPeriod(period) : null
  const recapMonth = useRecapMonth(shownMonth)
  /* While the year's Wrapped is news, its tile stands where the month's would,
     unless the arrows point at some other month that has a story of its own. */
  const storyYear = wrappedYear()
  const yearNews = yearWrappedOnHome()
  const yearActive = useYearHasActivity(yearNews ? storyYear : null)
  const yearTile =
    yearNews && yearActive && (!recapMonth || recapMonth !== shownMonth || recapMonth === `${storyYear}-12`)
  const vs = (c: ReturnType<typeof changeOf>) =>
    !c || !data.previous
      ? ''
      : c.same
        ? `Same as ${data.previous.label}`
        : `${c.up ? '↑' : '↓'} ${c.pct}% vs ${data.previous.label}`
  // Spent and Came in say how they moved; Net says what share of the pay was kept or spent.
  const spentNote = vs(spentChange) || ' '
  const earnedNote = vs(earnedChange) || ' '
  const netNote =
    data.totalEarned > 0
      ? net >= 0
        ? `Kept ${Math.round((net / data.totalEarned) * 100)}% of income`
        : `Spent ${Math.round((data.totalSpent / data.totalEarned) * 100)}% of income`
      : net < 0
        ? 'Nothing came in'
        : ' '
  return (
    <div className="d-stats grid grid-cols-4 gap-5 mb-8">
      <Stat oneLine label="Spent" value={<Roll id="insights:spent" value={data.totalSpent} />} note={spentNote} />
      <Stat oneLine label="Came in" value={<Roll id="insights:earned" value={data.totalEarned} />} note={earnedNote} />
      <Stat
        oneLine
        label="Net"
        value={<Roll id="insights:net" value={net} format={signedFmt} />}
        tone={net < 0 ? 'neg' : net > 0 ? 'pos' : null}
        note={netNote}
      />
      {/* Wrapped where there is a finished month to watch - the one shown,
          or the last one - and the biggest category when there is none. While
          that is being looked up, an empty place: the category card is not
          drawn first and then covered. */}
      {recapMonth === undefined || (yearNews && yearActive === undefined) ? (
        <div aria-hidden="true" />
      ) : yearTile ? (
        <YearTile year={storyYear} />
      ) : recapMonth ? (
        <WrappedTile month={recapMonth} />
      ) : (
        <Stat
          label="Biggest category"
          value={top ? <Roll id="insights:top-category" value={top.value} /> : '—'}
          note={
            top
              ? `${top.name}, ${Math.round((top.value / (data.totalSpent || 1)) * 100)}% of spending`
              : `Nothing spent ${periodPhrase(period)}`
          }
        />
      )}
    </div>
  )
}

/**
 * The month's Wrapped, as the fourth figure: a card in the accent - the
 * wallet's own gradient (shared/lib/accentTheme) - with Wrapped's gift on it,
 * opening the story. The phone has it as a row under its Insights figures
 * (features/insights/components/WrappedLink); this is the desktop's way in, beside the
 * bell's monthly notification.
 *
 * Its name starts with the words on it, in order, as a link's name must; the
 * spaces between the lines keep those words apart, and between flex items
 * they draw nothing.
 */
interface WrappedTileProps {
  month: string
}

/** The year's own, while it is news: the year is the bigger one, and the month is in it. */
function YearTile({ year }: { year: number }) {
  return (
    <Link
      to={`/wrapped/${year}`}
      onClick={primeYearMusic}
      className="d-wrapped-tile"
      style={{ backgroundColor: YEAR_GROUND }}
      aria-label={`Wrapped ${year}: watch the story of your year`}
    >
      <span className="d-wrapped-label">Wrapped</span> <span className="d-wrapped-value">{year}</span>{' '}
      <span className="d-wrapped-note">
        Watch the story <IChevronRight size={13} />
      </span>
      {/* The same foot of the picture as Home's card on a phone (YearWrappedEntry.tsx). */}
      <img
        src={YEAR_GROUND_IMAGE}
        alt=""
        className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_82%]"
        draggable={false}
      />
    </Link>
  )
}

function WrappedTile({ month }: WrappedTileProps) {
  const { accentColor, theme } = useTheme()
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  const name = d.toLocaleDateString(
    'en-US',
    d.getFullYear() === new Date().getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' },
  )
  return (
    <Link
      to={`/recap/${month}`}
      className="d-wrapped-tile"
      style={{ background: cardGradient(accentColor, theme) }}
      aria-label={`Wrapped ${name}: watch the story of your month`}
    >
      <span className="d-wrapped-label">Wrapped</span> <span className="d-wrapped-value">{name}</span>{' '}
      <span className="d-wrapped-note">
        Watch the story <IChevronRight size={13} />
      </span>
      <img
        src={artUrl('wrapped-gift', accentColor)}
        alt=""
        width={84}
        height={84}
        className="d-wrapped-art"
        draggable={false}
      />
    </Link>
  )
}

type By = 'category' | 'tag'
const BREAKDOWNS: Array<{ value: By; label: string }> = [
  { value: 'category', label: 'Categories' },
  { value: 'tag', label: 'Tags' },
]

/** Categories or tags, offered once the period has a tag in it. */
function useBreakdown(data: Data) {
  const [by, setBy] = useState<By>('category')
  const any = data.tagSegments.length > 0
  return {
    byTag: any && by === 'tag',
    pick: any ? <Segmented options={BREAKDOWNS} value={by} onChange={setBy} label="Break down by" /> : null,
  }
}

/** What each tag cost. No ring: an expense can carry two, so these are not slices of one whole. */
function TagBreakdown({ data }: { data: Data }) {
  return (
    <div className="flex flex-col gap-1">
      {data.tagSegments.map(t => {
        const pct = (t.value / (data.totalSpent || 1)) * 100
        return (
          <Link
            key={t.name}
            to={`/tags/${encodeURIComponent(t.name)}`}
            className="flex items-center gap-4 h-10 px-3 -mx-3 rounded-xl hover:bg-[var(--d-hover)]"
          >
            <span className="w-40 shrink-0 truncate text-14 text-[var(--d-text)]">#{t.name}</span>
            <Progress className="flex-1" value={pct} />
            <span className="text-13 d-num text-[var(--d-text-3)] w-10 text-right">{Math.round(pct)}%</span>
            <span className="text-14 font-semibold d-num text-[var(--d-text)] w-28 text-right whitespace-nowrap">
              {fmt(t.value)}
            </span>
          </Link>
        )
      })}
    </div>
  )
}

/** Where the money went: a ring, and the categories beside it. */
interface CategoryBreakdownProps {
  data: Data
  limit?: number
}

function CategoryBreakdown({ data, limit = 8 }: CategoryBreakdownProps) {
  const navigate = useNavigate()
  const [active, setActive] = useState<string | null>(null)
  const segs = data.categorySegments
  const shown = segs.slice(0, limit)
  const rest = segs.slice(limit).reduce((s, c) => s + c.value, 0)
  const activeSeg = segs.find(s => s.name === active)
  const size = limit > 5 ? 208 : 176
  /* The figure fits the hole: the ring's inside is 70% of it across, and a
     bold tabular figure is about 0.6em a character - so it is sized to the
     hole and its own length, 22px at most. A long one goes compact first. */
  const value = activeSeg ? activeSeg.value : data.totalSpent
  const full = fmt(value)
  const figure = full.length > 11 ? fmtCompact(value) : full
  const room = size * 0.7 * 0.8
  const fs = Math.max(13, Math.min(22, Math.floor(room / (figure.length * 0.6))))
  // Nothing spent: the empty state alone, not an empty ring of ₱0.00 beside it saying so.
  if (!segs.length) {
    return (
      <div className="h-full flex items-center justify-center" style={{ minHeight: size }}>
        <Empty art="receipt" size="sm" title="Nothing spent" body="Spending shows here by category." />
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-5">
      <Ring
        data={segs.map(s => ({ name: s.name, value: s.value, color: s.color }))}
        size={size}
        active={active}
        onActive={setActive}
        center={
          <>
            <span className="text-12 font-medium text-[var(--d-text-3)] truncate" style={{ maxWidth: room }}>
              {activeSeg ? activeSeg.name : 'Spent'}
            </span>
            <span
              className="font-semibold tracking-tight d-figure text-[var(--d-text)] whitespace-nowrap"
              style={{ fontSize: fs, lineHeight: 1.25 }}
            >
              {figure}
            </span>
          </>
        }
      />
      <div className="flex-1 min-w-[240px] flex flex-col gap-1">
        {shown.map(s => (
          <button
            key={s.name}
            type="button"
            onMouseEnter={() => setActive(s.name)}
            onMouseLeave={() => setActive(null)}
            onClick={() => navigate(`/categories/${encodeURIComponent(s.name)}`)}
            className={`flex items-center gap-3 h-10 px-3 -mx-3 rounded-xl text-left transition-colors ${active === s.name ? 'bg-[var(--d-hover)]' : ''}`}
          >
            <span className="d-swatch rounded-full" style={{ background: s.color }} />
            <span className="flex-1 min-w-0 truncate text-14 text-[var(--d-text)]">{s.name}</span>
            <span className="text-13 d-num text-[var(--d-text-3)] w-12 text-right">
              {Math.round((s.value / (data.totalSpent || 1)) * 100)}%
            </span>
            <span className="text-14 font-semibold d-num text-[var(--d-text)] text-right whitespace-nowrap">
              {fmt(s.value)}
            </span>
          </button>
        ))}
        {rest > 0 && (
          <div className="flex items-center gap-3 h-10 text-13 text-[var(--d-text-3)]">
            <span className="flex-1">Everything else</span>
            <span className="d-num">{fmt(rest)}</span>
          </div>
        )}
      </div>
    </div>
  )
}

/** The period's movement: day by day for a week or a month, month by month for longer. */
interface MovementChartProps {
  data: Data
  period: Period
  height?: ChartHeight
}

function MovementChart({ data, period, height = 240 }: MovementChartProps) {
  if (period.range === '1m' || period.range === '7d') {
    return (
      <Bars
        data={data.daily.map(d => ({ label: String(d.day), value: d.expense }))}
        height={height}
        valueLabel="Spent"
        empty={{ title: `Nothing spent ${periodPhrase(period)}` }}
      />
    )
  }
  return (
    <InOutBars
      data={data.multiBarData.map(d => ({ label: d.label, income: d.income, expense: d.expense }))}
      height={height}
      empty={{ title: `Nothing in or out ${periodPhrase(period)}` }}
    />
  )
}

interface OverviewProps {
  data: Data
  period: Period
}

function Overview({ data, period }: OverviewProps) {
  const navigate = useNavigate()
  const [selected, setSelected] = useState<Transaction | null>(null)
  const breakdown = useBreakdown(data)
  const daily = period.range === '1m' || period.range === '7d'
  return (
    <>
      <Figures data={data} period={period} />
      <CashFlow data={data} period={period} onPick={setSelected} />
      <div className="grid grid-cols-12 gap-5 mb-8">
        <Panel
          className="col-span-7"
          title="Where it went"
          meta={
            breakdown.byTag
              ? `${data.tagSegments.length} ${data.tagSegments.length === 1 ? 'tag' : 'tags'}`
              : data.categorySegments.length
                ? `${data.categorySegments.length} ${data.categorySegments.length === 1 ? 'category' : 'categories'}`
                : null
          }
          actions={
            <>
              {breakdown.pick}
              <Btn
                size="sm"
                variant="ghost"
                iconRight={<IChevronRight size={14} />}
                onClick={() => navigate('/insights/spending')}
              >
                Spending
              </Btn>
            </>
          }
        >
          {breakdown.byTag ? <TagBreakdown data={data} /> : <CategoryBreakdown data={data} />}
        </Panel>
        {/* As tall as Where it went beside it, however many categories that
            lists: the chart fills its panel (drawn in a box laid over the
            body, so its own height never decides the row's), 232px at least. */}
        <Panel
          className="col-span-5 flex flex-col"
          bodyClassName="relative flex-1 min-h-[260px]"
          title={daily ? 'Day by day' : 'Month by month'}
          actions={
            <Btn
              size="sm"
              variant="ghost"
              iconRight={<IChevronRight size={14} />}
              onClick={() => navigate('/insights/trend')}
            >
              Trend
            </Btn>
          }
        >
          <div className="absolute left-6 right-6 top-1 bottom-6">
            <MovementChart data={data} period={period} height="100%" />
          </div>
        </Panel>
      </div>
      {data.trivia.length > 0 && (
        <Feather className="-mx-5 mb-8 web-highlights">
          <Highlights items={data.trivia} />
        </Feather>
      )}
      <div className="grid grid-cols-12 gap-5">
        {/* A table cannot stretch, so it keeps its own height (self-start)
            rather than standing in a stretched, half-empty card; the panel
            beside it fills to the taller of the two. */}
        <Panel
          className="col-span-7 self-start"
          title="Top expenses"
          flush
          actions={
            <Btn
              size="sm"
              variant="ghost"
              iconRight={<IChevronRight size={14} />}
              onClick={() => navigate('/insights/spending')}
            >
              All
            </Btn>
          }
        >
          <DataTable
            label="Top expenses"
            rows={data.rankedExpenses.slice(0, 8)}
            rowKey={t => t.id!}
            onRowClick={t => setSelected(t)}
            empty={
              <Empty art="receipt" size="sm" title="No expenses" body={`Nothing spent ${periodPhrase(period)}.`} />
            }
            columns={[
              {
                key: 'date',
                header: 'Date',
                width: 90,
                render: t => <span className="d-cell-muted d-num">{shortDate(t.date)}</span>,
              },
              { key: 'desc', header: 'Description', render: t => <TxDescription tx={t} catMap={data.catMap} /> },
              { key: 'amt', header: 'Amount', width: 140, align: 'right', render: t => <TxAmount tx={t} /> },
            ]}
          />
        </Panel>
        {/* As tall as Top expenses beside it: its rows spread to fill (d-fill-rows). */}
        <Panel className="col-span-5 flex flex-col" bodyClassName="flex-1" title="By account">
          <AccountBreakdown data={data} />
        </Panel>
      </div>
      <TxDetailSheet
        open={!!selected}
        onClose={() => setSelected(null)}
        transaction={selected}
        accounts={data.accounts}
        categories={data.categories}
        onEdit={t => editTransaction(navigate, t, () => setSelected(null))}
      />
    </>
  )
}

interface AccountBreakdownProps {
  data: Data
}

function AccountBreakdown({ data }: AccountBreakdownProps) {
  const rows = data.accountBreakdown
  const max = Math.max(1, ...rows.map(r => r.value))
  if (!rows.length) return <Empty art="wallet" size="sm" title="Nothing spent" />
  return (
    <div className="d-fill-rows">
      {rows.slice(0, 7).map(r => (
        <div key={r.name}>
          <div className="flex items-center gap-3 mb-1.5">
            <AccountTile account={r.acct ?? { name: r.name }} size="sm" />
            <span className="flex-1 truncate text-14 text-[var(--d-text)]">{r.name}</span>
            <span className="text-14 font-semibold d-num">{fmt(r.value)}</span>
          </div>
          <Progress value={(r.value / max) * 100} color={r.color} />
        </div>
      ))}
    </div>
  )
}

interface SpendingProps {
  data: Data
  period: Period
}

function Spending({ data, period }: SpendingProps) {
  const navigate = useNavigate()
  const why = useWhyOver(period)
  const [selected, setSelected] = useState<Transaction | null>(null)
  const breakdown = useBreakdown(data)
  const counts = useMemo(() => {
    const n: Record<string, number> = {}
    for (const t of data.expenses) n[t.category as string] = (n[t.category as string] ?? 0) + 1
    return n
  }, [data.expenses])
  return (
    <>
      <Figures data={data} period={period} />
      {/* Every expense sits under By category, in the same column: the list
          a category's row is a total of. Beside them, the two summaries,
          at their own heights. */}
      <div className="grid grid-cols-12 gap-5 mb-8 items-start">
        <div className="col-span-7 min-w-0 flex flex-col gap-5">
          <Panel title={breakdown.byTag ? 'By tag' : 'By category'} actions={breakdown.pick} flush>
            {breakdown.byTag ? (
              <DataTable
                label="Spending by tag"
                rows={data.tagSegments}
                rowKey={t => t.name}
                onRowClick={t => navigate(`/tags/${encodeURIComponent(t.name)}`)}
                columns={[
                  {
                    key: 'name',
                    header: 'Tag',
                    render: t => <span className="truncate font-medium">#{t.name}</span>,
                  },
                  {
                    key: 'share',
                    header: 'Share',
                    width: 200,
                    optional: true,
                    render: t => {
                      const pct = (t.value / (data.totalSpent || 1)) * 100
                      return (
                        <span className="flex items-center gap-3">
                          <Progress className="flex-1" value={pct} />
                          <span className="w-10 text-right text-13 d-num d-cell-muted">{Math.round(pct)}%</span>
                        </span>
                      )
                    },
                  },
                  {
                    key: 'count',
                    header: 'Rows',
                    width: 80,
                    optional: true,
                    align: 'right',
                    render: t => <span className="d-num d-cell-muted">{t.count}</span>,
                  },
                  {
                    key: 'amt',
                    header: 'Spent',
                    width: 140,
                    align: 'right',
                    render: t => <span className="d-num font-semibold">{fmt(t.value)}</span>,
                  },
                ]}
              />
            ) : (
              <DataTable
                label="Spending by category"
                rows={data.categorySegments}
                rowKey={c => c.name}
                onRowClick={c => navigate(`/categories/${encodeURIComponent(c.name)}`)}
                empty={
                  <Empty
                    art="receipt"
                    size="sm"
                    title="Nothing spent"
                    body={`Nothing spent ${periodPhrase(period)}.`}
                  />
                }
                columns={[
                  {
                    key: 'name',
                    header: 'Category',
                    render: c => (
                      <span className="flex items-center gap-3 min-w-0">
                        <CategoryTile cat={data.catMap[c.name] ?? c} size="sm" />
                        <span className="truncate font-medium">{c.name}</span>
                      </span>
                    ),
                  },
                  {
                    key: 'share',
                    header: 'Share',
                    width: 200,
                    optional: true,
                    render: c => {
                      const pct = (c.value / (data.totalSpent || 1)) * 100
                      return (
                        <span className="flex items-center gap-3">
                          <Progress className="flex-1" value={pct} color={c.color} />
                          <span className="w-10 text-right text-13 d-num d-cell-muted">{Math.round(pct)}%</span>
                        </span>
                      )
                    },
                  },
                  {
                    key: 'count',
                    header: 'Rows',
                    width: 80,
                    optional: true,
                    align: 'right',
                    render: c => <span className="d-num d-cell-muted">{counts[c.name] ?? 0}</span>,
                  },
                  {
                    key: 'amt',
                    header: 'Spent',
                    width: 140,
                    align: 'right',
                    render: c => <span className="d-num font-semibold">{fmt(c.value)}</span>,
                  },
                ]}
              />
            )}
          </Panel>
          <Panel
            title="Every expense"
            meta={`${data.rankedExpenses.length.toLocaleString('en-PH')} ${data.rankedExpenses.length === 1 ? 'row' : 'rows'}, biggest first`}
            flush
          >
            <DataTable
              label="Every expense"
              rows={data.rankedExpenses}
              rowKey={t => t.id!}
              onRowClick={t => setSelected(t)}
              empty={
                <Empty art="receipt" size="sm" title="No expenses" body={`Nothing spent ${periodPhrase(period)}.`} />
              }
              columns={[
                {
                  key: 'date',
                  header: 'Date',
                  width: 90,
                  render: t => <span className="d-cell-muted d-num">{shortDate(t.date)}</span>,
                },
                { key: 'desc', header: 'Description', render: t => <TxDescription tx={t} catMap={data.catMap} /> },
                {
                  key: 'acct',
                  header: 'Account',
                  width: 170,
                  optional: true,
                  render: t => <TxAccount tx={t} acctMap={data.acctMap} />,
                },
                { key: 'amt', header: 'Amount', width: 130, align: 'right', render: t => <TxAmount tx={t} /> },
              ]}
            />
          </Panel>
        </div>
        <div className="col-span-5 flex flex-col gap-5">
          {why && (
            /* The title is a sentence with a figure in it, so it takes a second line rather than being cut. */
            <Panel
              title={<span className="block whitespace-normal text-balance py-4">{whyTitle(why)}</span>}
              flush
              bodyClassName="px-2 pb-2"
            >
              <WhyRows why={why} />
            </Panel>
          )}
          <Panel title="Where it went">
            <CategoryBreakdown data={data} limit={5} />
          </Panel>
          <Panel title="By account">
            <AccountBreakdown data={data} />
          </Panel>
        </div>
      </div>
      <TxDetailSheet
        open={!!selected}
        onClose={() => setSelected(null)}
        transaction={selected}
        accounts={data.accounts}
        categories={data.categories}
        onEdit={t => editTransaction(navigate, t, () => setSelected(null))}
      />
    </>
  )
}

interface TrendProps {
  data: Data
  period: Period
}

function Trend({ data, period }: TrendProps) {
  const navigate = useNavigate()
  const daily = period.range === '1m' || period.range === '7d'
  const { settings } = useTrendSettings()
  /* What the toggle was last set to, kept across periods: until it is
     touched, the chart opens on what the Trend settings say. */
  const [picked, setPicked] = useState<TrendSeriesKey[] | null>(null)
  const series = picked ?? settings.series
  const { series: trend, grain } = useTrend(data, period, settings.grain)
  const lived = data.lived
  const avg = lived.length ? lived.reduce((t, d) => t + d.expense, 0) / lived.length : 0
  const peak = lived.reduce<(typeof lived)[number] | null>((p, d) => (d.expense > (p?.expense ?? 0) ? d : p), null)
  const quiet = lived.filter(d => d.expense === 0).length
  const phrase = periodPhrase(period)
  const empty = {
    title:
      series.length > 1
        ? `Nothing in or out ${phrase}`
        : series[0] === 'income'
          ? `Nothing came in ${phrase}`
          : series[0] === 'expenses'
            ? `Nothing spent ${phrase}`
            : `Nothing in or out ${phrase}`,
  }
  const key = (k: TrendSeriesKey, text: string) => (
    <span className="inline-flex items-center gap-1.5">
      <span className="d-swatch" style={{ background: TREND_COLORS[k] }} />
      {text}
    </span>
  )
  return (
    <>
      <Figures data={data} period={period} />
      <Panel
        className="mb-5"
        title={grainTitle(grain, period.range, data.multiBarData)}
        actions={
          <>
            <MultiSegmented
              label="Show"
              value={series}
              onChange={setPicked}
              options={[
                { value: 'expenses', label: key('expenses', 'Spent') },
                { value: 'income', label: key('income', 'Came in') },
                { value: 'netflow', label: key('netflow', 'Net') },
              ]}
            />
            <Btn
              variant="ghost"
              icon={<ISliders size={16} />}
              label="Trend settings"
              onClick={() => navigate(TREND_SETTINGS_PATH)}
            />
          </>
        }
      >
        {/* Drawn afresh for each period, lines and style, never morphed from the last: a half-finished morph is how a stale line got left on screen. */}
        <TrendPlot
          key={`${period.range}-${period.month ?? ''}-${series.join()}-${settings.chart}-${grain}`}
          trend={trend}
          series={series}
          settings={settings}
          height={300}
          empty={empty}
        />
      </Panel>
      {daily ? (
        <div className="grid grid-cols-3 gap-5">
          <Stat
            oneLine
            label="Average a day"
            value={<Roll id="insights:avg-day" value={avg} />}
            note={`Over ${lived.length} ${lived.length === 1 ? 'day' : 'days'} so far`}
          />
          <Stat
            oneLine
            label="Biggest day"
            value={peak ? <Roll id="insights:biggest-day" value={peak.expense} /> : '—'}
            note={peak ? peak.label : ' '}
          />
          <Stat oneLine label="Days with no spending" value={String(quiet)} note={`Of ${lived.length}`} />
        </div>
      ) : (
        <Panel title="Each month" flush>
          <DataTable
            label="Each month"
            rows={[...data.multiBarData].reverse()}
            rowKey={r => r.label}
            columns={[
              { key: 'm', header: 'Month', render: r => <span className="font-medium">{r.label}</span> },
              {
                key: 'in',
                header: 'Came in',
                width: 160,
                align: 'right',
                render: r => <span className="d-num d-pos">{fmt(r.income)}</span>,
              },
              {
                key: 'out',
                header: 'Spent',
                width: 160,
                align: 'right',
                render: r => <span className="d-num">{fmt(r.expense)}</span>,
              },
              {
                key: 'net',
                header: 'Net',
                width: 160,
                align: 'right',
                render: r => {
                  const n = r.income - r.expense
                  return (
                    <span className={`d-num font-semibold ${n < 0 ? 'd-neg' : 'd-pos'}`}>
                      {n < 0 ? '−' : '+'}
                      {fmt(Math.abs(n))}
                    </span>
                  )
                },
              },
            ]}
          />
        </Panel>
      )}
    </>
  )
}

function NetWorth() {
  const kept = useInsightsState()
  const range = kept.net ?? '6m'
  const series = useNetWorthSeries(range)
  const { current, txs, debts, includeDebts } = series
  const ends = useMemo(
    () => (current == null || !txs.length ? [] : monthEnds({ txs, current, months: 12, debts, includeDebts })),
    [current, txs, debts, includeDebts],
  )
  const chart = series.data.map(d => ({ label: d.day, value: d.value }))
  const change = chart.length > 1 ? chart[chart.length - 1].value - chart[0].value : 0
  // A month is only ever picked for a change it has, so the best's change is there.
  const best = ends.reduce<(typeof ends)[number] | null>(
    (b, m) => (m.change != null && (b == null || m.change > b.change!) ? m : b),
    null,
  )
  // This month's move: the figure's own context.
  const thisMonth = ends[0]?.change ?? null
  if (series.loading)
    return (
      <>
        <StatsSkeleton count={3} />
        <ChartPanelSkeleton height={300} className="mb-5" />
        <PanelSkeleton rows={6} />
      </>
    )
  return (
    <>
      <div className="grid grid-cols-3 gap-5 mb-8">
        <Stat
          oneLine
          label="Net worth now"
          value={current == null ? '—' : <Money value={current} roll="insights:net-worth" />}
          note={
            thisMonth == null
              ? 'Every account at today’s rate'
              : Math.abs(thisMonth) < 0.005
                ? 'No change this month'
                : `${thisMonth > 0 ? '↑' : '↓'} ${fmt(Math.abs(thisMonth))} this month`
          }
        />
        <Stat
          oneLine
          label={`Change ${NET_RANGE_WORDS[range as keyof typeof NET_RANGE_WORDS] ?? ''}`}
          value={<Roll id="insights:net-worth-change" value={change} format={signedFmt} />}
          tone={change < 0 ? 'neg' : change > 0 ? 'pos' : null}
          note={
            !chart[0]
              ? ' '
              : Math.abs(chart[0].value) > 0.005 && change !== 0
                ? `${change > 0 ? '↑' : '↓'} ${Math.round((Math.abs(change) / Math.abs(chart[0].value)) * 100)}% from ${fmt(chart[0].value)}`
                : `From ${fmt(chart[0].value)}`
          }
        />
        <Stat
          oneLine
          label="Best month"
          value={
            best ? <Roll id="insights:best-month" value={Math.max(0, best.change!)} format={v => `+${fmt(v)}`} /> : '—'
          }
          note={best ? monthName(best.key) : ' '}
        />
      </div>
      <Panel
        className="mb-5"
        title="Net worth over time"
        actions={
          <Segmented
            label="Range"
            value={range}
            onChange={v => setInsights({ net: v })}
            options={NET_RANGES.map(r => ({ value: r.key, label: r.key === 'all' ? 'All' : r.key.toUpperCase() }))}
          />
        }
      >
        <AreaTrend
          data={chart}
          height={300}
          valueLabel="Net worth"
          empty={{ title: 'No history yet', body: 'It draws as you log transactions.' }}
        />
      </Panel>
      <Panel title="Month by month" meta="At month end" flush>
        <DataTable
          label="Net worth by month"
          rows={ends}
          rowKey={m => m.key}
          empty={<Empty art="chartFlat" size="sm" title="Not enough history yet" />}
          columns={[
            { key: 'm', header: 'Month', render: m => <span className="font-medium">{monthName(m.key)}</span> },
            {
              key: 'v',
              header: 'Net worth',
              width: 180,
              align: 'right',
              render: m => <Money value={m.value} className="font-medium" />,
            },
            {
              key: 'c',
              header: 'Change',
              width: 180,
              align: 'right',
              render: m =>
                m.change == null ? (
                  <span className="d-cell-faint">—</span>
                ) : (
                  <span className={`d-num font-semibold ${m.change < 0 ? 'd-neg' : 'd-pos'}`}>
                    {m.change < 0 ? '−' : '+'}
                    {fmt(Math.abs(m.change))}
                  </span>
                ),
            },
          ]}
        />
      </Panel>
    </>
  )
}

/** "2026-08" as "August 2026". */
function monthName(key: string) {
  const [y, m] = key.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

function Forecast() {
  const navigate = useNavigate()
  const base = useBaseCurrency()
  const kept = useInsightsState()
  const range = AHEAD_RANGES.find(r => r.key === kept.ahead) ?? AHEAD_RANGES[0]
  const { forecast, settings } = useForecast(range.days, Math.min(60, Math.max(14, Math.round(range.days / 3))))
  const left = useLeftToSpend()
  const showBand = settings.band && settings.spend !== 'custom'
  const categories = useTable('categories', [])
  const accounts = useTable('accounts', [])
  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])
  const acctMap = useMemo(() => Object.fromEntries((accounts ?? []).map(a => [a.name, a])), [accounts])
  const short = (d: Date) => d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })

  const data = useMemo(() => {
    if (!forecast) return []
    const past = (forecast.past ?? []).slice(0, -1).map(d => ({ day: short(d.date), iso: d.iso, past: d.balance }))
    const ahead = forecast.days.map((d, i) => ({
      day: i === 0 ? 'Today' : short(d.date),
      iso: d.iso,
      value: d.balance,
      ...(showBand ? { band: [d.low, d.high] as [number, number] } : {}),
      ...(i === 0 ? { past: forecast.start } : {}),
    }))
    return [...past, ...ahead]
  }, [forecast, showBand])

  if (!forecast || !left)
    return (
      <>
        <StatsSkeleton />
        <ChartPanelSkeleton height={300} className="mb-5" />
        <PanelSkeleton rows={5} />
      </>
    )
  const neg = forecast.firstNegative
  const low = forecast.lowest
  const color = neg ? MONEY_OUT : forecast.firstBelowFloor ? CAVEAT : MONEY_IN
  return (
    <>
      <div className="d-stats grid grid-cols-4 gap-5 mb-8">
        <LeftStat l={left} />
        <Stat
          label="Tightest day"
          value={low ? <Money value={low.balance} colour roll="insights:lowest-point" /> : '—'}
          note={low ? `On ${short(low.date)}` : ' '}
        />
        <Stat
          label="Everyday spending"
          value={forecast.dailySpend ? <Roll id="insights:everyday" value={forecast.dailySpend} /> : '—'}
          note={
            forecast.dailySpend
              ? `A day, ${settings.spend === 'custom' ? 'set by you' : settings.spend === 'cautious' ? 'from a busier week' : 'from your usual week'}`
              : settings.spend === 'custom'
                ? 'Set to none'
                : 'Needs a few weeks of spending'
          }
        />
        <Stat
          label="Coming in"
          value={
            <Roll
              id="insights:coming-in"
              value={forecast.events.filter(e => e.sign > 0).reduce((t, e) => t + Math.abs(e.amount), 0)}
            />
          }
          note={forecast.hasIncome ? `Next ${range.days} days` : 'No pay found yet'}
        />
      </div>
      <Panel
        className="mb-5"
        title="Your money ahead"
        meta={neg ? `Runs short on ${short(neg.date)}` : 'Stays above zero'}
        actions={
          <>
            <Segmented
              label="Ahead"
              value={range.key}
              onChange={v => setInsights({ ahead: v })}
              options={AHEAD_RANGES.map(r => ({ value: r.key, label: r.label }))}
            />
            <Btn
              variant="ghost"
              icon={<ISliders size={16} />}
              label="Forecast settings"
              onClick={() => navigate(FORECAST_SETTINGS_PATH)}
            />
          </>
        }
      >
        <div className="-mx-5">
          <ForecastChart
            data={data}
            todayIndex={Math.max(0, (forecast.past?.length ?? 1) - 1)}
            color={color}
            currency={base}
            rangeKey={range.key}
            floor={forecast.floor}
            lowest={low}
            band={showBand}
          />
        </div>
      </Panel>
      <Panel title="Coming up" meta={`${forecast.events.length} in the next ${range.days} days`} flush>
        <DataTable
          label="Coming up"
          rows={forecast.events}
          rowKey={e => e.key}
          empty={
            <Empty art="calendar" size="sm" title="Nothing scheduled" body="Bills and pay on Recurring show here." />
          }
          columns={[
            {
              key: 'd',
              header: 'Date',
              width: 110,
              render: e => <span className="d-num d-cell-muted">{short(e.date)}</span>,
            },
            {
              key: 'n',
              header: 'What',
              render: e => (
                <span className="flex items-center gap-3 min-w-0">
                  {e.kind === 'card' || e.kind === 'loan' ? (
                    <AccountTile account={acctMap[e.name] ?? { name: e.name }} size="sm" />
                  ) : (
                    <CategoryTile
                      cat={(e.category && catMap[e.category]) || { name: e.name, color: QUIET }}
                      size="sm"
                    />
                  )}
                  <MiddleTruncate text={e.name} className="font-medium" />
                  {e.overdue && <span className="d-badge d-badge-neg">Overdue</span>}
                  {e.learned && <span className="d-badge d-badge-accent">Usual pay</span>}
                </span>
              ),
            },
            {
              key: 'k',
              header: 'Kind',
              width: 150,
              optional: true,
              render: e => (
                <span className="d-cell-muted">
                  {e.kind === 'card'
                    ? 'Card statement'
                    : e.kind === 'loan'
                      ? 'Loan payment'
                      : e.kind === 'income'
                        ? 'Income'
                        : e.kind === 'debt'
                          ? 'Debt'
                          : 'Bill'}
                </span>
              ),
            },
            {
              key: 'a',
              header: 'Amount',
              width: 150,
              align: 'right',
              render: e => (
                <span className={`d-num font-semibold ${e.sign > 0 ? 'd-pos' : ''}`}>
                  {e.sign > 0 ? '+' : '−'}
                  {fmt(Math.abs(e.amount))}
                </span>
              ),
            },
          ]}
        />
      </Panel>
      <p className="mt-4 text-13 text-[var(--d-text-3)]">
        <Link to={FORECAST_SETTINGS_PATH} className="d-link">
          Forecast settings
        </Link>
      </p>
    </>
  )
}
