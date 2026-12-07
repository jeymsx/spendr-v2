import { CardThumb, TransferLegs } from '@/features/accounts/components/AccountLine'
import { fmt } from '@/shared/lib/money/money'
import AmountHero from '@/shared/ui/AmountHero'
import DetailRow from '@/shared/ui/DetailRow'

import type { LoanPayment, TxTypeConfig } from './TxDetailView'
import type { Account, Transaction } from '@/types'

export interface TxDetailConfirmDeleteProps {
  mode: string
  deleteHeading: string
  cfg: TxTypeConfig
  planCount: number
  planTotal: number
  txCur: string
  splitParts: number
  wholePurchase: number
  heroAmount: string
  payment: LoanPayment | null
  rec: Transaction
  acct?: Account | null
  fromAcct?: Account | null
  toAcct?: Account | null
  transferFee: Transaction | null
}

/** A transaction sheet's delete confirmation, and what else goes with it. Part of ../TxDetailSheet.tsx. */
export default function TxDetailConfirmDelete({
  mode,
  deleteHeading,
  cfg,
  planCount,
  planTotal,
  txCur,
  splitParts,
  wholePurchase,
  heroAmount,
  payment,
  rec,
  acct,
  fromAcct,
  toAcct,
  transferFee,
}: TxDetailConfirmDeleteProps) {
  return (
    <>
      {/* ── CONFIRM DELETE MODE ── */}
      {mode === 'confirm-delete' && (
        <div>
          {/* The same shape as the sheet you just came from: something
              centred at the top naming what this is, then the figure,
              then the flat list. Delete used to be the odd one out - a
              left-aligned title, a centred paragraph and a boxed card -
              so the last screen before a destructive act was the one that
              looked least like the app.

              A red disc rather than the type pill: the pill says what the
              transaction IS, and at this moment what matters is what is
              about to happen to it. This is the disc the sign-out and
              reset confirmations already use. */}
          <div className="flex justify-center">
            <span
              className="w-14 h-14 rounded-2xl flex items-center justify-center
              bg-red-100 dark:bg-red-500/15 text-red-500 dark:text-red-400"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6M14 11v6" />
              </svg>
            </span>
          </div>

          <div className="text-center mt-4">
            <h3 className="text-17 font-semibold text-slate-900 dark:text-white">{deleteHeading}</h3>
            <p
              className="mt-1 mx-auto max-w-[268px] text-13 leading-snug text-balance
              text-slate-400 dark:text-slate-500"
            >
              It goes to Recently deleted, where you can put it back for 30 days.
            </p>
          </div>

          <AmountHero color={cfg.color} className="mt-5 mb-6">
            {planCount > 1
              ? fmt(planTotal, txCur)
              : splitParts
                ? `${cfg.sign}${fmt(wholePurchase, txCur)}`
                : heroAmount}
          </AmountHero>

          {/* The same flat list the detail sheet uses, including the
              account as its card. You are being asked about one specific
              transaction, so it should look like the one you were just
              looking at. */}
          <div className="flex flex-col">
            {planCount > 1 && <DetailRow label="Payments" value={`${planCount}`} padded={false} isLast />}
            {/* Both go: one payment, two rows (db/txHelpers.ts expandDeletion). */}
            {payment && (
              <>
                <DetailRow
                  label={`To ${payment.principal.toAccount}`}
                  value={fmt(payment.principal.amount, txCur)}
                  padded={false}
                  isLast
                />
                <DetailRow label="Interest" value={fmt(payment.interest.amount, txCur)} padded={false} isLast />
              </>
            )}
            {!payment && rec.description && rec.description.trim() && (
              <DetailRow label="Description" value={rec.description} wrap padded={false} isLast />
            )}
            <DetailRow label="Balance" value="Reversed automatically" padded={false} isLast />
            {acct && (
              <DetailRow
                label="Account"
                value={
                  <span className="inline-flex items-center gap-2 align-middle">
                    <CardThumb account={acct} sm />
                    {acct.name}
                  </span>
                }
                padded={false}
                isLast
              />
            )}
            {(fromAcct || toAcct) && <TransferLegs from={fromAcct} to={toAcct} />}
          </div>

          {/* Deleting one month would strand the rest, so the whole plan
              goes. Say so before it happens rather than after. */}
          {planCount > 1 && (
            <p className="text-12 font-medium text-amber-600 dark:text-amber-400 mt-3 text-center">
              All {planCount} payments in this plan ({fmt(rec.amount, txCur)} × {planCount}) will be deleted.
            </p>
          )}
          {splitParts > 0 && (
            <p className="text-12 font-medium text-amber-600 dark:text-amber-400 mt-3 text-center">
              {splitParts === 2 ? 'Both parts' : `All ${splitParts} parts`} of this split will be deleted.
            </p>
          )}
          {transferFee && (
            <p className="text-12 font-medium text-amber-600 dark:text-amber-400 mt-3 text-center">
              Its {fmt(transferFee.amount ?? 0, txCur)} fee will be deleted too.
            </p>
          )}
        </div>
      )}
    </>
  )
}
