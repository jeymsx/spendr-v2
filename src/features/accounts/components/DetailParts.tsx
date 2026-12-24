/**
 * The pieces AccountDetail builds its page out of.
 *
 * Lifted out of Accounts.tsx unchanged. They were only ever there because the
 * detail sheet used to live in that file too; it has been its own page for a
 * while, and these stayed behind.
 */
import { interestCarried, isLoanPayment, unfoldLoanPayment } from '@/features/accounts/lib/loans'
import CategoryTile from '@/features/categories/components/CategoryTile'
import { planFactor } from '@/features/transactions/lib/installments'
import { amountDisplay, TONE_CLASS, isRefund } from '@/features/transactions/lib/txMoney'
import { txGlyphCat, txKindLabel, planWords } from '@/features/transactions/lib/txRow'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import ListRow from '@/shared/ui/ListRow'
import Tag from '@/shared/ui/Tag'

import { fmtTxDate, fmtTxTime } from './Shared'

import type { PlanTx } from '@/features/transactions/lib/installments'
import type { GlyphCategory } from '@/features/transactions/lib/txRow'
import type { Transaction } from '@/types'

/** A row as an account's history hands it in: a transaction, maybe with its
 *  installment plan folded on (features/transactions/lib/installments) or a loan payment's
 *  interest (features/accounts/lib/loans). */
export type DetailTx = Transaction & PlanTx & { loanInterest?: Partial<Transaction> }

// ── Account detail sheet ───────────────────────────────────────────────────────

// ── Credit statement transaction section ────────────────────────────────────────

export interface CreditTxSectionProps {
  title: React.ReactNode
  dateRange?: React.ReactNode
  txs: DetailTx[]
  total: number
  accountName?: string | null
  emptyLabel?: string
  totalColor?: string
  totalSign?: string
  onSelect?: (tx: DetailTx) => void
  catMap?: Record<string, GlyphCategory>
}

