import { useCallback, useMemo, useState } from 'react'

import useRates from '@/shared/hooks/useRates'
import { convert } from '@/shared/lib/money/fx'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'

import type { Account } from '@/types'

/**
 * Which currency the wallet reads in, and how the accounts held in others
 * are counted toward it.
 * @param netWorthMode 'converted' or 'separated', from Settings' meta row.
 */
export default function useWalletCurrency(netWorthMode: unknown) {
  /* Every total on the wallet is in ONE currency, not in each account's own.
     A dollar account's balance reads $500 on its own card, and contributes
     whatever $500 is worth today to the figure at the top of this page -
     which is the one number on the screen that has to be comparable with
     itself month to month.

     WHICH one is `viewCurrency`, and it is a tap on the card rather than a
     setting. Somebody holding a dollar account wants both readings: what the
     ledger is worth in the currency they live in, and what it is worth in
     the one they are saving in. Neither is "the" answer, so the card offers
     both and remembers which you were last looking at.

     sumInBase reports what it could not convert rather than dropping it, so
     a missing rate becomes a line of text under the figure instead of an
     account quietly worth nothing. See shared/lib/money/fx.ts. */
  const baseCurrency = useBaseCurrency()
  const { table: rates, foreign } = useRates()

  /* The ledger's own currency first, then each foreign one actually held -
     but only the ones there is a rate for, since offering a reading the app
     cannot compute is worse than not offering it. */
  const viewOptions = useMemo(() => {
    /* Converted mode can only offer a currency it can price; separated mode
       converts nothing, so every currency actually held is on the list even
       with no rates downloaded at all. */
    const usable =
      netWorthMode === 'separated' ? foreign : foreign.filter(c => convert(1, c, baseCurrency, rates) != null)
    return [baseCurrency, ...usable]
  }, [baseCurrency, foreign, rates, netWorthMode])

  const [viewCurrency, setViewCurrency] = useState(() => {
    try {
      return localStorage.getItem('netWorthCurrency') || ''
    } catch {
      return ''
    }
  })
  /* Falls back rather than sticking: the remembered choice can name a
     currency whose last account has since been deleted, or one whose rate has
     gone missing, and a card stuck on a currency it can no longer price would
     read as broken. */
  const shownCurrency = viewOptions.includes(viewCurrency) ? viewCurrency : baseCurrency

  const cycleCurrency = () => {
    if (viewOptions.length < 2) return
    const next = viewOptions[(viewOptions.indexOf(shownCurrency) + 1) % viewOptions.length]
    setViewCurrency(next)
    try {
      localStorage.setItem('netWorthCurrency', next)
    } catch {
      /* private mode */
    }
  }

  /* ── The two modes ──

     CONVERTED is the default and the one that answers "how am I doing": every
     account, at today's rate, as one figure. The chip says which currency it
     is being read in.

     SEPARATED converts nothing. The card shows the currency the chip names,
     counting only the accounts actually held in it, with the other
     currencies' totals listed underneath at face value. It is the right
     answer for somebody who does not think of their dollar savings as pesos
     they have not spent yet - and it is the only mode that keeps working
     with no rates at all.

     Both go through the same filter+sum, which is what keeps them from
     drifting: separated is converted with the foreign accounts left out. */
  const separated = netWorthMode === 'separated'

  const inScope = useCallback(
    (accts: Account[], code: string) => (separated ? accts.filter(a => (a.currency || baseCurrency) === code) : accts),
    [separated, baseCurrency],
  )

  return { baseCurrency, rates, viewOptions, shownCurrency, cycleCurrency, separated, inScope }
}
