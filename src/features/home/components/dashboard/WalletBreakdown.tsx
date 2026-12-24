import { fmt, fmtCompact } from '@/shared/lib/money/money'
import RollingNumber from '@/shared/ui/RollingNumber'

import type { PileTile } from '@/features/home/lib/pileTiles'

export interface WalletBreakdownProps {
  breakdownOpen: boolean
  walletSide: 'have' | 'owe'
  sideSwap: string
  swap: string
  revealed: boolean
  pileTiles: PileTile[]
  shownCurrency: string
}

/** The wallet's pocket: one half of the breakdown, folded away by the tab. */
export default function WalletBreakdown({
  breakdownOpen,
  walletSide,
  sideSwap,
  swap,
  revealed,
  pileTiles,
  shownCurrency,
}: WalletBreakdownProps) {
  return (
    <div className="wallet-fold -mx-6" data-open={breakdownOpen}>
      <div className="pt-5">
        {/* pb-1.5, which looks wrong on its own and is not: the
            card's own padding-bottom already reserves 18px below
            the body's content, on top of the 22px the tab hangs
            below it. At pb-6 the two stacked to 42px of empty
            face under "Cash, wallets" - a band deeper than the
            row of figures itself. 6px + 18px puts the content
            14px clear of the stitching, which is exactly the
            clearance px-6 gives it on the left and right. */}
        <div id="net-worth-breakdown" className="wallet-pocket px-6 pt-5 pb-1.5">
          {/* One half at a time - see pileTilesFor. The flip button
              beside the eye chooses which; the tiles say which it
              is by what they are called. */}
          <div key={walletSide} className={`${sideSwap} grid grid-cols-3 gap-x-3`}>
            {pileTiles.map(tile => (
              <div key={tile.key} className="min-w-0">
                <p className="text-wallet-faint text-11 mb-1 truncate">{tile.label}</p>
                <p key={revealed ? 's' : 'h'} className={`${swap} text-wallet font-semibold text-sm tabular-nums`}>
                  {/* Compact from ₱10K: a loan's ₱420,000.00 ran into
                      the next column on a 360px phone, and on a
                      320px one so did -₱99,999.99. The exact
                      figure is one tap away, on Accounts. */}
                  {revealed ? (
                    <RollingNumber
                      id={`home:${tile.key}:${shownCurrency}`}
                      value={tile.value}
                      format={(v: number) =>
                        Math.abs(v) >= 1e4 ? fmtCompact(v, shownCurrency) : fmt(v, shownCurrency)
                      }
                    />
                  ) : (
                    '••••'
                  )}
                </p>
                <p className="text-wallet-faint text-10 mt-0.5 truncate">{tile.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
