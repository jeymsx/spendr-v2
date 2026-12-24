import { useMemo } from 'react'

import {
  FORECAST_FLOOR_KEY,
  FORECAST_SETTINGS_KEY,
  forecastOptions,
  readForecastSettings,
} from '@/features/insights/lib/forecastSettings'
import { leftToSpend } from '@/features/payday/lib/leftToSpend'
import { PAYDAY_PLAN_KEY, readPaydayPlan } from '@/features/payday/lib/paydayPlan'
import useRates from '@/shared/hooks/useRates'
import { useMetaRow, useTable } from '@/shared/hooks/useTable'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'

import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'
import type { PlanAnswers } from '@/features/payday/lib/paydayPlan'

/**
 * Left to spend, kept current as the ledger changes. Null until everything it
 * reads has loaded, so the figure never draws once without the bills and
 * again with them.
 *
 * The one place it is worked out: Home, Insights, the Forecast page, the
 * Budget page and the note behind the greeting all ask here, so they cannot
 * give two answers.
 *
 * @param trying  answers not saved yet, for the plan sheet
 * @param until   and the payday picked there, YYYY-MM-DD
 */
export default function useLeftToSpend(
  trying: PlanAnswers | null = null,
  until: string | null = null,
): LeftToSpend | null {
  const accounts = useTable('accounts')
  const transactions = useTable('transactions')
  const recurring = useTable('recurring')
  const debts = useTable('debts')
  const floorRow = useMetaRow(FORECAST_FLOOR_KEY)
  const settingsRow = useMetaRow(FORECAST_SETTINGS_KEY)
  const planRow = useMetaRow(PAYDAY_PLAN_KEY)
  const base = useBaseCurrency()
  const { table: rates } = useRates()

  return useMemo(() => {
    if (!accounts || !transactions || !recurring || !debts) return null
    if (floorRow === undefined || settingsRow === undefined || planRow === undefined) return null
    return leftToSpend({
      accounts,
      transactions,
      recurring,
      debts,
      base,
      rates,
      floor: Math.max(0, Number(floorRow?.value) || 0),
      options: forecastOptions(readForecastSettings(settingsRow?.value)),
      plan: readPaydayPlan(planRow?.value),
      trying,
      until,
    })
  }, [accounts, transactions, recurring, debts, base, rates, floorRow, settingsRow, planRow, trying, until])
}
