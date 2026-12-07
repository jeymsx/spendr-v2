import { INCOME_LOOKBACKS } from './incomeStreams'

import type { LookbackKey } from './incomeStreams'

/**
 * How the forecast is worked out and what its page shows - the Forecast
 * settings page writes these, and every forecast in the app reads them
 * (Home's "Next 30 days", the Insights tile, the Forecast page and the
 * running-short notifications), so none of them can disagree.
 *
 * Kept in meta as one object, carried by backups (features/backup/lib/backup.ts), and synced
 * with the floor through user_preferences (025), so the phone and the laptop
 * forecast the same way.
 */

/** The meta key the settings are kept under. */
export const FORECAST_SETTINGS_KEY = 'forecastSettings'
/** The meta key the floor is kept under - here, not in the hook, so the sync can read it. */
export const FORECAST_FLOOR_KEY = 'forecastFloor'

export interface ForecastSettings {
  /** Where pay comes from. */
  income: 'recurring' | 'history' | 'both'
  /** How far back pay is looked for. */
  lookback: LookbackKey
  /** Count income that keeps no rhythm, as a daily average. */
  occasional: boolean
  /** How everyday spending is estimated. */
  spend: 'typical' | 'cautious' | 'custom'
  /** Everyday spending per day, for 'custom'. */
  customDaily: number
  /** Count savings accounts in the starting balance. */
  savings: boolean
  /** Draw the likely range around the line. */
  band: boolean
  /** Draw the recent days before today. */
  past: boolean
  /** Found pay you said is not pay, by stream key. */
  ignored: string[]
}

export const DEFAULT_FORECAST_SETTINGS: ForecastSettings = {
  /* Both: pay on Recurring where you have set it up, and pay the ledger
     shows where you have not - the whole reason reading history exists is
     that most people never type their salary in twice. */
  income: 'both',
  lookback: '6m',
  occasional: false,
  spend: 'typical',
  customDaily: 0,
  savings: true,
  band: true,
  past: true,
  ignored: [],
}

const INCOME: ReadonlyArray<ForecastSettings['income']> = ['recurring', 'history', 'both']
const SPEND: ReadonlyArray<ForecastSettings['spend']> = ['typical', 'cautious', 'custom']

/** A stored object, its fields still unknown. */
function isRecord(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object'
}

/** Whether a stored value is one of a list's members, narrowed to it. */
function isOneOf<T>(list: ReadonlyArray<T>, x: unknown): x is T {
  const wide: ReadonlyArray<unknown> = list
  return wide.includes(x)
}

/** Whether a stored lookback is one INCOME_LOOKBACKS offers. */
function isLookback(x: unknown): x is ForecastSettings['lookback'] {
  return INCOME_LOOKBACKS.some(l => l.key === x)
}

/**
 * Stored settings, with anything missing or unknown put back to its default -
 * a row written by a newer version, or by hand, can never break the forecast.
 *
 * @param value  what meta holds, or nothing
 */
export function readForecastSettings(value: unknown): ForecastSettings {
  const v: Record<string, unknown> = isRecord(value) ? value : {}
  const d = DEFAULT_FORECAST_SETTINGS
  const bool = (x: unknown, dflt: boolean): boolean => (typeof x === 'boolean' ? x : dflt)
  return {
    income: isOneOf(INCOME, v.income) ? v.income : d.income,
    lookback: isLookback(v.lookback) ? v.lookback : d.lookback,
    occasional: bool(v.occasional, d.occasional),
    spend: isOneOf(SPEND, v.spend) ? v.spend : d.spend,
    customDaily:
      Number.isFinite(Number(v.customDaily)) && Number(v.customDaily) > 0
        ? Math.round(Number(v.customDaily) * 100) / 100
        : 0,
    savings: bool(v.savings, d.savings),
    band: bool(v.band, d.band),
    past: bool(v.past, d.past),
    ignored: Array.isArray(v.ignored)
      ? [...new Set(v.ignored.filter((k: unknown): k is string => typeof k === 'string' && k !== ''))].slice(0, 50)
      : [],
  }
}

/**
 * The part of the settings the forecast itself takes (features/insights/lib/forecast.ts
 * buildForecast); `band` and `past` are only about how the page draws it.
 */
export function forecastOptions(s: ForecastSettings) {
  return {
    income: s.income,
    incomeLookbackDays: INCOME_LOOKBACKS.find(l => l.key === s.lookback)?.days ?? 183,
    occasional: s.occasional,
    spend: s.spend,
    customDaily: s.customDaily,
    countSavings: s.savings,
    ignoredStreams: s.ignored,
  }
}
