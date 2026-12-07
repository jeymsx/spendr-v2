/** The edited card's own ledger and where it stands, for the account form. Part of ../components/form/AccountFormSheet.tsx. */

import { useMemo } from 'react'

import db from '@/db/db'
import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import type { Account } from '@/types'

/**
 * @param open whether the form is up
 * @param isEdit whether an existing account is being edited
 * @param account the account being edited, if any
 */
export function useCardLedger(open: boolean, isEdit: boolean, account: Account | null | undefined) {
  /* A card's own ledger, for "Amount owed now" - the figure its screens show,
     not a stored one. Only read when a card is being edited; undefined until
     it has loaded, and the field says nothing is changing until then. By id,
     so a row that names the card twice is counted once. */
  const cardTxs = useLiveQuery(
    async () => {
      if (!open || !isEdit || account?.type !== 'credit') return []
      const name = account.name
      const [a, f, t] = await Promise.all([
        db.transactions.where('account').equals(name).toArray(),
        db.transactions.where('fromAccount').equals(name).toArray(),
        db.transactions.where('toAccount').equals(name).toArray(),
      ])
      return [...new Map([...a, ...f, ...t].map(tx => [tx.id, tx])).values()]
    },
    [open, isEdit, account?.id, account?.name, account?.type],
    undefined,
  )
  const cardStatus = useMemo(
    () => (cardTxs && account?.type === 'credit' ? getCreditStatus(account, cardTxs) : null),
    [cardTxs, account],
  )
  return cardStatus
}
