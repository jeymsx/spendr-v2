import { useState, useEffect } from 'react'

import db, { UNSYNCED } from '@/db/db'
import { fieldsFor } from '@/db/tags'
import { applyBalanceEffect } from '@/db/txHelpers'
import { CardThumb, TransferLegs } from '@/features/accounts/components/AccountLine'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { tagRows } from '@/features/tags/lib/tagRows'
import { tagsOn } from '@/features/tags/lib/tags'
import { receivedLeg } from '@/features/transactions/lib/transferLegs'
import { IconTemplate } from '@/shared/components/Icons'
import { useTable } from '@/shared/hooks/useTable'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt, baseDecimals } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler, numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { KIND, type KindLook } from '@/shared/lib/tones'
import { toDateInput } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import AmountHero from '@/shared/ui/AmountHero'
import AmountInput from '@/shared/ui/AmountInput'
import Button from '@/shared/ui/Button'
import DetailRow from '@/shared/ui/DetailRow'
import { fieldFrame } from '@/shared/ui/Field'
import Sheet from '@/shared/ui/Sheet'
import Tag from '@/shared/ui/Tag'

import type { Template } from '@/types'

const TYPE_CONFIG: Record<string, KindLook> = KIND

export interface TemplateConfirmSheetProps {
  open: boolean
  onClose: () => void
  template: Template | null | undefined
}

