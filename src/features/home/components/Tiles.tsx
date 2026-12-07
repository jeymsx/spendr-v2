import { Link } from 'react-router-dom'

import BrandMark from '@/features/accounts/components/BrandMark'
import BrandWatermark from '@/features/accounts/components/BrandWatermark'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { INVESTMENT_KIND_LABEL } from '@/features/accounts/lib/accountMeta'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'
import { interestCarried } from '@/features/accounts/lib/loans'
import BudgetMeter, { budgetTone } from '@/features/budget/components/BudgetMeter'
import CategoryTile from '@/features/categories/components/CategoryTile'
import { planFactor } from '@/features/transactions/lib/installments'
import { isRefund } from '@/features/transactions/lib/txMoney'
import { txRowWords, planWords } from '@/features/transactions/lib/txRow'
import { currencyOfTx } from '@/shared/lib/money/fxContext'
import { fmt, fmtHidden } from '@/shared/lib/money/money'
import Card from '@/shared/ui/Card'
import { EmptyArt } from '@/shared/ui/EmptyState'
import { RowDivider } from '@/shared/ui/Presence'
import RollingNumber from '@/shared/ui/RollingNumber'
import { useSwap } from '@/shared/ui/useSwap'

import { ACCOUNT_ICON, fmtDate } from './Shared'

import type { LoanFolded } from '@/features/accounts/lib/loans'
import type { PlanLead } from '@/features/transactions/lib/installments'
import type { GlyphCategory } from '@/features/transactions/lib/txRow'
import type { Account, Category, Transaction } from '@/types'

// ── Account card ───────────────────────────────────────────────────────────────

/**
 * The home carousel card. Same brand face as the Accounts tab, at carousel
 * size, so an account looks like the same object in both places - which is
 * the point of giving them card identities at all.
 */
export interface AccountCardProps {
  acct: Account
  hidden: boolean
  onClick: () => void
  /** A credit card's standing (features/accounts/lib/creditCycle getCreditStatus); none for other accounts. */
  stmt?: { currentBalance?: number } | null
}

export function AccountCard({ acct, hidden, onClick, stmt }: AccountCardProps) {
  const isCredit = acct.type === 'credit'
  const available = isCredit ? (acct.creditLimit ?? 0) - (stmt?.currentBalance ?? 0) : null
  /* A loan reads what is owed (its balance is stored negative); an
     investment reads its value, labelled with what kind it is. */
  const isLoan = acct.type === 'loan'
  const isInvestment = acct.type === 'investment'
  const figure = isCredit ? available : isLoan ? -(acct.balance ?? 0) : (acct.balance ?? 0)
  const figureLabel = isCredit ? 'Available' : isLoan ? 'Owed' : isInvestment ? 'Value' : 'Balance'

  const meta = ACCOUNT_ICON[acct.type] ?? ACCOUNT_ICON.bank
  const kindLabel = isInvestment ? (INVESTMENT_KIND_LABEL[acct.kind ?? ''] ?? meta.label) : meta.label
  const brand = accountBrand(acct)
  // The rail's eye button: the figure swaps through a blur - ui/useSwap.
  const swap = useSwap(hidden)

  return (
    <button
      onClick={onClick}
      className="acct-card shrink-0 w-[188px] rounded-2xl px-4 pt-3.5 pb-4 text-left flex flex-col
        text-white"
      style={
        {
          '--card-from': brand.from,
          '--card-to': brand.to,
          // Slightly taller than a card's true 1.586 so the balance and its
          // label have room to breathe; the Accounts faces keep the exact ratio.
          aspectRatio: '1.45',
        } as React.CSSProperties
      }
      data-brand={brand.key}
      data-design={normalizeDesign(acct.design)}
      data-compact=""
    >
      <BrandWatermark brand={brand} />

      <div className="flex items-center gap-2">
        <BrandMark mark={brand.mark} size={18} className="shrink-0" />
        <p className="text-10 font-medium text-white/65 truncate">{kindLabel}</p>
      </div>

      <p className="text-13 font-semibold truncate mt-2">{acct.name}</p>

      <div className="mt-auto pt-1">
        <p className="text-10 font-semibold text-white/60 mb-0.5">{figureLabel}</p>
        <p key={hidden ? 'h' : 's'} className={`${swap} text-17 font-bold tabular-nums leading-none`}>
          {/* Its own id: this face shows what is AVAILABLE on a card, the
              Accounts face what is owed, so the two are different figures. */}
          {hidden ? (
            fmtHidden(acct.currency)
          ) : (
            <RollingNumber
              id={`home-card:${acct.id}:${acct.currency}`}
              value={figure!}
              format={(v: number) => fmt(v, acct.currency)}
            />
          )}
        </p>
      </div>
    </button>
  )
}

// ── Quick add button ───────────────────────────────────────────────────────────

// ── Budget summary tile ───────────────────────────────────────────────────────

/**
 * The month's budget in one line.
 *
 * The headline is a percentage rather than an amount on purpose: "using 65%"
 * is a judgement you can act on without doing arithmetic, where "₱13,400 of
 * ₱20,600" is two numbers you have to divide first. The amounts are still
 * there underneath for anyone who wants them.
 *
 * With no budgets set this becomes the prompt to set one, because an empty
 * meter would imply everything is fine when nothing is being tracked at all.
 */
