/** The edited card's own ledger and where it stands, for the account form. Part of ../components/form/AccountFormSheet.tsx. */

import { useMemo } from 'react'

import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { useTables } from '@/shared/hooks/useTable'

import type { Account } from '@/types'

/**
 * @param open whether the form is up
 * @param isEdit whether an existing account is being edited
 * @param account the account being edited, if any
 */
export function useCardLedger(open: boolean, isEdit: boolean, account: Account | null | undefined) {
  /* A card's own ledger, for "Owed" - the figure its screens show,
     not a stored one. Only read when a card is being edited; undefined until
     it has loaded, and the field says nothing is changing until then. By id,
     so a row that names the card twice is counted once. */
  const cardTxs = useTables(
    ['transactions'],
    all => {
      if (!open || !isEdit || account?.type !== 'credit') return []
      const name = account.name
      return all.filter(t => t.account === name || t.fromAccount === name || t.toAccount === name)
    },
    [open, isEdit, account?.id, account?.name, account?.type],
  )
  const cardStatus = useMemo(
    () => (cardTxs && account?.type === 'credit' ? getCreditStatus(account, cardTxs) : null),
    [cardTxs, account],
  )
  return cardStatus
}
