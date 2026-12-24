import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'

import { setAskOpen } from '@/features/ask/lib/askPane'

/** `/ask` on a computer: Home, with the pane open beside it. */
export default function AskHere() {
  useEffect(() => setAskOpen(true), [])
  return <Navigate to="/" replace />
}
