import { useState } from 'react'

import { unfoldLoanPayment, interestCarried } from '@/features/accounts/lib/loans'
import TagMenu from '@/features/tags/components/desktop/TagMenu'
import { canTag } from '@/features/tags/lib/tags'
import { isInstallmentRow } from '@/features/transactions/lib/installments'
import { fmtTime } from '@/features/transactions/lib/shared'
import { isRefund } from '@/features/transactions/lib/txMoney'
import { txGlyphCat, txRowWords, planWords } from '@/features/transactions/lib/txRow'
import { txBase, currencyOfTx } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import Btn from '@/shared/ui/desktop/Button'
import { Amount, AccountTile, CategoryTile } from '@/shared/ui/desktop/Display'
import Drawer from '@/shared/ui/desktop/Drawer'
import { IChevronDown, ITrash, IEdit, ITransfer, IUndo } from '@/shared/ui/desktop/Icons'

import { TxCategoryCell } from './TxCategoryCell'
import { moneyOf } from './TxParts'

import type { GlyphCategory } from '@/features/transactions/lib/txRow'
import type { Row } from '@/features/transactions/lib/webTxTable'
import type { Account, Category, Transaction } from '@/types'

/**
 * A row's details beside the list.
 */
interface TxDrawerProps {
  tx: Row | null
  catMap: Record<string, GlyphCategory>
  acctMap: Record<string, Partial<Account>>
  categories: Category[]
  onClose: () => void
  onEdit: (t: Row) => void
  onDelete: (t: Row) => void
  onRefile: (t: Row, c: Category) => void
  onRefund: (t: Row) => void
  refundable: boolean
}

