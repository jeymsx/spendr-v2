import { useState, useEffect } from 'react'

import db from '@/db/db'
import DeleteConfirmSheet from '@/shared/components/DeleteConfirmSheet'
import { RowGroup, EditRow, RowInput, RowDate } from '@/shared/components/FormRows'
import SegTabs from '@/shared/components/SegTabs'
import { fmt, baseSymbol, zeroAmount } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler, numToMoneyStr } from '@/shared/lib/money/moneyInput'
import { MONEY_IN, MONEY_OUT } from '@/shared/lib/tones'
import { useAuth } from '@/shared/providers/AuthContext'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import DetailRow from '@/shared/ui/DetailRow'
import Sheet from '@/shared/ui/Sheet'
import { deleteDebtRemote } from '@/sync/sync'

import { fmtDueDate } from './Shared'

import type { Debt } from '@/types'

// ── Debt Form Sheet ────────────────────────────────────────────────────────────

export interface DebtFormSheetProps {
  open: boolean
  onClose: () => void
  /** The row being edited, or as much of one as the caller has; none to add. */
  editDebt?: Partial<Debt> | null
  defaultTab?: string
  defaultContact?: string
}

/** A field's message, or null once it has been typed into again. */
type FormErrors = { contact?: string | null; amount?: string | null; paid?: string | null }

