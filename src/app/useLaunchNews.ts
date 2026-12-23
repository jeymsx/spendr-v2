import { useCallback, useState } from 'react'
import { useLocation } from 'react-router-dom'

import db from '@/db/db'
import { useYearReady } from '@/features/recap/hooks/useYearReady'
import { APP_VERSION } from '@/features/settings/lib/release'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import { pickLaunchNews } from './launchNews'

/** What the phone's and the computer's layout say as the app opens (launchNews.ts). */
export function useLaunchNews() {
  const { pathname } = useLocation()
  const [said, setSaid] = useState(false)
  const year = useYearReady()
  // undefined while it is being read, null when it was never written.
  const notesSeen = useLiveQuery(async () => (await db.meta.get('whatsNewSeen')) ?? null, [], undefined)
  const news = pickLaunchNews({
    said,
    onHome: pathname === '/',
    yearDue: year.due,
    notesDue: notesSeen === undefined ? undefined : notesSeen?.value !== APP_VERSION,
  })
  const done = useCallback(() => setSaid(true), [])
  return { news, year: year.year, done }
}
