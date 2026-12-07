/**
 * How the Trend chart in Insights is drawn - the sliders beside it write
 * these, and the phone's Trend page and the desktop's Trend tab both read
 * them, so the two draw the same chart.
 *
 * Kept in meta as one object, carried by backups (features/backup/lib/backup.ts), and synced
 * through user_preferences (029), as the forecast's settings are, so a chart
 * set up on the laptop is the same on the phone.
 */

/** The meta key the settings are kept under. */
export const TREND_SETTINGS_KEY = 'trendSettings'

/** Where the settings are changed: a page on the phone, a panel on the desktop. */
export const TREND_SETTINGS_PATH = '/insights/trend/settings'

export type TrendSeriesKey = 'expenses' | 'income' | 'netflow'

export interface TrendSettings {
  /** How the money is drawn: a line, a line with a soft fill under it, or bars. */
  chart: 'line' | 'area' | 'bars'
  /** What the chart shows - one or more, drawn over each other, in a fixed order. */
  series: TrendSeriesKey[]
  /** How much time one point covers; auto is a day up to 1M and a month beyond. */
  grain: 'auto' | 'day' | 'week' | 'month'
  /** Curve the line through the points, rather than joining them with straight strokes. */
  smooth: boolean
  /** A dot on every point of a line. */
  points: boolean
  /** A dashed line at the period's average. */
  average: boolean
}

export const DEFAULT_TREND_SETTINGS: TrendSettings = {
  chart: 'line',
  series: ['expenses'],
  grain: 'auto',
  smooth: true,
  points: false,
  average: false,
}

export const TREND_CHARTS = ['line', 'area', 'bars'] as const
/** In the order they are drawn, listed and toggled. */
export const TREND_SERIES = ['expenses', 'income', 'netflow'] as const
export const TREND_GRAINS = ['auto', 'day', 'week', 'month'] as const

/** A stored object, its fields still unknown. */
function isRecord(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object'
}

/** Whether a stored value is one of a list's members, narrowed to it. */
function isOneOf<T>(list: ReadonlyArray<T>, x: unknown): x is T {
  const wide: ReadonlyArray<unknown> = list
  return wide.includes(x)
}

/**
 * The series a stored value names: a list, or - from before the chart could
 * show several - a single name. Anything unknown is dropped, a repeat is
 * counted once, and the order is always the canonical one, so two devices
 * that picked the same lines in a different order store the same thing. Nothing
 * valid left means the default: a chart of no lines is not a setting.
 */
function readSeries(value: unknown): TrendSeriesKey[] {
  const named: unknown[] = Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
  const picked = TREND_SERIES.filter(k => named.includes(k))
  return picked.length ? picked : [...DEFAULT_TREND_SETTINGS.series]
}

/**
 * Stored settings, with anything missing or unknown put back to its default -
 * a row written by a newer version, or by hand, can never break the chart.
 *
 * @param value  what meta holds, or nothing
 */
export function readTrendSettings(value: unknown): TrendSettings {
  const v: Record<string, unknown> = isRecord(value) ? value : {}
  const d = DEFAULT_TREND_SETTINGS
  const bool = (x: unknown, dflt: boolean): boolean => (typeof x === 'boolean' ? x : dflt)
  return {
    chart: isOneOf(TREND_CHARTS, v.chart) ? v.chart : d.chart,
    series: readSeries(v.series),
    grain: isOneOf(TREND_GRAINS, v.grain) ? v.grain : d.grain,
    smooth: bool(v.smooth, d.smooth),
    points: bool(v.points, d.points),
    average: bool(v.average, d.average),
  }
}
