import { useEffect, useMemo } from 'react'
import { Navigate, useParams } from 'react-router-dom'

import { StoryBackdrop } from '@/features/recap/components/StoryShell'
import { readRecapInputs } from '@/features/recap/lib/recapData'
import { yearFrom } from '@/features/recap/lib/year/yearData'
import { YEAR_BACKDROP } from '@/features/recap/lib/year/yearTheme'
import { YEAR_OPENS_DAY, wrappedYear } from '@/features/recap/lib/yearRecap'
import { markYearSeen } from '@/features/recap/lib/yearSeen'
import SubPage from '@/shared/components/SubPage'
import useBack from '@/shared/hooks/useBack'
import { useIsDeveloper } from '@/shared/hooks/useIsDeveloper'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import { useTheme } from '@/shared/providers/ThemeContext'
import EmptyState from '@/shared/ui/EmptyState'

import YearStory from './YearStory'

/**
 * /wrapped/2026: the yearly Wrapped. /wrapped on its own is the latest one out.
 *
 * A year opens on December 26 (yearRecap.ts), with everything logged up to
 * the moment it is opened, and is whole from January 1. Before that the page
 * says when. ?preview opens it any day of the year, for whoever builds
 * Spendr: on a dev server, or signed in as the developer on the live app
 * (shared/lib/developer.ts).
 *
 * While the year is still going its plan is there to look at, and is taken
 * from January 1: it sets real budgets, which would judge this December.
 */
export default function YearPage() {
  const { year: param } = useParams()
  const currency = useBaseCurrency()
  const { accentColor } = useTheme()
  const close = useBack('/insights')
  const now = useMemo(() => new Date(), [])
  const developer = useIsDeveloper()
  const preview = (import.meta.env.DEV || developer) && new URLSearchParams(window.location.search).has('preview')
  const out = wrappedYear(now)
  const latest = preview ? now.getFullYear() : out
  const year = param && /^\d{4}$/.test(param) ? Number(param) : null

  const inputs = useLiveQuery(() => readRecapInputs(), [], undefined)
  const y = useMemo(() => {
    if (!inputs || !year || year > latest) return null
    return yearFrom(inputs, { year, currency, now })
  }, [inputs, year, latest, now, currency])

  // Opened from the bell or a card: Home need not announce it after this (YearReadyModal.tsx).
  const opened = !!y && year === out ? year : null
  useEffect(() => {
    if (opened) markYearSeen(opened)
  }, [opened])

  if (!param) return <Navigate to={`/wrapped/${latest}${preview ? '?preview' : ''}`} replace />
  if (!year) return <Navigate to="/wrapped" replace />
  if (!inputs) return <StoryBackdrop background={YEAR_BACKDROP} />

  if (!y) {
    const early = year > latest
    return (
      <SubPage title="Wrapped" onBack={close}>
        <EmptyState
          className="mt-10"
          art="sparkles"
          title={early ? `${year} isn’t over yet` : `Nothing in ${year}`}
          body={
            early
              ? `Your ${year} Wrapped opens on December ${YEAR_OPENS_DAY}.`
              : 'Log something and next year has a story to tell.'
          }
        />
      </SubPage>
    )
  }

  return (
    <YearStory
      y={y}
      currency={currency}
      accent={accentColor}
      globalRollover={!!inputs.rollover}
      soFar={year === now.getFullYear()}
      onClose={close}
    />
  )
}