export default function TemplateConfirmSheet({ open, onClose, template }: TemplateConfirmSheetProps) {
  const { showToast } = useToast()
  const [saving, setSaving] = useState(false)
  const [amountStr, setAmountStr] = useState('')
  const [description, setDescription] = useState('')

  const accounts = useTable('accounts', [])
  const categories = useTable('categories', [])
  const trips = useTable('trips', [])

  useEffect(() => {
    if (open && template) {
      // Hydrate-on-open. The sheet renders null when closed but stays
      // mounted through its own exit animation, so the parent can neither
      // unmount nor re-key it to reset these fields for the next record.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAmountStr(numToMoneyStr(template.amount ?? 0))
      setDescription(template.description ?? '')
      setSaving(false)
    }
  }, [open, template])

  /* Sheet owns the overlay, the panel, the handle, the scroll lock, Escape,
     the focus trap and the exit animation. */
  if (!template) return null

  const cfg = TYPE_CONFIG[template.type] ?? TYPE_CONFIG.expense
  const amount = parseMoney(amountStr)
  /* The hero's value carries the type's sign ahead of the mark, "−₱500" on
     an expense, and that minus is U+2212 - which moneyChangeHandler rightly
     refuses as a negative, so every key typed into an expense template's
     amount snapped back. The sign is decoration; it comes off first. */
  const onAmount = (e: { target: { value: string } }) => {
    const raw = String(e.target.value)
    const value = cfg.sign && raw.startsWith(cfg.sign) ? raw.slice(cfg.sign.length) : raw
    moneyChangeHandler(
      setAmountStr,
      baseDecimals(currencyOfAccountName(template?.account ?? template?.fromAccount)),
    )({ target: { value } })
  }
  const category = (categories ?? []).find(c => c.name === template.category)
  const account = (accounts ?? []).find(a => a.name === template.account)
  const fromAccount = (accounts ?? []).find(a => a.name === template.fromAccount)
  const toAccount = (accounts ?? []).find(a => a.name === template.toAccount)
  /* A template cannot ask what arrived, so a transfer between two currencies
     is written at today's rate - and not at all when there is no rate, since
     the only other figure available is the same number in the wrong
     currency. See features/transactions/lib/transferLegs.ts. */
  const leg =
    template.type === 'transfer'
      ? receivedLeg({ fromAccount: template.fromAccount, toAccount: template.toAccount, amount })
      : null
  const blocked = !!leg && !leg.ok

  // Declared after the `if (!template) return null` above, so it always has one.
  async function handleSave() {
    if (amount <= 0 || blocked) return
    setSaving(true)
    try {
      const now = new Date()
      const dateISO = now.toISOString()
      const updISO = now.toISOString()

      if (template!.type === 'transfer') {
        await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
          const received = leg?.toAmount != null ? { toAmount: leg.toAmount, toCurrency: leg.toCurrency } : {}
          await db.transactions.add({
            txId: crypto.randomUUID(),
            type: 'transfer',
            amount,
            ...received,
            fromAccount: template!.fromAccount,
            toAccount: template!.toAccount,
            date: dateISO,
            synced: UNSYNCED,
            updatedAt: updISO,
          })
          await applyBalanceEffect({
            type: 'transfer',
            amount,
            ...received,
            fromAccount: template!.fromAccount,
            toAccount: template!.toAccount,
          })
        })
      } else {
        /* An expense on a trip's days starts with the trip's tag, as it does
           on the form; there is no field here to show it in, so it is said
           after, with the way out. */
        const tags = template!.type === 'expense' ? tagsOn(trips, toDateInput(now)) : []
        const tagged = await fieldsFor(tags)
        const id = await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
          const added = await db.transactions.add({
            ...tagged,
            txId: crypto.randomUUID(),
            type: template!.type,
            amount,
            description: description.trim(),
            category: template!.category,
            account: template!.account,
            date: dateISO,
            synced: UNSYNCED,
            updatedAt: updISO,
          })
          await applyBalanceEffect({ type: template!.type, amount, account: template!.account })
          return added
        })
        if (tags.length) {
          const row = await db.transactions.get(id)
          const words = tags.map(t => `#${t}`).join(' ')
          showToast(`Saved to ${words}`, 'success', {
            actionLabel: tags.length === 1 ? `Not ${words}` : 'No tags',
            onAction: () => row && tagRows(showToast, [row], { remove: tags }),
          })
          onClose()
          return
        }
      }
      showToast('Transaction saved')
      onClose()
    } catch (e) {
      console.error('[TemplateConfirmSheet] save failed:', e)
      showToast('Could not save the transaction. Try again.', 'error')
      setSaving(false)
    }
  }

  /* Built as a list so the shared row can draw its own separators and know
     which one is last. Same four conditions, in the same order. */
  /* The same two rows the confirm and detail sheets draw, drawn the same way.

     The category glyph had no alignment of its own, so it sat on the text
     baseline and hung below the name - which is the "weird icon" you can see
     without being able to name. The other sheets pass
     `inline-block mr-1.5 -mt-px`; so does this one now.

     The account was an 8px colour dot. Everywhere else in the app an account
     is its card - GCash is the blue one - and this was the last sheet still
     reducing it to the one thing about it you never learned. */
  const detailRows = [
    category && {
      label: 'Category',
      value: (
        <>
          <CategoryGlyph cat={category} size={14} className="inline-block mr-1.5 -mt-px" />
          {category.name}
        </>
      ),
    },
    account && {
      label: 'Account',
      value: (
        <span className="inline-flex items-center gap-2 align-middle">
          <CardThumb account={account} sm />
          {account.name}
        </span>
      ),
    },
  ].filter((row): row is { label: string; value: React.JSX.Element } => !!row)

  const actions = (
    <div className="flex gap-3">
      <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
        Cancel
      </Button>
      <Button className="flex-[2]" onClick={handleSave} loading={saving} disabled={amount <= 0 || blocked}>
        {saving ? 'Saving…' : 'Save'}
      </Button>
    </div>
  )

  return (
    <Sheet
      open={open}
      onClose={onClose}
      z={120}
      dismissible={!saving}
      ariaLabel={`Use template ${template.name}`}
      footer={actions}
    >
      {/* The confirm sheet's shape, because this IS a confirm sheet.

          It had its own: a left-aligned badge row, two label-dot-value pills
          for the amount and the note, and the facts boxed in a recessed card.
          Saving a transaction from a template and saving one from the form
          are the same act one tap apart, and they looked like different
          screens. */}
      <div>
        <div className="flex items-center justify-center gap-2">
          <Tag tone={cfg.tag} size="lg">
            {cfg.label}
          </Tag>
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">
            <IconTemplate size={13} className="inline-block mr-1 -mt-px" />
            {template.name}
          </span>
        </div>

        {/* The amount, large and still editable - a template's figure is the
            one thing you change on the way past. */}
        <AmountHero color={cfg.color} className="mt-5 mb-6">
          <AmountInput
            value={amountStr}
            onChange={onAmount}
            label="Amount"
            sign={cfg.sign}
            color={cfg.color}
            currency={currencyOfAccountName(template?.account ?? template?.fromAccount)}
          />
        </AmountHero>

        {/* One list, not a card of rows - matching the confirm sheet, where
            every row is `isLast` because nothing is drawn between them and
            the sheet already owns the gutter. */}
        <div className="flex flex-col">
          {template.type !== 'transfer' && (
            <div className="py-2.5">
              <div className={fieldFrame(false)}>
                <span className="text-13 text-slate-500 dark:text-slate-400 shrink-0">Description</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDescription(e.target.value)}
                  placeholder="Optional"
                  maxLength={100}
                  className="flex-1 min-w-0 bg-transparent outline-none text-right
                    text-14 font-medium text-slate-800 dark:text-white
                    placeholder-slate-400 dark:placeholder-slate-500 placeholder:font-normal"
                />
              </div>
            </div>
          )}

          {detailRows.map(row => (
            <DetailRow key={row.label} label={row.label} value={row.value} padded={false} isLast />
          ))}

          {leg?.toCurrency && leg.toAmount != null && (
            <DetailRow
              label={`${template.toAccount} receives`}
              value={`≈ ${fmt(leg.toAmount, leg.toCurrency)}`}
              sub="At today's rate"
              padded={false}
              isLast
            />
          )}
          {blocked && (
            <p className="py-2 text-12 text-amber-600 dark:text-amber-400">
              No exchange rate yet. Log this from Transfer instead.
            </p>
          )}

          {(fromAccount || toAccount) && <TransferLegs from={fromAccount} to={toAccount} />}
        </div>
      </div>
    </Sheet>
  )
}