export interface BudgetSummaryTileProps {
  totals: { budget: number; spent: number; pct: number }
}

export function BudgetSummaryTile({ totals }: BudgetSummaryTileProps) {
  const hasBudget = totals.budget > 0
  const pct = Math.round(totals.pct)
  const { textClass } = budgetTone(totals.pct)

  if (!hasBudget) {
    return (
      /* Straight to the limits, not the settings index: that is a list of a
         dozen other things, and the one you came for is a tap further. */
      <Card as={Link} to="/settings/budgets" padding="md" interactive className="block">
        <p className="text-15 text-slate-800 dark:text-white">
          No <span className="font-bold">spending budget</span> set
        </p>
        <p className="text-12 text-slate-500 dark:text-slate-400 mt-0.5">
          <span className="font-semibold text-primary">Set a monthly limit</span> for a category
        </p>
        <BudgetMeter pct={0} className="mt-3.5" />
      </Card>
    )
  }

  return (
    <Card
      as={Link}
      to="/budget"
      padding="md"
      interactive
      className="block"
      // The visible words, in order, as a link's name must hold them; then where it goes.
      aria-label={`Using ${pct}% of spending budget, ${fmt(totals.spent)} of ${fmt(totals.budget)}. View the full breakdown.`}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-15 text-slate-800 dark:text-white">
            Using <span className={`font-bold ${textClass}`}>{pct}%</span> of spending budget
          </p>
          {/* Keeps the two lines' words apart for the link's name check; between blocks it draws nothing. */}{' '}
          <p className="text-12 text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {fmt(totals.spent)} of {fmt(totals.budget)}
          </p>
        </div>
        <span
          className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center
            bg-white dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.10]
            text-slate-500 dark:text-slate-300 shadow-sm"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 18l6-6-6-6" />
          </svg>
        </span>
      </div>

      <BudgetMeter pct={totals.pct} className="mt-3.5" />
    </Card>
  )
}

// ── Budget chip (compact 2-col grid) ──────────────────────────────────────────

/** A row as Recent lists it: an installment plan folded to its purchase, a loan payment with its interest. */
export type TxRowTx = LoanFolded<Transaction & { plan?: PlanLead }>

export interface TxRowProps {
  tx: TxRowTx
  cat?: Category
  glyph?: GlyphCategory | Category | null
  isLast: boolean
}

export function TxRow({ tx, cat, glyph = cat, isLast }: TxRowProps) {
  const words = txRowWords(tx, cat)
  // An installment plan's purchase: its name, its term, its whole price (features/transactions/lib/installments).
  const plan = planWords(tx)
  const title = plan?.title ?? words.title
  const { where } = words
  const kind = plan ? `${fmt(plan.each, currencyOfTx(tx))} × ${plan.count}` : words.kind
  /* A refund is a negative expense (features/transactions/lib/txMoney.ts): money back, so it reads
     as the Transactions list reads it - green, with a plus - not as "-−". */
  const refund = isRefund(tx)
  const isExpense = tx.type === 'expense' && !refund
  const isInflow = tx.type === 'inflow' || refund
  const amountCls = isExpense
    ? 'text-red-500 dark:text-red-400'
    : isInflow
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-primary'
  // U+2212, the minus the Transactions list and Next 30 days use, not a hyphen.
  const amountSign = isExpense ? '−' : isInflow ? '+' : ''

  return (
    <>
      <div className="flex items-center gap-3 px-4 py-3.5">
        {/* category icon */}
        <CategoryTile cat={glyph} glyph={18} />

        {/* description + account */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{title}</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 truncate mt-0.5">
            {where}
            {kind ? ` · ${kind}` : ''}
          </p>
        </div>

        {/* amount + date */}
        <div className="text-right shrink-0">
          <p className={`text-sm font-semibold tabular-nums ${amountCls}`}>
            {amountSign}
            {fmt(Math.abs((tx.amount ?? 0) * planFactor(tx) + interestCarried(tx)), currencyOfTx(tx))}
          </p>
          <p className="text-11 text-slate-400 dark:text-slate-500 mt-0.5">{fmtDate(tx.date)}</p>
        </div>
      </div>
      {/* A slot rather than a condition: when the last row leaves, the one
        above it loses its line with the same motion - ui/Presence.tsx. */}
      <RowDivider hidden={isLast} />
    </>
  )
}

// ── Empty states ───────────────────────────────────────────────────────────────

/* Where the first account card would be, the size of one, with the wallet
   every other "no accounts" moment draws. */
export interface EmptyPillProps {
  label: string
}

export function EmptyPill({ label }: EmptyPillProps) {
  return (
    <div className="card shrink-0 h-24 w-36 rounded-2xl flex flex-col items-center justify-center gap-0.5 border-dashed">
      <EmptyArt name="wallet" size={48} />
      <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
    </div>
  )
}

export function IconSettings() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  )
}

export interface TileIconProps {
  size?: number
}

export function IconEye({ size = 18 }: TileIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

/** Two arrows passing: the wallet's switch between what you have and what you owe. */
export function IconFlipSides({ size = 18 }: TileIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 20V4" />
      <path d="M3 8l4-4 4 4" />
      <path d="M17 4v16" />
      <path d="M13 16l4 4 4-4" />
    </svg>
  )
}

export function IconEyeOff({ size = 18 }: TileIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  )
}
