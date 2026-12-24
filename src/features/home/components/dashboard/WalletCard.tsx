import { IconEye, IconEyeOff, IconFlipSides } from '@/features/home/components/Tiles'
import { cardGradient } from '@/shared/lib/accentTheme'
import { fmt, fmtCompact, fmtHidden } from '@/shared/lib/money/money'
import RollingNumber from '@/shared/ui/RollingNumber'

import WalletBreakdown from './WalletBreakdown'

import type { WalletState } from '@/features/home/hooks/useWalletState'
import type { PileTile } from '@/features/home/lib/pileTiles'

export interface WalletCardProps {
  wallet: WalletState
  accentColor: Parameters<typeof cardGradient>[0]
  theme: Parameters<typeof cardGradient>[1]
  viewOptions: string[]
  shownCurrency: string
  cycleCurrency: () => void
  netWorth: number
  separated: boolean
  otherTotals: Array<{ code: string; total: number }>
  unconverted: string[]
  pileTiles: PileTile[]
}

/** Home's net worth, drawn as a wallet with its breakdown in the pocket. */
export default function WalletCard({
  wallet,
  accentColor,
  theme,
  viewOptions,
  shownCurrency,
  cycleCurrency,
  netWorth,
  separated,
  otherTotals,
  unconverted,
  pileTiles,
}: WalletCardProps) {
  const {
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
  } = wallet
  /** The headline as written: in full, or short from a billion. */
  const heroFormat = (v: number) => (Math.abs(v) >= 1e9 ? fmtCompact(v, shownCurrency) : fmt(v, shownCurrency))
  const heroText = heroFormat(netWorth)
  const revealed = !balanceHidden || peek

  return (
    <>
      {/* ── Net worth Card ───────────────────────────────────────────────────── */}
      <section className="px-5 mt-4">
        <div className="wallet">
          <div
            ref={walletRef}
            className="wallet-card px-6 pt-6 select-none"
            style={{ background: cardGradient(accentColor, theme), clipPath: walletClip }}
            onPointerDown={() => setPeek(true)}
            onPointerUp={() => setPeek(false)}
            onPointerLeave={() => setPeek(false)}
            onPointerCancel={() => setPeek(false)}
          >
            {/* Perimeter stitching. Decorative, and drawn by CSS so it
              follows the wallet's asymmetric radius for free. */}
            <span className="wallet-stitch" aria-hidden="true" />

            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-wallet-soft">Net worth</span>

                  {/* Only when there is a second reading to switch to. One
                    currency means one answer, and a control that cycles
                    through a list of one is furniture.

                    stopPropagation for the same reason the eye button
                    does it: the wallet card is draggable, and a tap that
                    starts a drag is a tap that never becomes a click. */}
                  {viewOptions.length > 1 && (
                    <button
                      onPointerDown={e => e.stopPropagation()}
                      onClick={cycleCurrency}
                      className="flex items-center gap-1 pl-2 pr-1.5 py-0.5 rounded-full
                          bg-wallet-fill text-wallet-soft text-10 font-bold tracking-wide
                          press press-chip"
                      aria-label={`Showing in ${shownCurrency}. Tap to switch currency.`}
                    >
                      {shownCurrency}
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="4 8 17 8" />
                        <polyline points="13 4 17 8 13 12" />
                        <polyline points="20 16 7 16" />
                        <polyline points="11 12 7 16 11 20" />
                      </svg>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3.5">
                  {/* What you have, or what you owe - the breakdown shows
                    one half. Only while the breakdown is out: folded away,
                    there is nothing for it to flip. The arrows turn over
                    with the side, so the button shows it has two states. */}
                  {breakdownOpen && (
                    <button
                      onPointerDown={e => e.stopPropagation()}
                      onClick={() => pickSide(walletSide === 'have' ? 'owe' : 'have')}
                      className="relative hit-slop [--hit-x:-7px] text-wallet-soft hover:text-wallet press press-chip"
                      aria-label={
                        walletSide === 'have'
                          ? 'Showing what you have. Show what you owe.'
                          : 'Showing what you owe. Show what you have.'
                      }
                    >
                      <span
                        className="block transition-transform duration-slow ease-[var(--ease-settle)] motion-reduce:transition-none"
                        style={{ transform: walletSide === 'owe' ? 'scaleY(-1)' : 'none' }}
                      >
                        <IconFlipSides />
                      </span>
                    </button>
                  )}
                  <button
                    onPointerDown={e => e.stopPropagation()}
                    onClick={() => setBalanceHidden(h => !h)}
                    className="relative hit-slop [--hit-x:-7px] text-wallet-soft hover:text-wallet press press-chip"
                    aria-label={balanceHidden ? 'Show balance' : 'Hide balance'}
                  >
                    {balanceHidden ? <IconEyeOff /> : <IconEye />}
                  </button>
                </div>
              </div>

              {/* A container, so the figure can size itself to the card. */}
              <div className="mt-2 @container">
                {revealed ? (
                  /* whitespace-nowrap: a long negative figure broke after
                   its minus sign - U+2212 allows a line break before the
                   peso - and left a lone "−" on a line of its own. From a
                   billion the figure is written short, as the tiles below
                   are from ₱100K, so nowrap does not push it out of the
                   card. */
                  <span
                    key="shown"
                    className={`${swap} text-4xl font-semibold tracking-tight text-wallet tabular-nums whitespace-nowrap`}
                    /* 36px until the figure would not fit the card, then
                     smaller: ₱12,345,678.90 was cut off mid-digit on a
                     360px phone. A digit is about 0.62 of the type size,
                     so the size is the card's width shared out over the
                     characters the figure will have when it lands. */
                    style={{ fontSize: `min(2.25rem, calc(100cqi / ${(heroText.length * 0.62).toFixed(2)}))` }}
                  >
                    <RollingNumber id={`home:net:${shownCurrency}`} value={netWorth} format={heroFormat} />
                  </span>
                ) : (
                  <span key="hidden" className={`${swap} text-4xl font-semibold tracking-tight text-wallet-soft`}>
                    {fmtHidden(shownCurrency, 6)}
                  </span>
                )}
              </div>

              {/* The rest of the ledger, unconverted, when that is what was
                asked for. Small and under the figure rather than beside
                it: these are separate totals, not parts of one. */}
              {separated && otherTotals.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  {otherTotals.map(({ code, total }) => (
                    <span key={code} className="text-sm font-semibold text-wallet-soft tabular-nums">
                      {revealed ? fmt(total, code) : fmtHidden(code)}
                    </span>
                  ))}
                </div>
              )}

              {/* A net worth missing an account is not a net worth. It says
                which currency it could not price rather than quietly
                valuing that account at nothing, which is what dropping it
                would amount to. Only ever shown to somebody who holds a
                foreign account AND has no rate for it - and never in
                separated mode, which does not need one. */}
              {unconverted.length > 0 && (
                <p className="mt-1.5 text-11 text-wallet-warn leading-snug">
                  {unconverted.join(', ')} not included: no exchange rate yet.
                </p>
              )}

              <WalletBreakdown
                breakdownOpen={breakdownOpen}
                walletSide={walletSide}
                sideSwap={sideSwap}
                swap={swap}
                revealed={revealed}
                pileTiles={pileTiles}
                shownCurrency={shownCurrency}
              />
            </div>

            {/* The tab. A chevron in a pull-tab reads as "there is more
              here", so it does that rather than being decoration. */}
            <button
              type="button"
              className="wallet-tab"
              aria-expanded={breakdownOpen}
              aria-controls="net-worth-breakdown"
              aria-label={breakdownOpen ? 'Hide the breakdown' : 'Show the breakdown'}
              onPointerDown={e => e.stopPropagation()}
              onClick={() =>
                setBreakdownOpen(v => {
                  const next = !v
                  try {
                    localStorage.setItem('netWorthBreakdown', next ? 'open' : 'closed')
                  } catch {
                    /* private mode */
                  }
                  return next
                })
              }
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
