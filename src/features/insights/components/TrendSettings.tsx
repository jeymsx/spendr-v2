import { Activity, ArrowDownLeft, ArrowUpRight, Dotpoints01, Minus, Scales02 } from '@untitledui/icons'

import { useInsightsData } from '@/features/insights/hooks/useInsightsData'
import useTrendSettings, { saveTrendSettings } from '@/features/insights/hooks/useTrendSettings'
import { usePeriod } from '@/features/insights/lib/period'
import { useTrend } from '@/features/insights/lib/trendData'
import { TREND_SERIES } from '@/features/insights/lib/trendSettings'
import { SettingsRow } from '@/features/settings/components/Shared'
import { RowDivider, RowIcon, SectionCard, SectionHeader } from '@/features/settings/components/Shared'
import SubPage from '@/shared/components/SubPage'
import { useBack } from '@/shared/hooks/useBack'
import Card from '@/shared/ui/Card'
import Segmented from '@/shared/ui/Segmented'
import Skeleton from '@/shared/ui/Skeleton'
import Switch from '@/shared/ui/Switch'

import { TREND_HEIGHT, TREND_NAMES, TrendChart } from './Charts'
import { TrendEmpty, trendTitle } from './Trend'

import type { TrendSeriesKey, TrendSettings as TrendSettingsValue } from '@/features/insights/lib/trendSettings'

/** What an Untitled UI glyph takes: its own props are not exported. */
type GlyphProps = React.SVGProps<SVGSVGElement> & { size?: number }

/** An Untitled UI glyph at the settings rows' size and weight. */
const ico = (Cmp: React.ComponentType<GlyphProps>) => <Cmp size={18} strokeWidth={1.8} aria-hidden="true" />

/** What each line is, and the tile it sits on - the colours the chart draws them in. */
const LINES = {
  expenses: { color: 'red', icon: ArrowUpRight, note: 'Money going out' },
  income: { color: 'green', icon: ArrowDownLeft, note: 'Money coming in' },
  netflow: { color: 'blue', icon: Scales02, note: 'Income less expenses' },
} as const

/**
 * How the Trend chart is drawn: a line, a line with a fill, or bars; which of
 * its lines are on; how much time a point covers; and the small things - a
 * curve, a dot on every point, a line at the average.
 *
 * The chart at the top is the Trend chart itself, for the period Insights is
 * on, so every change shows at once and nothing is a promise to go and check.
 * Each change saves as it is made, and travels to the other devices
 * (features/insights/lib/trendSettings.ts).
 */
export default function TrendSettings() {
  const back = useBack('/insights/trend')
  const { settings, ready } = useTrendSettings()
  const { period } = usePeriod()
  const data = useInsightsData(period)
  const { series: trend } = useTrend(data, period, settings.grain)
  const drawn = settings.series.some(k => trend[k].some(p => p.value != null && p.value !== 0))

  const set = (patch: Partial<TrendSettingsValue>) => {
    saveTrendSettings(patch).catch(e => console.error('[TrendSettings] save failed:', e))
  }
  /* One line always stays on: the last switch cannot be turned off. */
  const lineOn = (key: TrendSeriesKey, on: boolean) => {
    set({ series: TREND_SERIES.filter(k => (k === key ? on : settings.series.includes(k))) })
  }

  return (
    <SubPage title="Trend settings" onBack={back}>
      {/* ── The chart, as it will be drawn ── */}
      <section className="px-5">
        <Card className="pt-4 pb-3">
          <p className="px-5 mb-2 text-12 font-semibold text-slate-500 dark:text-slate-400">{trendTitle(period)}</p>
          {data.loading || !ready ? (
            <div className="px-5">
              <Skeleton className="rounded-2xl" style={{ height: TREND_HEIGHT }} />
            </div>
          ) : drawn ? (
            <TrendChart
              trend={trend}
              series={settings.series}
              settings={settings}
              animKey={`${period.range}|${settings.series.join()}|${settings.chart}|${settings.grain}`}
            />
          ) : (
            <TrendEmpty kind={settings.series.length === 1 ? settings.series[0] : 'netflow'} height={TREND_HEIGHT} />
          )}
        </Card>
      </section>

      {/* ── How it is drawn ── */}
      <div className="mt-7">
        <SectionHeader>Chart</SectionHeader>
        <div className="mx-5">
          <Segmented
            options={[
              { value: 'line', label: 'Line' },
              { value: 'area', label: 'Area' },
              { value: 'bars', label: 'Bars' },
            ]}
            value={settings.chart}
            onChange={(v: TrendSettingsValue['chart']) => set({ chart: v })}
          />
        </div>
      </div>

      {/* ── Which lines ── */}
      <div className="mt-7">
        <SectionHeader>Shows</SectionHeader>
        <SectionCard>
          {TREND_SERIES.map((key, i) => {
            const on = settings.series.includes(key)
            const line = LINES[key]
            return (
              <div key={key}>
                {i > 0 && <RowDivider />}
                <SettingsRow
                  iconEl={<RowIcon color={line.color}>{ico(line.icon)}</RowIcon>}
                  label={TREND_NAMES[key]}
                  sublabel={line.note}
                  right={
                    <Switch
                      on={on}
                      disabled={on && settings.series.length === 1}
                      onChange={v => lineOn(key, v)}
                      label={TREND_NAMES[key]}
                    />
                  }
                />
              </div>
            )
          })}
        </SectionCard>
        <p className="mt-3 px-5 text-12 text-slate-500 dark:text-slate-400">Turn on more than one to compare them.</p>
      </div>

      {/* ── How much time a point covers ── */}
      <div className="mt-7">
        <SectionHeader>One point per</SectionHeader>
        <div className="mx-5">
          <Segmented
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
            ]}
            value={settings.grain}
            onChange={(v: TrendSettingsValue['grain']) => set({ grain: v })}
          />
          <p className="mt-2 px-1 text-12 text-slate-500 dark:text-slate-400">Auto: days up to 1M, then months.</p>
        </div>
      </div>

      {/* ── The small things ── */}
      <div className="mt-7">
        <SectionHeader>Details</SectionHeader>
        <SectionCard>
          {settings.chart !== 'bars' && (
            <>
              <SettingsRow
                iconEl={<RowIcon color="blue">{ico(Activity)}</RowIcon>}
                label="Curved line"
                sublabel="Round off the corners"
                right={<Switch on={settings.smooth} onChange={v => set({ smooth: v })} label="Curved line" />}
              />
              <RowDivider />
              <SettingsRow
                iconEl={<RowIcon color="violet">{ico(Dotpoints01)}</RowIcon>}
                label="Dots"
                sublabel="A dot on every point"
                right={<Switch on={settings.points} onChange={v => set({ points: v })} label="Dots" />}
              />
              <RowDivider />
            </>
          )}
          <SettingsRow
            iconEl={<RowIcon color="amber">{ico(Minus)}</RowIcon>}
            label="Average"
            sublabel="A dashed line across it"
            right={<Switch on={settings.average} onChange={v => set({ average: v })} label="Average" />}
          />
        </SectionCard>
        <p className="mt-3 px-5 text-12 text-slate-500 dark:text-slate-400">These follow you to your other devices.</p>
      </div>
    </SubPage>
  )
}
