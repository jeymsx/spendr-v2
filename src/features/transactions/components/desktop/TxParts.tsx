import { unfoldLoanPayment, interestCarried } from '@/features/accounts/lib/loans'
import { isSpend, isIncome } from '@/features/transactions/lib/flows'
import { isInstallmentRow, planFactor } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { amountDisplay, isRefund } from '@/features/transactions/lib/txMoney'
import { txGlyphCat, txRowWords, planWords } from '@/features/transactions/lib/txRow'
import { txBase, currencyOfTx } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { QUIET } from '@/shared/lib/tones'
import { Amount, AccountTile, CategoryTile } from '@/shared/ui/desktop/Display'
import { ITransfer } from '@/shared/ui/desktop/Icons'
import MiddleTruncate from '@/shared/ui/MiddleTruncate'

import type { PlanTx } from '@/features/transactions/lib/installments'
import type { GlyphCategory } from '@/features/transactions/lib/txRow'
import type { Account, Transaction } from '@/types'

/**
 * A transaction row's cells, shared by every desktop table that lists
 * transactions - Transactions, Home's recent rows, an account's and a
 * category's - so a row reads the same wherever it is.
 */

/** A row as a table hands it in: a transaction, folded onto its plan or its loan's interest when it has one. */
export type TxRow = PlanTx & { loanInterest?: Partial<Transaction> | null }

/** "Oct 5", with the year when it is not this one. */
export function shortDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  })
}

/**
 * What a row's money did, for its colour and sign. `account` is the side
 * an account's own page is looking from: a transfer out of it reads as money
 * out, into it as money in.
 */
export function moneyOf(row: TxRow, account: string | null = null) {
  const tx = unfoldLoanPayment(row)
  const { magnitude, tone, currency } = amountDisplay(tx, { account })
  const kind = tone as 'out' | 'in' | 'refund' | 'transfer'
  // An installment plan's purchase: its whole price, not its first payment (features/transactions/lib/installments).
  return { value: magnitude * planFactor(row) + interestCarried(row), currency, kind }
}

/** Spent and came in, in the ledger's currency. */
export function totalsOf(rows: PlanTx[]) {
  let spent = 0
  let earned = 0
  for (const t of rows) {
    if (isSpend(t)) spent += txBase(t) * planFactor(t)
    else if (isIncome(t)) earned += txBase(t)
  }
  return { spent, earned, net: earned - spent }
}

/**
 * The description cell: the category's tile (or a transfer's arrows), what
 * the row says, and a badge for what is special about it.
 */
export interface TxDescriptionProps {
  tx: TxRow
  catMap: Record<string, GlyphCategory>
}

export function TxDescription({ tx, catMap }: TxDescriptionProps) {
  const cat = catMap[tx.category as string]
  const glyph = txGlyphCat(tx, catMap)
  const plan = planWords(tx)
  const title = plan?.title ?? txRowWords(tx, cat).title
  return (
    <span className="flex items-center gap-2.5 min-w-0">
      {tx.type === 'transfer' ? (
        <span className="d-tile d-tile-sm" style={{ background: 'var(--d-sunken)', color: 'var(--d-text-2)' }}>
          <ITransfer size={13} />
        </span>
      ) : (
        <CategoryTile cat={glyph} size="sm" />
      )}
      <MiddleTruncate text={title} className="font-medium" />
      {isRefund(tx) && <span className="d-badge d-badge-pos">Refund</span>}
      {plan ? (
        <span className="d-badge d-num">
          {fmt(plan.each, currencyOfTx(tx))} × {plan.count}
        </span>
      ) : (
        isInstallmentRow(tx) && <span className="d-badge">Plan</span>
      )}
      {tx.splitId && <span className="d-badge">Split</span>}
      {(tx.date ?? '') > scheduledCutoff() && <span className="d-badge d-badge-accent">Upcoming</span>}
    </span>
  )
}

/**
 * The account cell: the account's tile and name, or a transfer's two sides.
 */
export interface TxAccountProps {
  tx: TxRow
  acctMap: Record<string, Partial<Account>>
}

export function TxAccount({ tx, acctMap }: TxAccountProps) {
  const row = unfoldLoanPayment(tx)
  if (row.type === 'transfer') {
    return (
      <span className="flex items-center gap-1.5 min-w-0 d-cell-muted">
        <span className="truncate">{row.fromAccount}</span>
        <span className="d-cell-faint">→</span>
        <span className="truncate">{row.toAccount}</span>
      </span>
    )
  }
  return (
    <span className="flex items-center gap-2 min-w-0">
      <AccountTile account={acctMap[row.account as string] ?? ({ name: row.account } as Partial<Account>)} size="sm" />
      <span className="truncate d-cell-muted">{row.account}</span>
    </span>
  )
}

/** The amount cell. */
export interface TxAmountProps {
  tx: TxRow
  account?: string | null
}

export function TxAmount({ tx, account = null }: TxAmountProps) {
  const m = moneyOf(tx, account)
  return <Amount value={m.value} currency={m.currency} kind={m.kind} className="font-semibold" />
}

/** A category's dot and name, for a row that cannot be refiled. */
export interface TxCategoryTextProps {
  tx: TxRow
  catMap: Record<string, GlyphCategory>
}

export function TxCategoryText({ tx, catMap }: TxCategoryTextProps) {
  if (tx.type === 'transfer') return <span className="d-cell-faint">Transfer</span>
  const cat = txGlyphCat(tx, catMap)
  return (
    <span className="inline-flex items-center gap-1.5 d-cell-muted min-w-0 max-w-full">
      <span className="d-swatch rounded-full" style={{ background: cat?.color ?? QUIET }} />
      <span className="truncate">{cat?.name ?? tx.category ?? '—'}</span>
    </span>
  )
}