export function CreditTxSection({
  title,
  dateRange,
  txs,
  total,
  accountName,
  emptyLabel,
  totalColor,
  totalSign = '',
  onSelect,
  catMap = {},
}: CreditTxSectionProps) {
  return (
    <div className="mb-5">
      <div className="flex items-center justify-between mb-2">
        <div>
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">{title}</p>
          {dateRange && <p className="text-10 text-slate-400 dark:text-slate-600 mt-0.5">{dateRange}</p>}
        </div>
        <p className={`text-sm font-bold tabular-nums ${totalColor}`}>
          {totalSign}
          {fmt(total, currencyOfAccountName(accountName))}
        </p>
      </div>

      {txs.length === 0 && emptyLabel ? (
        <Card>
          {/* A statement that billed nothing is still an empty state, and it
              was the one saying so in bare text. The receipt is the right
              glyph for it - one statement's worth, where the ledger glyph is
              a whole history.

              A raised card like every other one on the page. It was recessed,
              which reads as a well sunk into the page - right for something
              inside a card, wrong for a card that IS the section. Sitting
              between two raised ones it just looked grey. */}
          <EmptyState size="sm" art="receipt" title={emptyLabel} />
        </Card>
      ) : (
        <Card clip>
          {txs.map((tx, i) => (
            <div key={tx.id ?? i}>
              <DetailTxRow tx={tx} accountName={accountName} onSelect={onSelect} catMap={catMap} />
              {i < txs.length - 1 && <Divider inset="glyph" />}
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}

// ── Detail transaction row ─────────────────────────────────────────────────────

export interface DetailTxRowProps {
  tx: DetailTx
  /** Whose side of the row you are on. */
  accountName?: string | null
  onSelect?: (tx: DetailTx) => void
  catMap?: Record<string, GlyphCategory>
  /** Overrides the headline, for a page whose subject is not an account -
   *  see CategoryDetail. */
  label?: string | null
  /** Overrides the second line's tail. */
  meta?: string | null
}

export function DetailTxRow({
  tx: row,
  accountName,
  onSelect,
  catMap = {},
  label: labelOverride = null,
  meta: metaOverride = null,
}: DetailTxRowProps) {
  // A loan payment folded into one row (features/accounts/lib/loans.ts) is its transfer, carrying its interest.
  const tx = unfoldLoanPayment(row)
  const cat = catMap[String(tx.category)]
  const glyph = txGlyphCat(tx, catMap)
  const isTransfer = tx.type === 'transfer'
  const loan = isLoanPayment(tx)
  const onLoanPage = loan && tx.toAccount === accountName

  // Sign and colour are relative to THIS ACCOUNT, not to the transaction's
  // own type, and that is the one thing not copied from the Transactions
  // page. There, a transfer is a neutral blue with no sign, because it is a
  // single event between two accounts. Here you are looking at one side of
  // it, so what matters is whether the money left or arrived: a transfer out
  // reads red and negative, a transfer in green and positive.
  /* amountDisplay knows about refunds, which this block could not: a refund
     is an expense stored at a NEGATIVE amount, so the branch below used to
     render "−₱-500.00" and colour money coming back as money going out. It
     takes the account so a transfer is still signed by the side being
     looked at. */
  const { sign, magnitude: own, tone, currency } = amountDisplay(tx, { account: accountName })
  // The whole payment: what left the account, interest and all - or, in a
  // category's list, an installment plan's whole price (features/transactions/lib/installments).
  const magnitude = own * planFactor(row) + interestCarried(row)
  const plan = planWords(row)
  const isOneSided = tx.type !== 'transfer' && tx.account !== accountName
  const color = isOneSided ? 'text-slate-600 dark:text-slate-300' : TONE_CLASS[tone as keyof typeof TONE_CLASS]

  const isTransferFee = tx.type === 'expense' && tx.category === 'Transfer Fee'
  const refunded = isRefund(tx)

  /* A loan payment is titled with the loan, from the account that paid it,
     and simply "Loan payment" on the loan's own page - its note, "Loan
     payment · Car Loan", named the loan a second time on both. */
  const label =
    labelOverride ??
    plan?.title ??
    (loan
      ? onLoanPage
        ? 'Loan payment'
        : tx.toAccount
      : tx.description ||
        (isTransfer
          ? tx.fromAccount === accountName
            ? `To ${tx.toAccount ?? ''}`
            : `From ${tx.fromAccount ?? ''}`
          : (tx.category ?? '—')))

  // The second line does not repeat the account - you are on its page - so it
  // carries the DATE, which the Transactions page can leave out because its
  // rows sit under date headers and these do not. Then the counterparty for a
  // transfer, or the category otherwise.
  /* An unnamed transfer already puts the counterparty in the LABEL - "From
     Maya Savings" - so repeating it here as "← Maya Savings" printed the same
     account twice on one row. It earns its place only when a description took
     the label instead. */
  const meta =
    metaOverride ??
    (loan
      ? onLoanPage
        ? `From ${tx.fromAccount ?? ''}`
        : 'Loan payment'
      : isTransfer
        ? tx.description
          ? tx.fromAccount === accountName
            ? `To ${tx.toAccount ?? ''}`
            : `From ${tx.fromAccount ?? ''}`
          : ''
        : // "Adjustment" and "Debt" for the rows the app writes itself (features/transactions/lib/txRow).
          txKindLabel(tx, cat))

  // Tappable so charges reachable only from here can still be edited or
  // deleted — scheduled installments are filtered out of the Transactions
  // list, so this ledger is their only route to TxDetailSheet.
  return (
    <ListRow
      onClick={onSelect && (() => onSelect(tx))}
      /* The same tile the Transactions page draws, so a row means the same
         thing on both screens. */
      tile={<CategoryTile cat={glyph} />}
      title={label}
      /* Money arriving on a card reads as a payment unless it says otherwise,
         and a refund is not one. */
      tag={isTransferFee ? <Tag tone="warn">Fee</Tag> : refunded ? <Tag tone="good">Refund</Tag> : null}
      sub={`${fmtTxDate(tx.date)}${meta ? ` · ${meta}` : ''}`}
      value={
        <span className={color}>
          {sign}
          {fmt(magnitude, currency)}
        </span>
      }
      note={fmtTxTime(tx.date)}
    />
  )
}
