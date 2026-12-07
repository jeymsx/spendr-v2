import { useMemo } from 'react'
import { Navigate, useParams } from 'react-router-dom'

import { addMonths, monthKeyOf, monthLabel, parseMonth, recapMonths } from '@/features/recap/lib/recap'
import { readRecapInputs, recapFrom } from '@/features/recap/lib/recapData'
import { recapPalette } from '@/features/recap/lib/theme'
import SubPage from '@/shared/components/SubPage'
import useBack from '@/shared/hooks/useBack'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import { useTheme } from '@/shared/providers/ThemeContext'
import EmptyState from '@/shared/ui/EmptyState'

import RecapStory, { RecapBackdrop } from './RecapStory'

/** "2026-09", and nothing else: a real month, zero-padded. */
const MONTH_PARAM = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * /recap/2026-09, or /recap for the latest month there is one for.
 *
 * Loads what the recap needs (recapData.ts), works the month out once
 * (features/recap/lib/recap.ts), and hands the figures to the story. A month that is not
 * over yet, or that has nothing in it, gets a plain page saying which,
 * instead of an empty story.
 *
 * /recap on its own becomes the latest month's address, so what is on screen
 * always has a URL of its own - a reload a month later still shows the month
 * it showed. An address that is not a month at all goes back to /recap.
 */
export default function RecapPage() {
  const { month: param } = useParams()
  const currency = useBaseCurrency()
  const { theme, accentColor } = useTheme()
  const tone = theme === 'dark' ? 'dark' : 'light'

  const inputs = useLiveQuery(() => readRecapInputs(), [], undefined)
  const available = useMemo(() => (inputs ? recapMonths(inputs.transactions) : []), [inputs])
  const month = param && MONTH_PARAM.test(param) ? param : null

  const recap = useMemo(() => {
    if (!inputs || !month || !available.includes(month)) return null
    return recapFrom(inputs, { month, currency })
  }, [inputs, month, available, currency])

  /* Back where you came from - or, opened from a notification with nothing
     behind it, to Insights, where the recap lives. */
  const close = useBack('/insights')

  if (param && !month) return <Navigate to="/recap" replace />
  if (!inputs) return <RecapBackdrop pal={recapPalette(accentColor, tone)} />
  if (!param && available[0]) return <Navigate to={`/recap/${available[0]}`} replace />

  if (!recap) {
    return (
      <SubPage title="Wrapped" onBack={close}>
        <EmptyState className="mt-10" art="sparkles" {...emptyCopy(month)} />
      </SubPage>
    )
  }

  return (
    <RecapStory
      key={recap.month}
      recap={recap}
      currency={currency}
      accent={accentColor}
      theme={tone}
      name={inputs.name || undefined}
      plan={inputs.yearPlan && inputs.yearPlan.year === parseMonth(recap.month).year ? inputs.yearPlan : null}
      onClose={close}
    />
  )
}

/**
 * Why there is no story to show: none yet at all, a month still running (or
 * not begun), or a month gone by with nothing logged in it.
 */
function emptyCopy(month: string | null): { title: string; body: string } {
  if (!month) {
    return {
      title: 'No Wrapped yet',
      body: 'Your first one is ready on the 1st, once a month has something logged in it.',
    }
  }
  const now = new Date()
  if (month >= monthKeyOf(now)) {
    const { year, month: m } = parseMonth(addMonths(month, 1))
    const ready = new Date(year, m, 1).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    return { title: `No Wrapped for ${monthLabel(month, now)} yet`, body: `It will be ready on ${ready}.` }
  }
  return { title: `No Wrapped for ${monthLabel(month, now)}`, body: 'Nothing was logged that month.' }
}
