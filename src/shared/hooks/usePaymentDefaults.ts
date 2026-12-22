import { useEffect, useRef, useState } from 'react'

import { numToMoneyStr } from '@/shared/lib/money/moneyInput'

import type { Account } from '@/types'

/**
 * What a payment sheet opens with - a figure and an account - filled in
 * without ever writing over what you have since typed or picked.
 *
 * The sheets filled themselves in whenever the accounts or the figure owed
 * changed. Both are live, so a sync landing while a sheet was open put the
 * full amount back under a part payment, and the fullest account back in
 * place of the one chosen - a moment before the swipe that pays.
 */

/** The figure the sheet opens at, following what is owed until it is typed over. */
export function useOpeningAmount(open: boolean, figure: number): [string, (amount: string) => void] {
  const [amount, setAmount] = useState('')
  const typed = useRef(false)
  useEffect(() => {
    if (!open) {
      typed.current = false
      return
    }
    // The sheet stays mounted between openings, so it is filled in on the way in.

    if (!typed.current) setAmount(figure > 0 ? numToMoneyStr(figure) : '')
  }, [open, figure])
  const type = (value: string) => {
    typed.current = true
    setAmount(value)
  }
  return [amount, type]
}

/**
 * The account chosen among `options`: `preferred` by name when it is there,
 * otherwise the fullest, which is the one most likely to cover it. Kept by
 * name, so its balance is always the live one, and chosen again only when it
 * is gone from the options.
 */
export function useAccountChoice(
  open: boolean,
  options: Account[],
  preferred?: string | null,
): [Account | null, (account: Account | null) => void] {
  const [name, setName] = useState<string | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(was => {
      if (!open) return null
      if (options.some(a => a.name === was)) return was
      const fullest = [...options].sort((a, b) => (b.balance ?? 0) - (a.balance ?? 0))[0]
      return (options.find(a => a.name === preferred) ?? fullest)?.name ?? null
    })
  }, [open, options, preferred])
  return [options.find(a => a.name === name) ?? null, account => setName(account?.name ?? null)]
}