export function DebtFormSheet({ open, onClose, editDebt, defaultTab, defaultContact }: DebtFormSheetProps) {
  const { showToast } = useToast()
  const { user } = useAuth()
  const [contact, setContact] = useState('')
  const [amountStr, setAmountStr] = useState('')
  const [paidStr, setPaidStr] = useState('0')
  const [dueDate, setDueDate] = useState('')
  const [type, setType] = useState('i_owe')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [confirmDel, setConfirmDel] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (open) {
      if (editDebt) {
        // Hydrate-on-open. The sheet renders null when closed but stays
        // mounted through its own exit animation, so the parent can neither
        // unmount nor re-key it to reset these fields for the next record.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setContact(editDebt.contact ?? editDebt.name ?? '')
        setAmountStr(editDebt.amount != null ? numToMoneyStr(editDebt.amount) : '')
        setPaidStr(editDebt.amountPaid != null ? numToMoneyStr(editDebt.amountPaid) : '0')
        setDueDate(editDebt.dueDate ? editDebt.dueDate.slice(0, 10) : '')
        setType(editDebt.type ?? 'i_owe')
        setNotes(editDebt.notes ?? '')
      } else {
        /* Opened from a person's own page, where who this is about is
           already settled - so it is filled in rather than asked for again. */
        setContact(defaultContact ?? '')
        setAmountStr('')
        setPaidStr('0')
        setDueDate('')
        setType(defaultTab ?? 'i_owe')
        setNotes('')
      }
      setErrors({})
      setConfirmDel(false)
      setDeleting(false)
    }
  }, [open, editDebt, defaultTab, defaultContact])

  async function handleSave() {
    const errs: FormErrors = {}
    if (!contact.trim()) errs.contact = 'Required'
    const amount = parseMoney(amountStr)
    if (!amountStr || amount <= 0) errs.amount = 'Enter a valid amount'
    const paid = parseMoney(paidStr)
    if (paid < 0) errs.paid = 'Cannot be negative'
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }

    setSaving(true)
    try {
      const data = {
        contact: contact.trim(),
        amount,
        amountPaid: Math.min(paid, amount),
        dueDate: dueDate || null,
        type,
        notes: notes.trim() || null,
      }
      if (editDebt) {
        await db.debts.update(editDebt.id!, data)
        showToast('Debt updated')
      } else {
        /* Debt types `name` as required, but this form has only ever written
           `contact`; features/logging/lib/people reads either. Cast rather than invent a name. */
        await db.debts.add({ ...data, createdAt: new Date().toISOString() } as Debt)
        showToast('Debt saved')
      }
      onClose()
    } catch (e) {
      console.error('[DebtForm] save failed:', e)
      showToast('Failed to save debt', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await db.debts.delete(editDebt!.id!)
      await deleteDebtRemote(user?.id, editDebt!.id!, editDebt!.syncId)
      onClose()
    } catch (e) {
      console.error('[DebtForm] delete failed:', e)
      showToast('Failed to delete debt', 'error')
      setDeleting(false)
    }
  }

  return (
    <>
      {/* Sheet owns the overlay, the panel, the grab handle, the scroll lock,
        Escape, the focus trap and the exit animation. Delete rides on the
        title row as `titleAction`, and Save is pinned under the scrolling body
        as `footer` so it cannot end up below the fold on a short screen. */}
      <Sheet
        // Typed into and dismissed by accident: asked first (ui/Sheet.tsx).
        unsaved="typed"
        open={open}
        onClose={onClose}
        scrim={40}
        maxHeight="92dvh"
        title={editDebt ? 'Edit debt' : 'Add debt'}
        titleAction={
          editDebt && (
            <Button
              size="xs"
              className="px-3"
              variant="dangerTint"
              onClick={() => setConfirmDel(true)}
              disabled={deleting}
            >
              Delete
            </Button>
          )
        }
        footer={
          <Button block size="lg" onClick={handleSave} loading={saving}>
            {editDebt ? 'Save changes' : 'Add debt'}
          </Button>
        }
      >
        <div>
          {/* ── The body ──
            Rebuilt from a stack of six outlined boxes, each with a small-caps
            label above it, into the two shapes the rest of the app uses for
            this job: the amount as the hero, and everything else as native
            settings rows in one card.

            The amount led the change. Every other place in Spendr where you
            type money - Add expense, Add inflow, Transfer, and now the payment
            sheet - opens with one big centred figure, because the amount IS
            the transaction. Here it was the third field down, the same size as
            a note, which made a debt feel like a form to fill rather than a
            number to record. */}

          <div className="flex flex-col items-center pt-1 pb-5">
            <input
              type="text"
              inputMode="decimal"
              autoFocus={!editDebt}
              placeholder={`${baseSymbol()}${zeroAmount()}`}
              value={amountStr}
              onChange={e => {
                moneyChangeHandler(setAmountStr)(e)
                setErrors(p => ({ ...p, amount: null }))
              }}
              aria-label="Amount"
              className="amount-input font-semibold tabular-nums bg-transparent text-center w-full
              text-slate-900 dark:text-white outline-none
              placeholder-slate-200 dark:placeholder-slate-800"
            />
            <p
              className={`text-xs mt-2 tracking-wide ${
                errors.amount ? 'text-red-500 dark:text-red-400 font-medium' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {errors.amount ?? 'Amount'}
            </p>
          </div>

          {/* Direction, as the app's segmented control - and the pill takes
            the colour of the side it is on, so the control itself says
            which way the money goes. Red and green are load-bearing here in
            a way they are not on a chart: they are the two states. */}
          <SegTabs
            tabs={[
              { value: 'i_owe', label: 'I owe' },
              { value: 'owed_to_me', label: 'Owed to me' },
            ]}
            value={type}
            onChange={setType}
            color={type === 'i_owe' ? MONEY_OUT : MONEY_IN}
          />

          <RowGroup className="mt-4">
            <EditRow label={errors.contact ? 'Who *' : 'Who'}>
              <RowInput
                value={contact}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setContact(e.target.value)
                  setErrors(p => ({ ...p, contact: null }))
                }}
                placeholder={type === 'i_owe' ? 'Who you owe' : 'Who owes you'}
                // 40, like every other name in the app (accounts, goals).
                maxLength={40}
                autoFocus={false}
              />
            </EditRow>

            {/* "Already paid" rather than "Amount Paid": this is a debt you
              are recording after the fact, and the question is how much of
              it is behind you. Zero is the answer almost every time, so it
              shows as a placeholder rather than a typed-in 0 you have to
              clear. */}
            <EditRow label={errors.paid ? 'Already paid *' : 'Already paid'}>
              {/* The peso rides in the value, not in a leading span. A RowInput
                is right-aligned and flex-1, so a span would claim the space
                and push the mark back against the label - the same reason
                TxDetailSheet's edit rows do it this way. moneyChangeHandler
                drops the mark on the way out, so parseMoney sees digits; a
                pre-strip to [0-9.] here used to drop a minus with it. */}
              <RowInput
                value={paidStr && paidStr !== '0' ? `${baseSymbol()}${paidStr}` : ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  moneyChangeHandler(setPaidStr)(e)
                  setErrors(p => ({ ...p, paid: null }))
                }}
                placeholder={`${baseSymbol()}${zeroAmount()}`}
                inputMode="decimal"
              />
            </EditRow>

            <EditRow label="Due date">
              <RowDate
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                display={dueDate ? fmtDueDate(dueDate) : ''}
              />
            </EditRow>

            <EditRow label="Note" isLast>
              <RowInput
                value={notes}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNotes(e.target.value)}
                placeholder="Optional"
              />
            </EditRow>
          </RowGroup>

          {(errors.contact || errors.paid) && (
            <p className="mt-2 px-1 text-xs text-red-500 dark:text-red-400">
              {errors.contact ? 'Say who this debt is with.' : errors.paid}
            </p>
          )}

          <div className="h-4 shrink-0" />
        </div>
      </Sheet>

      {/* The same sheet a transaction is deleted from, so a debt and a
          purchase are confirmed the same way. */}
      <DeleteConfirmSheet
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={handleDelete}
        busy={deleting}
        title="Delete this debt?"
        body="The entry goes. Nothing in the ledger moves."
        amount={editDebt ? fmt(editDebt.amount ?? 0) : null}
      >
        {editDebt?.contact && <DetailRow label="Who" value={editDebt.contact} padded={false} isLast />}
        {editDebt?.notes && <DetailRow label="Note" value={editDebt.notes} padded={false} isLast />}
        <DetailRow
          label="Direction"
          value={editDebt?.type === 'i_owe' ? 'You owe them' : 'Owes you'}
          padded={false}
          isLast
        />
      </DeleteConfirmSheet>
    </>
  )
}
