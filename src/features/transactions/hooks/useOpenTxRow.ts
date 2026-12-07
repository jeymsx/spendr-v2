import { useCallback } from 'react'

import type { Row } from '@/features/transactions/lib/webTxTable'
import type { Transaction } from '@/types'
import type { SetURLSearchParams } from 'react-router-dom'

/** `?tx=` opens that row beside the desktop table. */
export function useOpenTxRow(
  params: URLSearchParams,
  setParams: SetURLSearchParams,
  folded: Row[],
  txAll: Transaction[] | undefined,
) {
  const openId = params.get('tx') ? Number(params.get('tx')) : null
  // As listed, a plan's purchase whole; a payment reached by its id (a card's page links one) as it is.
  const openTx =
    openId != null ? (folded.find(t => t.id === openId) ?? (txAll ?? []).find(t => t.id === openId) ?? null) : null
  const openRow = useCallback(
    (t: Row) => {
      const next = new URLSearchParams(params)
      next.set('tx', String(t.id))
      setParams(next, { replace: true })
    },
    [params, setParams],
  )
  const closeRow = useCallback(() => {
    const next = new URLSearchParams(params)
    next.delete('tx')
    setParams(next, { replace: true })
  }, [params, setParams])

  return { openId, openTx, openRow, closeRow }
}