export function TxDrawer({
  tx: openTx,
  catMap,
  acctMap,
  categories,
  onClose,
  onEdit,
  onDelete,
  onRefile,
  onRefund,
  refundable,
}: TxDrawerProps) {
  /* The row last shown stays in the panel while it slides out (ui/Drawer
     keeps it a moment after closing), rather than an empty panel leaving. */
  const [lastTx, setLastTx] = useState(openTx)
  if (openTx && openTx !== lastTx) setLastTx(openTx)
  const tx = openTx ?? lastTx
  const row = tx ? unfoldLoanPayment(tx) : null
  const m = tx ? moneyOf(tx) : null
  const cat = tx ? txGlyphCat(tx, catMap) : null
  const words = tx ? txRowWords(tx, catMap[tx.category as string]) : null
  const plan = planWords(tx)
  const foreign = row && currencyOfTx(row) !== (row.baseCurrency ?? currencyOfTx(row))
  return (
    <Drawer
      open={!!openTx}
      onClose={onClose}
      title={tx?.type === 'transfer' ? 'Transfer' : tx?.type === 'inflow' ? 'Income' : 'Expense'}
      footer={
        tx && (
          <>
            <Btn variant="danger" icon={<ITrash size={14} />} onClick={() => onDelete(tx)} className="mr-auto">
              Delete
            </Btn>
            {refundable && (
              <Btn variant="secondary" icon={<IUndo size={14} />} onClick={() => onRefund(tx)}>
                Refund
              </Btn>
            )}
            {/* Not a refund: the form only knows money going out, so Edit
              opened a page that said it could not be edited. */}
            {!isRefund(tx) && (
              <Btn variant="primary" icon={<IEdit size={14} />} onClick={() => onEdit(tx)}>
                Edit
              </Btn>
            )}
          </>
        )
      }
    >
      {tx && row && m && words && (
        <div>
          <div className="flex items-center gap-3 mb-5">
            {tx.type === 'transfer' ? (
              <span className="d-tile d-tile-lg" style={{ background: 'var(--d-sunken)', color: 'var(--d-text-2)' }}>
                <ITransfer size={18} />
              </span>
            ) : (
              <CategoryTile cat={cat} size="lg" />
            )}
            <div className="min-w-0">
              <div className="text-15 font-semibold text-[var(--d-text)] truncate">{plan?.title ?? words.title}</div>
              <div className="text-12 d-cell-faint truncate">
                {words.where}
                {words.kind ? ` · ${words.kind}` : ''}
              </div>
            </div>
          </div>
          <Amount
            value={m.value}
            currency={m.currency}
            kind={m.kind}
            className="block text-[28px] leading-9 font-semibold tracking-tight d-figure"
          />
          {foreign && (
            <div className="mt-1 text-12 d-cell-faint d-num">≈ {fmt(Math.abs(txBase(row)))} in your currency</div>
          )}
          <div className="d-divider my-5" />
          <dl className="d-dl">
            {row.type === 'transfer' ? (
              <>
                <dt>From</dt>
                <dd className="flex items-center gap-2">
                  <AccountTile account={acctMap[row.fromAccount as string] ?? { name: row.fromAccount }} size="sm" />
                  {row.fromAccount}
                </dd>
                <dt>To</dt>
                <dd className="flex items-center gap-2">
                  <AccountTile account={acctMap[row.toAccount as string] ?? { name: row.toAccount }} size="sm" />
                  {row.toAccount}
                </dd>
                {interestCarried(tx) ? (
                  <>
                    <dt>Interest</dt>
                    <dd className="d-num">{fmt(interestCarried(tx), m.currency)}</dd>
                  </>
                ) : null}
              </>
            ) : (
              <>
                <dt>Category</dt>
                <dd>
                  <TxCategoryCell tx={tx} categories={categories} catMap={catMap} onPick={c => onRefile(tx, c)} />
                </dd>
                <dt>Account</dt>
                <dd className="flex items-center gap-2">
                  <AccountTile account={acctMap[row.account as string] ?? { name: row.account }} size="sm" />
                  {row.account}
                </dd>
              </>
            )}
            {canTag(tx) && (
              <>
                <dt>Tags</dt>
                <dd>
                  <TagMenu
                    rows={[tx as Transaction]}
                    trigger={
                      <button
                        type="button"
                        aria-label={tx.tags?.length ? `Tags: ${tx.tags.join(', ')}` : 'Add a tag'}
                        className="group inline-flex items-center gap-1.5 max-w-full min-h-8 py-1 px-2.5 -mx-2.5 rounded-full text-left hover:bg-[var(--d-hover)] text-[var(--d-text-2)] hover:text-[var(--d-text)]"
                      >
                        <span className="min-w-0 break-words">
                          {tx.tags?.length ? tx.tags.map(t => `#${t}`).join(' ') : 'Add'}
                        </span>
                        <IChevronDown size={12} className="opacity-0 group-hover:opacity-70 shrink-0" />
                      </button>
                    }
                  />
                </dd>
              </>
            )}
            <dt>Date</dt>
            <dd>
              {new Date(tx.date).toLocaleDateString('en-PH', {
                weekday: 'short',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
              {' · '}
              {fmtTime(tx.date)}
            </dd>
            {row.description && !plan && (
              <>
                <dt>Description</dt>
                <dd>
                  <span className="break-words min-w-0">{row.description}</span>
                </dd>
              </>
            )}
            {plan ? (
              <>
                <dt>Plan</dt>
                <dd className="d-num">
                  {fmt(plan.each, m.currency)} × {plan.count}
                  {plan.billed != null ? ` · ${plan.billed} of ${plan.count} billed` : ''}
                </dd>
              </>
            ) : (
              isInstallmentRow(tx) && (
                <>
                  <dt>Plan</dt>
                  <dd>Installment payment</dd>
                </>
              )
            )}
            {tx.splitId && (
              <>
                <dt>Split</dt>
                <dd>Shared</dd>
              </>
            )}
            {isRefund(tx) && (
              <>
                <dt>Refund</dt>
                <dd>Yes</dd>
              </>
            )}
          </dl>
        </div>
      )}
    </Drawer>
  )
}
