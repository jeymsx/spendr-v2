import { CardThumb, TransferLegs } from '@/features/accounts/components/AccountLine'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { isSettled, outstanding } from '@/features/logging/lib/people'
import { canTag } from '@/features/tags/lib/tags'
import { fmtDisplayDate, fmtTime } from '@/features/transactions/lib/format'
import { impliedRate } from '@/features/transactions/lib/transferLegs'
import { fmt } from '@/shared/lib/money/money'
import AmountHero from '@/shared/ui/AmountHero'
import DetailRow from '@/shared/ui/DetailRow'
import Tag, { type TagTone } from '@/shared/ui/Tag'

import type { Account, Category, Debt, Transaction } from '@/types'

/** How the sheet draws a kind of transaction: its name, colour, pill and sign. */
export interface TxTypeConfig {
  label: string
  color: string
  tag: TagTone
  sign: string
}

/** A loan payment, as its two rows. */
export interface LoanPayment {
  principal: Transaction
  interest: Transaction
}

export interface TxDetailViewProps {
  mode: string
  cfg: TxTypeConfig
  payment: LoanPayment | null
  heroAmount: string
  backAlready: number
  txCur: string
  stillOut: number
  sharedTotal: number
  sharedLeft: number
  legs: Transaction[]
  wholePurchase: number
  rec: Transaction
  cat?: Category | null
  acct?: Account | null
  shares: Debt[]
  transferFee: Transaction | null
  acctMap: Partial<Record<string, Account>>
  fromAcct?: Account | null
  toAcct?: Account | null
  tags: string[]
  onTags: () => void
}

