import { BrandSquare } from '@/features/accounts/components/HoldingTile'
import { valuedAgo } from '@/features/accounts/lib/investments'
import LimitMeter from '@/shared/components/LimitMeter'
import Button from '@/shared/ui/Button'
import RollingNumber from '@/shared/ui/RollingNumber'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { AcctFmt, CreditData, InvestmentStatus, LoanInfo } from '@/features/accounts/components/AccountDetail'
import type { Account } from '@/types'
import type { NavigateFunction } from 'react-router-dom'

export interface AccountDetailHeroProps {
  isInvestment: boolean
  isLoan: boolean
  account: Account
  typeLabel: string
  isCredit: boolean
  isOwed: boolean
  totalUsed: number
  acctFmt: AcctFmt
  creditData: CreditData | null
  limit: number
  usedPct: number
  invStatus: InvestmentStatus | null
  setValueOpen: (open: boolean) => void
  navigate: NavigateFunction
  loanInfo: LoanInfo | null
}

/** An account page's one number, and what qualifies it. Part of ../AccountDetail.tsx. */
export default function AccountDetailHero({
  isInvestment,
  isLoan,
  account,
  typeLabel,
  isCredit,
  isOwed,
  totalUsed,
  acctFmt,
  creditData,
  limit,
  usedPct,
  invStatus,
  setValueOpen,
  navigate,
  loanInfo,
}: AccountDetailHeroProps) {
  return (
    <>
      {/* ── The one number, leading the page ── */}
      <section className="px-5 mt-1 text-center">
        {(isInvestment || isLoan) && (
          <div className="flex flex-col items-center mb-3">
            <BrandSquare acct={account} size={48} />
            <p className="mt-1.5 text-12 text-slate-500 dark:text-slate-400">{typeLabel}</p>
          </div>
        )}
        <SectionLabel>
          {isCredit ? 'Balance used' : isLoan ? 'Owed' : isInvestment ? 'Value' : 'Current balance'}
        </SectionLabel>
        <p
          className={`text-38 leading-none font-semibold tracking-tight tabular-nums ${
            isOwed ? 'text-red-500 dark:text-red-400' : 'text-slate-900 dark:text-white'
          }`}
        >
          {/* Rolls from what you last saw - ui/RollingNumber. Delete or
              refund something here and the balance counts to its new self. */}
          <RollingNumber id={`acct-hero:${account?.id}:${account?.currency}`} value={totalUsed} format={acctFmt} />
        </p>
        {/* Overpaid: the card owes you, and that is money of yours. */}
        {isCredit && (creditData?.signedBalance ?? 0) < -0.005 && (
          <p className="mt-2 text-13 font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
            {acctFmt(-(creditData?.signedBalance ?? 0))} credit on the card
          </p>
        )}

        {isCredit && limit > 0 && (
          /* The hairline this replaces was amber up to 80% and red past it,
             so a card with a tenth of its line gone was already warning
             about something. Tones come from limitTone now, which is
             WebBar's scale - accent under 70, amber to 90, red past it - so
             this and the budget meters agree about what 95% looks like.

             The sentence went with it. "₱2,500.00 available of ₱10,000.00
             limit (75% used)" said the percentage the bar had just drawn and
             the limit the track's own length already stands for; what was
             worth keeping is how much is left, which is now the label. */
          <div className="mt-5 max-w-[320px] mx-auto text-left">
            <LimitMeter
              pct={usedPct}
              label={`${acctFmt(Math.max(0, limit - totalUsed))} left`}
              used={acctFmt(totalUsed)}
              total={acctFmt(limit)}
            />
          </div>
        )}

        {/* An investment: how old the figure is, what went in, and the
            difference - then the two things you do with one. The age comes
            first because a value is only as good as its date. */}
        {isInvestment && invStatus && (
          <>
            <p className="mt-2 text-13 text-slate-500 dark:text-slate-400">
              {valuedAgo(invStatus.valuedAt)}
              {invStatus.stale && (
                <span
                  className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-11 font-semibold
                  bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 align-middle"
                >
                  Old value
                </span>
              )}
            </p>
            {invStatus.paidIn > 0.005 && (
              <p className="mt-1.5 text-13 tabular-nums">
                <span
                  className={`font-semibold ${
                    Math.abs(invStatus.gain) < 0.005
                      ? 'text-slate-500 dark:text-slate-400'
                      : invStatus.gain > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-500 dark:text-red-400'
                  }`}
                >
                  {Math.abs(invStatus.gain) < 0.005
                    ? 'No change'
                    : `${invStatus.gain > 0 ? '+' : '−'}${acctFmt(Math.abs(invStatus.gain))}`}
                  {invStatus.gainPct != null &&
                    Math.abs(invStatus.gain) >= 0.005 &&
                    ` (${Math.abs(invStatus.gainPct * 100).toFixed(1)}%)`}
                </span>
                <span className="text-slate-500 dark:text-slate-400"> on {acctFmt(invStatus.paidIn)} paid in</span>
              </p>
            )}
            <div className="mt-5 flex gap-3 max-w-[320px] mx-auto">
              <Button className="flex-1" onClick={() => setValueOpen(true)}>
                Update value
              </Button>
              <Button
                variant="tint"
                className="flex-1"
                onClick={() => navigate('/transfer', { state: { prefill: { toAccount: account.name } } })}
              >
                Add money
              </Button>
            </div>
          </>
        )}

        {/* A loan: how far along, and when it ends - on the credit card's
            meter, because it is the same object the other way round. On a
            card the fill is debt and the striped run is what you can still
            borrow; here the fill is what you have paid off and the run is
            what is still owed. So its tone is passed, never limitTone(),
            which reds out past 90% - right for a credit line filling up,
            exactly wrong for a loan nearly cleared. The next payment has its
            own card below, with the button. */}
        {isLoan && loanInfo && (
          <div className="mt-5 max-w-[320px] mx-auto text-left">
            <LimitMeter
              pct={loanInfo.progress * 100}
              tone={loanInfo.owed <= 0.005 ? 'good' : 'accent'}
              measure="paid off"
              label={
                loanInfo.owed <= 0.005
                  ? 'Paid off'
                  : loanInfo.paidOffBy
                    ? `Done by ${loanInfo.paidOffBy.toLocaleDateString('en-PH', { month: 'short', year: 'numeric' })}`
                    : loanInfo.payment > 0 && !Number.isFinite(loanInfo.monthsLeft)
                      ? 'Payment only covers interest'
                      : 'Paid off so far'
              }
              used={acctFmt(loanInfo.paidIn)}
              total={`${acctFmt(loanInfo.paidIn + loanInfo.owed)} paid`}
            />
          </div>
        )}
      </section>
    </>
  )
}
