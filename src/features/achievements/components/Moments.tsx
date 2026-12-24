import { lazy, Suspense } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { leaveThen } from '@/shared/lib/backGuard'

import { useAchievements } from './AchievementContext'

/* The screen itself - glass, canvas, the share - loads only when something
   is actually being celebrated, so none of it rides in the first bundle. */
const Celebration = lazy(() => import('./Celebration'))

/**
 * Shows the head of the celebration queue, full screen, one at a time.
 *
 * Keyed by the achievement, so each arrives with its own entrance and its own
 * picture rather than inheriting the last one's finished animations.
 *
 * The yearly Wrapped is a screen of its own that plays by itself, so one
 * earned meanwhile waits in the queue until it is closed.
 */
export default function Moments() {
  const { celebrating, dismissCelebration } = useAchievements()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  if (!celebrating || /^\/wrapped(\/|$)/.test(pathname)) return null
  return (
    <Suspense fallback={null}>
      <Celebration
        key={celebrating.id}
        item={celebrating}
        mode="earned"
        onClose={dismissCelebration}
        // Its Back entry comes off first, or the way home would only spend that.
        onHome={() =>
          leaveThen(() => {
            dismissCelebration()
            navigate('/')
          })
        }
      />
    </Suspense>
  )
}