/** A transaction sheet's detail: what it was, where from, and what you can do with it. Part of ../TxDetailSheet.tsx. */
export default function TxDetailView({
  mode,
  cfg,
  payment,
  heroAmount,
  backAlready,
  txCur,
  stillOut,
  sharedTotal,
  sharedLeft,
  legs,
  wholePurchase,
  rec,
  cat,
  acct,
  shares,
  transferFee,
  acctMap,
  fromAcct,
  toAcct,
  tags,
  onTags,
}: TxDetailViewProps) {
  return (
    <>
      {/* ── DETAIL MODE ── */}
      {mode === 'detail' && (
        <>
          {/* The type, as a pill, centred where the confirm sheet puts
              its title. This sheet has no title of its own - the pill is
              the only thing naming what you are looking at, so it sits
              where the name goes rather than hard left. */}
          <div className="flex justify-center">
            <Tag tone={cfg.tag} size="lg">
              {payment ? 'Loan payment' : cfg.label}
            </Tag>
          </div>

          <AmountHero color={cfg.color} className="mt-5 mb-6">
            {heroAmount}
          </AmountHero>

          {/* What the purchase actually cost, once money came back.

              Under the hero rather than replacing it, because the hero is
              what you paid and that stays true - editing it down would
              rewrite a statement the bank already billed. This is the
              second fact, not a correction of the first. */}
          {backAlready > 0 && (
            <p className="-mt-4 mb-6 text-center text-13 text-emerald-600 dark:text-emerald-400">
              Refunded {fmt(backAlready, txCur)}
              <span className="text-slate-400 dark:text-slate-500">
                {' · '}
                {fmt(Math.max(0, stillOut), txCur)} net
              </span>
            </p>
          )}

          {/* The hero is what LEFT the account, and that stays true. But
              when part of it is owed back, a figure with nothing beside
              it reads as money you spent - so the share is said here,
              the same way a refund is. Without this there was no sign
              anywhere on the sheet that a purchase was shared at all. */}
          {sharedTotal > 0 && (
            <p className="-mt-4 mb-6 text-center text-13">
              <span className="text-emerald-600 dark:text-emerald-400">{fmt(sharedTotal, txCur)} shared</span>
              <span className="text-slate-400 dark:text-slate-500">
                {sharedLeft > 0.005 ? ` · ${fmt(sharedLeft, txCur)} still owed to you` : ' · all settled'}
              </span>
            </p>
          )}

          {/* One leg of a purchase filed under several categories. The
              hero shows THIS leg, because that is the row you tapped and
              the amount that hit this category - so the whole is said
              here rather than by inflating the figure above. */}
          {legs.length > 1 && (
            <p className="-mt-4 mb-6 text-center text-13 text-slate-400 dark:text-slate-500">
              Part of {fmt(wholePurchase, txCur)} across {legs.length} categories
            </p>
          )}

          {/* One list, not a card of rows.

              This is the confirm sheet's stack, and deliberately: the two
              sheets show the same transaction either side of the moment it
              is written, and this one used to box its rows in a recessed
              card while the other laid them flat. Same object, two
              containers, so arriving from the ledger looked like a
              different kind of thing from arriving from the form.

              Every row is `isLast` on purpose - nothing is drawn between
              them. A label hard left and its value hard right is already
              two columns, and the sheet owns the horizontal inset, so
              `padded={false}` keeps them on its gutter. */}
          <div className="flex flex-col">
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
            {/* The descriptions and the interest's category are the app's own
                words for the two halves - the rows above say it. */}
            {!payment && rec.description && rec.description.trim() && (
              <DetailRow label="Description" value={rec.description} wrap padded={false} isLast />
            )}
            {cat && !payment && (
              <DetailRow
                label="Category"
                value={
                  <>
                    <CategoryGlyph cat={cat} size={14} className="inline-block mr-1.5 -mt-px" />
                    {cat.name}
                  </>
                }
                padded={false}
                isLast
              />
            )}
            {/* The account is a row like the others, with its card as
                the value rather than a coloured dot. It was a two-line
                block of its own under the list - a fourth fact about the
                transaction, presented as though it were a different kind
                of fact. */}
            {acct && !payment && (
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
            {legs.length > 1 && (
              <DetailRow
                label="Split"
                value={legs
                  .map(l => l.category)
                  .filter(Boolean)
                  .join(', ')}
                sub={`${fmt(wholePurchase, txCur)} in total`}
                padded={false}
                isLast
              />
            )}
            {shares.length > 0 && (
              <DetailRow
                label={shares.length === 1 ? 'Shared with' : `Shared with ${shares.length}`}
                value={shares
                  .map(d => d.contact || d.name)
                  .filter(Boolean)
                  .join(', ')}
                sub={
                  shares.every(isSettled)
                    ? 'Settled up'
                    : shares.map(d => `${d.contact || d.name} ${fmt(outstanding(d), txCur)}`).join(' · ')
                }
                padded={false}
                isLast
              />
            )}
            {/* Changed right here rather than on the form: a tag is put on
                long after the fact more often than anything else is. */}
            {!payment && canTag(rec) && (
              <DetailRow
                label="Tags"
                value={
                  <button
                    type="button"
                    onClick={onTags}
                    aria-label={tags.length ? `Tags: ${tags.join(', ')}` : 'Add a tag'}
                    className="relative hit-slop press press-fade active:opacity-60 text-right font-semibold text-primary"
                  >
                    {tags.length ? tags.map(t => `#${t}`).join(' ') : 'Add'}
                  </button>
                }
                wrap
                padded={false}
                isLast
              />
            )}
            <DetailRow label="Date" value={fmtDisplayDate(rec.date)} sub={fmtTime(rec.date)} padded={false} isLast />
            {/* What arrived, when it was a different currency from what
                left - the hero above is the sent figure. */}
            {rec.type === 'transfer' &&
              rec.toAmount != null &&
              (() => {
                const r = impliedRate(rec)
                return (
                  <DetailRow
                    label={`${rec.toAccount ?? 'Destination'} received`}
                    value={fmt(rec.toAmount, rec.toCurrency)}
                    sub={r ? `1 ${r.from} = ${Number(r.rate.toPrecision(4))} ${r.to}` : null}
                    padded={false}
                    isLast
                  />
                )
              })()}
            {transferFee && (
              <DetailRow
                label="Fee"
                value={fmt(transferFee.amount ?? 0, txCur)}
                sub={`Spent from ${transferFee.account}`}
                padded={false}
                isLast
              />
            )}
            {payment ? (
              <TransferLegs
                from={acctMap[payment.principal.fromAccount as string]}
                to={acctMap[payment.principal.toAccount as string]}
              />
            ) : (
              (fromAcct || toAcct) && <TransferLegs from={fromAcct} to={toAcct} />
            )}
          </div>
        </>
      )}
    </>
  )
}
