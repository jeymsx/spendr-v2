import { Suspense, lazy, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import ErrorBoundary from '@/app/ErrorBoundary'
import { useLaunchNews } from '@/app/useLaunchNews'
import { AchievementProvider } from '@/features/achievements/components/AchievementContext'
import Moments from '@/features/achievements/components/Moments'
import { useAskOpen } from '@/features/ask/lib/askPane'
import WhatsNewModal from '@/features/settings/components/WhatsNewModal'
import { keepStorage } from '@/shared/lib/keepStorage'
import { RouteSkeleton } from '@/shared/ui/desktop/Skeletons'

import { AddFlowProvider } from './AddFlow'
import { CommandProvider } from './CommandPalette'
import { useRoom } from './useRoom'
import WebSidebar from './WebSidebar'
import WebTopBar from './WebTopBar'

const AskPane = lazy(() => import('@/features/ask/components/desktop/AskPane'))
// Two weeks a year: fetched only then.
const YearReadyModal = lazy(() => import('@/features/recap/components/year/YearReadyModal'))

/* A page's code arriving: that page's own outline - Notes' list and editor,
   Settings' column and pane - rather than a spinner in the middle of the
   window (ui/Skeletons RouteSkeleton). */
function PageFallback() {
  return <RouteSkeleton />
}

/**
 * The part of the address that names a section: '/accounts/12/edit' is
 * Accounts. A split view keeps its list mounted as the right half changes,
 * so the page only enters afresh when the section does.
 */
const sectionOf = (pathname: string) => pathname.split('/')[1] || 'home'

/**
 * Desktop shell: the sidebar, and the page beside it, filling the window.
 *
 * Each page lays itself out (shared/ui/desktop/Page.tsx, PhonePage.tsx): its own
 * scrolling column. So the shell does not scroll - it only holds them.
 *
 * Same ErrorBoundary and Suspense placement as the phone's AppLayout, so a
 * page that throws or is still loading keeps the sidebar there to leave by.
 */
function Chrome() {
  const location = useLocation()
  const section = sectionOf(location.pathname)
  // The year's Wrapped being ready, or What's New, as the phone's AppLayout shows them.
  const launch = useLaunchNews()
  const asking = useAskOpen()
  useRoom(asking)

  return (
    <div className="d-shell web-shell h-[100dvh] flex overflow-hidden">
      <WebSidebar />

      <div className="flex-1 min-w-0 h-full flex flex-col">
        <WebTopBar />
        <main className="web-main flex-1 min-h-0 overflow-hidden relative">
          <div key={section} className="page-enter h-full">
            <ErrorBoundary compact resetKeys={[location.pathname]}>
              <Suspense fallback={<PageFallback />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>

      {asking && (
        <Suspense fallback={null}>
          <AskPane />
        </Suspense>
      )}

      {launch.news === 'whats-new' && <WhatsNewModal onClose={launch.done} />}
      {launch.news === 'year' && (
        <Suspense fallback={null}>
          <YearReadyModal year={launch.year} onClose={launch.done} />
        </Suspense>
      )}

      {/* Renders nothing until something is actually earned. */}
      <Moments />
    </div>
  )
}

export default function WebLayout() {
  // As on the phone (app/phone/AppLayout.tsx): keep the ledger from being cleared.
  useEffect(() => {
    keepStorage()
  }, [])
  // The providers wrap the chrome so both the sidebar and any page can open
  // the add overlay through useAddFlow(), and so the one achievement
  // evaluation - the same as the phone's, in AppLayout - is shared by every
  // page and still celebrates something earned on the way to another.
  return (
    <AchievementProvider>
      <AddFlowProvider>
        <CommandProvider>
          <Chrome />
        </CommandProvider>
      </AddFlowProvider>
    </AchievementProvider>
  )
}
