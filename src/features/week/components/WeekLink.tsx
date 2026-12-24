import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { weekIn } from '@/features/week/lib/weekWords'

const WeekSheet = lazy(() => import('./WeekSheet'))

/**
 * Opens a week's summary over Home when the address asks for one, which is
 * where the bell points. The parameter comes off at once, so Back or a reload
 * does not open it again, as the payday plan's does.
 */
export default function WeekLink() {
  const location = useLocation()
  const navigate = useNavigate()
  const [day, setDay] = useState<Date | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const asked = weekIn(location.search)
    if (!asked) return
    const params = new URLSearchParams(location.search)
    params.delete('week')
    const rest = params.toString()
    navigate({ pathname: location.pathname, search: rest ? `?${rest}` : '' }, { replace: true })
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDay(asked)
    setOpen(true)
  }, [location.search, location.pathname, navigate])

  // Not loaded until the first one is asked for, and kept after, so it can close.
  if (!day) return null
  return (
    <Suspense fallback={null}>
      <WeekSheet open={open} onClose={() => setOpen(false)} day={day} />
    </Suspense>
  )
}
