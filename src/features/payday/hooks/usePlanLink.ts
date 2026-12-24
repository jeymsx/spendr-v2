import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Opens the plan when the address asks for it (lib/planLink.ts). The parameter comes off at
 * once, so Back or a reload does not open it again, as `?log=quick` does.
 */
export default function usePlanLink(onOpen: () => void) {
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('plan') !== 'payday') return
    params.delete('plan')
    const rest = params.toString()
    navigate({ pathname: location.pathname, search: rest ? `?${rest}` : '' }, { replace: true })
    onOpen()
    // Asked by the address alone: a new `onOpen` is not a reason to look again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search, location.pathname, navigate])
}
