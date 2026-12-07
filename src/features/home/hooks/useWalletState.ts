import { useState } from 'react'

import { useWalletClip } from '@/features/home/components/Wallet'
import { useSwap } from '@/shared/ui/useSwap'

/**
 * The wallet card's own state on Home: whether its figures are hidden or
 * peeked at, whether the breakdown is folded away, which half of it shows,
 * and the clip that draws the card's tab.
 */
export default function useWalletState() {
  const [balanceHidden, setBalanceHidden] = useState(true)
  const [peek, setPeek] = useState(false)
  /* The wallet's figures swap through a short blur when the eye or a
     press-and-hold reveals or hides them - see ui/useSwap. The account rail
     below has its own eye, and its cards answer it themselves. */
  const swap = useSwap(!balanceHidden || peek)
  // The wallet's tab folds the breakdown away. Remembered, because it is a
  // preference about how much of your own finances you want on screen.
  const [breakdownOpen, setBreakdownOpen] = useState(() => {
    try {
      return localStorage.getItem('netWorthBreakdown') !== 'closed'
    } catch {
      return true
    }
  })
  /* Which half of the breakdown the wallet shows: what you have, or what you
     owe - three tiles either way. Remembered, like the fold. */
  const [walletSide, setWalletSide] = useState<'have' | 'owe'>(() => {
    try {
      return localStorage.getItem('netWorthSide') === 'owe' ? 'owe' : 'have'
    } catch {
      return 'have'
    }
  })
  const sideSwap = useSwap(walletSide)
  const [walletRef, walletClip] = useWalletClip()

  const pickSide = (side: 'have' | 'owe') => {
    setWalletSide(side)
    try {
      localStorage.setItem('netWorthSide', side)
    } catch {
      /* private mode */
    }
  }

  return {
    balanceHidden,
    setBalanceHidden,
    peek,
    setPeek,
    swap,
    breakdownOpen,
    setBreakdownOpen,
    walletSide,
    pickSide,
    sideSwap,
    walletRef,
    walletClip,
  }
}

export type WalletState = ReturnType<typeof useWalletState>
