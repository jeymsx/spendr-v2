import { useEffect, useState, useMemo } from 'react'

import db, { UNSYNCED } from '@/db/db'
import { moveToTrash, restoreFromTrash } from '@/db/trash'
import { postRefund } from '@/db/txHelpers'
import { reverseBalanceEffect, applyBalanceEffect } from '@/db/txHelpers'
import AccountPickerSheet from '@/features/accounts/components/AccountPickerSheet'
import { interestLoanOf, isLoanPayment, loanPairOf } from '@/features/accounts/lib/loans'
import CategoryPickerSheet from '@/features/categories/components/CategoryPickerSheet'
import { outstanding } from '@/features/logging/lib/people'
import TagRowsSheet from '@/features/tags/components/TagRowsSheet'
import { isAdjustment } from '@/features/transactions/lib/flows'
import { findInstallmentGroup, isInstallmentRow, storedRow } from '@/features/transactions/lib/installments'
import { feeOf } from '@/features/transactions/lib/transferFee'
import { rederiveReceived } from '@/features/transactions/lib/transferLegs'
import { isRefund, refundedAmount, refundableAmount, splitGroup, splitTotal } from '@/features/transactions/lib/txMoney'
import SwipeConfirm from '@/shared/components/SwipeConfirm'
import { useTables, useTable } from '@/shared/hooks/useTable'
import { currencyOfTx, repriceForEdit } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { KIND, type KindLook } from '@/shared/lib/tones'
import { isoToDateInput, dateInputToIso } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import IconButton from '@/shared/ui/IconButton'
import Sheet from '@/shared/ui/Sheet'

import RefundSheet from './RefundSheet'
import TxDetailConfirmDelete from './txDetail/TxDetailConfirmDelete'
import TxDetailEdit from './txDetail/TxDetailEdit'
import TxDetailView from './txDetail/TxDetailView'

import type { Account, Category, Transaction } from '@/types'

const TYPE_CFG: Record<string, KindLook> = KIND

/* Was `isoStr.slice(0, 10)`, which is the UTC date. The row two lines down
   renders with toLocaleDateString, so the sheet SHOWED one day and offered a
   different one to edit for anybody east of Greenwich in the evening. See
   shared/lib/txDate.ts. */
const toLocalDateStr = isoToDateInput

// ── Edit rows ──────────────────────────────────────────────────────────────────

/**
 * An editable row of the same inset group the detail view uses.
 *
 * The fields here were label-above-box: a stack of five captions each with a
 * 48px bordered input under it, which is a web form wearing rounded corners.
 * Native editing on iOS - Contacts, Settings - keeps the grouped list and just
 * makes the right-hand value editable in place. Label left, value right, one
 * container, hairline separators.
 *
 * That also means edit mode no longer reshapes the card. Detail and edit are
 * the same layout with the same rows in the same places; only the values
 * become typeable, which is what makes tapping Edit feel like a mode rather
 * than a different screen.
 */
// ── Main component ─────────────────────────────────────────────────────────────

type TxDetailMode = 'detail' | 'edit' | 'confirm-delete'

export interface TxDetailSheetProps {
  open: boolean
  onClose: () => void
  transaction?: Transaction | null
  accounts?: Account[]
  categories?: Category[]
  zIndex?: number
  onEdit?: ((tx: Transaction) => void) | null
  startWith?: 'detail' | 'delete'
}

export default function TxDetailSheet({
  open,
  onClose,
  transaction: txGiven,
  accounts = [],
  categories = [],
  zIndex = 100,
  /**
   * Hand the whole edit off instead of opening the rows below.
   *
   * The mobile pages pass this and it routes to the form that CREATED the
   * transaction, where every control exists rather than the five that fit in
   * a panel. Nothing passes it on desktop, where the sheet is an overlay
   * inside a layout of its own and navigating away from it would leave the
   * page behind it - so that side keeps the inline rows, unchanged.
   */
  onEdit = null,
  /**
   * 'delete' opens straight on the delete confirmation - for a row swiped
   * away in a list that is part of a plan, where one gesture should not take
   * twelve payments without saying so.
   */
  startWith = 'detail',
}: TxDetailSheetProps) {
  /* The row as stored: a list hands over an installment plan drawn whole
     (features/transactions/lib/installments), and nothing drawn may be edited or written back. */
  const tx = useMemo(() => (txGiven ? storedRow(txGiven) : txGiven), [txGiven])
  /* The record the panel keeps showing while it slides away - see the note
     above `rec`. State rather than a ref, because a ref read during render is
     not something the component re-renders for, and the compiler is right to
     say so. */
  const [lastTx, setLastTx] = useState<Transaction | null>(null)
  const { showToast } = useToast()

  // The sheet is handed a single transaction, so the plan's other months are
  // looked up here rather than threaded in from both call sites.
  const planRows = useTables(
    ['transactions'],
    (all): Transaction[] | null => {
      if (!tx || !isInstallmentRow(tx)) return null
      const group = findInstallmentGroup(tx, all)
      return group.length > 1 ? group : null
    },
    [tx],
    null,
  )

  const planCount = planRows?.length ?? 0
  const planTotal = (planRows ?? []).reduce((s, t) => s + (t.amount ?? 0), 0)

  /* Every transaction, for the refund maths. Only fetched for a purchase that
     could have one - a transfer, an inflow or a refund itself never can, and
     the sheet opens on every row in the app. */
  /* A correction or an investment's value moving is a row the app wrote to
     match a balance, not a purchase: nothing to refund, and editing it as an
     expense or an inflow would dress it up as one. Delete it and record the
     value again instead. */
  const adjustment = isAdjustment(tx)
  const canRefund = tx?.type === 'expense' && !!tx?.txId && !isRefund(tx) && !adjustment
  /* Also when this is a leg of a split, which needs its siblings to say what
     the whole purchase came to. */
  // And for a transfer, whose fee is a row of its own (features/transactions/lib/transferFee.ts).
  const needsAll = canRefund || !!tx?.splitId || tx?.type === 'transfer'
  const everyTx = useTable('transactions')
  const allTxs = useMemo(() => (needsAll ? (everyTx ?? []) : []), [needsAll, everyTx])

  /* A loan payment is two rows - what went to the loan, and its interest
     (features/accounts/lib/loans.ts) - and the lists show them as one. Opened on either half,
     this shows the payment: the whole, and its two parts. Keyed on the
     record still on screen rather than `tx`, which goes null the moment the
     sheet starts to close: the payment would turn back into half of itself
     as it slid away. */
  const shown = tx ?? lastTx
  const loanHalf = isLoanPayment(shown) || interestLoanOf(shown) != null
  const loanPair = useTables(
    ['transactions'],
    all => (loanHalf ? loanPairOf(shown!, all) : null),
    [loanHalf, shown?.id, shown?.date],
    null,
  )

  const legs = tx?.splitId ? splitGroup(tx, allTxs) : []
  const wholePurchase = tx?.splitId ? splitTotal(tx, allTxs) : 0
  /* Deleting one part deletes the purchase (db/txHelpers.ts expandDeletion),
     so its confirmation shows the purchase, not the part you opened. */
  const splitParts = legs.length > 1 ? legs.length : 0
  /* The fee the transfer was saved with: shown with it, and deleted with it
     (db/txHelpers.ts expandDeletion), so the confirmation says so. */
  const transferFee = tx?.type === 'transfer' ? feeOf(tx, allTxs) : null

  /* Who owes you a piece of this.

     Matched against every leg of the purchase, not just the row you tapped.
     A share is opened against ONE leg - whichever came first - so keying
     this on tx.txId alone would show the people on the Groceries leg and
     nothing at all on the Household one, which is the same purchase and the
     same debt.

     Filtered in JS: sourceTxId is a plain property with no Dexie index, and
     where() on an unindexed key throws - the same trap deleteTxGroup fell
     into. */
  const groupTxIds = (legs.length ? legs : tx ? [tx] : []).map(t => t.txId).filter((id): id is string => Boolean(id))
  const shares = useTables(
    ['debts'],
    rows => rows.filter(d => d.sourceTxId && groupTxIds.includes(d.sourceTxId)),
    [groupTxIds.join(',')],
    [],
  )

  const sharedTotal = shares.reduce((s, d) => s + (d.amount ?? 0), 0)
  const sharedLeft = shares.reduce((s, d) => s + outstanding(d), 0)

  const backAlready = refundedAmount(tx, allTxs)
  const stillOut = refundableAmount(tx, allTxs)
  const [refundOpen, setRefundOpen] = useState(false)
  const [refunding, setRefunding] = useState(false)

  async function handleRefund({ amount, toAccount }: { amount: number; toAccount: string | undefined }) {
    const row = tx ?? lastTx
    if (!row?.txId) return
    setRefunding(true)
    try {
      await postRefund({ originalTxId: row.txId, amount, toAccount })
      showToast(`Refund of ${fmt(amount, currencyOfTx(row))} logged`)
      setRefundOpen(false)
    } catch (e) {
      console.error('[TxDetailSheet] refund failed:', e)
      showToast((e as Error | undefined)?.message ?? 'Could not log the refund. Try again.', 'error')
    } finally {
      setRefunding(false)
    }
  }

  /* No `closing` flag and no scroll lock here: Sheet owns the overlay, the
     panel, the grab handle, the scroll lock, Escape, the focus trap and the
     exit animation, and `open` is the only thing that decides any of it. */
  const [mode, setMode] = useState<TxDetailMode>('detail')
  const [saving, setSaving] = useState(false)

  // edit state
  const [editAmount, setEditAmount] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editCategory, setEditCategory] = useState<Category | null>(null)
  const [editAccount, setEditAccount] = useState<Account | null>(null)
  const [editFrom, setEditFrom] = useState<Account | null>(null)
  const [editTo, setEditTo] = useState<Account | null>(null)

  // nested pickers
  const [showCatPicker, setShowCatPicker] = useState(false)
  const [showTags, setShowTags] = useState(false)
  const [showAcctPicker, setShowAcctPicker] = useState(false)
  const [showFromPicker, setShowFromPicker] = useState(false)
  const [showToPicker, setShowToPicker] = useState(false)

  const acctMap: Partial<Record<string, Account>> = useMemo(
    () => Object.fromEntries(accounts.map(a => [a.name, a])),
    [accounts],
  )
  const catMap: Partial<Record<string, Category>> = useMemo(
    () => Object.fromEntries(categories.map(c => [c.name, c])),
    [categories],
  )

  // reset mode when a different transaction is opened
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tx) setLastTx(tx)
  }, [tx])

  useEffect(() => {
    // Hydrate-on-open. The sheet renders null when closed but stays
    // mounted through its own exit animation, so the parent can neither
    // unmount nor re-key it to reset these fields for the next record.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tx) setMode(startWith === 'delete' ? 'confirm-delete' : 'detail')
    setSaving(false)
    // Hydrates the form when the sheet opens. Listing every field would
    // re-run the effect that SETS them and clobber edits in progress;
    // `open` plus the record id is what actually means "something else is
    // being edited now".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tx?.id])

  function enterEdit() {
    if (!tx) return
    if (onEdit) {
      onEdit(tx)
      return
    }
    setEditAmount(String(tx.amount ?? ''))
    setEditDescription(tx.description ?? '')
    setEditDate(toLocalDateStr(tx.date))
    setEditCategory(catMap[tx.category ?? ''] ?? null)
    setEditAccount(acctMap[tx.account ?? ''] ?? null)
    setEditFrom(acctMap[tx.fromAccount ?? ''] ?? null)
    setEditTo(acctMap[tx.toAccount ?? ''] ?? null)
    setMode('edit')
  }

  /* Save, delete and refund read the row still on screen: `tx` goes null the
     moment the sheet starts to close, and a tap in that moment used to fail
     with a toast. */
  async function handleSave() {
    const row = tx ?? lastTx
    if (!row) return
    setSaving(true)
    try {
      const newAmount = parseFloat(editAmount) || 0
      const now = new Date().toISOString()
      /* Same two-clock problem as the field above: the old form pasted a
         local date onto a UTC time. */
      // A plan's payment keeps a date ahead; anything else is capped at now.
      // Null only without an original date, and a stored row always has one.
      const newDateISO = editDate ? dateInputToIso(editDate, row.date, undefined, isInstallmentRow(row))! : row.date

      const patch: Partial<Transaction> = {
        amount: newAmount,
        description: editDescription.trim(),
        date: newDateISO,
        updatedAt: now,
        synced: UNSYNCED,
      }

      if (row.type !== 'transfer') {
        patch.category = editCategory?.name ?? row.category
        patch.account = editAccount?.name ?? row.account
      } else {
        patch.fromAccount = editFrom?.name ?? row.fromAccount
        patch.toAccount = editTo?.name ?? row.toAccount
        /* The received leg follows the edit: scaled at the rate the transfer
           actually got when only the amount moved, re-estimated when an end
           changed, cleared when both ends now share a currency. See
           features/transactions/lib/transferLegs.ts. */
        const leg = rederiveReceived(row, { ...row, ...patch })
        patch.toAmount = leg.toAmount
        patch.toCurrency = leg.toCurrency
      }
      // The totals read baseAmount first, so it has to follow the new amount.
      Object.assign(patch, repriceForEdit(row, patch))

      await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
        await reverseBalanceEffect(row)
        await applyBalanceEffect({ ...row, ...patch })
        await db.transactions.update(row.id!, patch)
      })
      onClose()
    } catch (e) {
      console.error('[TxDetailSheet] save failed:', e)
      showToast('Could not save that. Try again.', 'error')
      setSaving(false)
    }
  }

  /* Into Recently deleted (db/trash.ts), whole: a plan with all its months,
     and whatever deleting the row takes with it - a split's other legs, its
     refunds, what a settlement paid. Undo is putting it straight back. It
     used to delete a single row by hand here, which left a split's other
     legs and a settlement's payments behind; moveToTrash goes through the
     one deletion the rest of the app uses. */
  async function handleDelete() {
    const row = tx ?? lastTx
    if (!row) return
    setSaving(true)
    const group = planCount > 1 ? planRows!.map(t => ({ ...t })) : [{ ...row }]
    try {
      const moved = await moveToTrash(group)
      onClose()
      if (!moved) return
      const what =
        planCount > 1 ? `${moved.count} payments` : moved.count > 1 ? `${moved.count} transactions` : 'Transaction'
      showToast(`${what} moved to Recently deleted`, 'success', {
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            const n = await restoreFromTrash(moved.id)
            showToast(
              n ? (n > 1 ? `${n} transactions put back` : 'Transaction put back') : 'Already put back',
              n ? 'success' : 'warning',
            )
          } catch (err) {
            console.error('[TxDetailSheet] undo failed:', err)
            showToast('Could not undo that. It is in Recently deleted.', 'error')
          }
        },
      })
    } catch (e) {
      console.error('[TxDetailSheet] delete failed:', e)
      showToast('Could not delete that. Try again.', 'error')
      setSaving(false)
    }
  }

  /* Hold the last record across the exit.

     Every caller nulls its selection inside onClose - setSelectedTx(null) on
     Transactions, AccountDetail and three desktop pages - in the same batch
     that flips `open` false. With a bare `if (!tx) return null` the whole
     Sheet unmounted on the very next render, so the panel vanished instead of
     sliding away. Sheet keeps ITS contents alive through the exit, but it
     cannot help if the component above it stops rendering.

     So: remember the last non-null record and read that. It is only ever the
     thing the sheet is already showing. */
  const rec = tx ?? lastTx
  if (!rec) return null

  /* Every figure in this sheet is this one transaction's, or derived from
     it - the refund that came back, the split it belongs to, the whole
     installment plan. So they are all in ITS currency, not the ledger's: a
     $40 charge showed as -P40.00 here, which is wrong by a factor of sixty
     and looks entirely plausible. */
  const txCur = currencyOfTx(rec)
  /** The loan payment this row is half of, as its two parts; null for any other row. */
  const payment = loanPair
    ? isLoanPayment(rec)
      ? { principal: rec, interest: loanPair }
      : { principal: loanPair, interest: rec }
    : null
  // A payment reads as what it mostly is, money moved to the loan.
  const cfg = payment ? TYPE_CFG.transfer : (TYPE_CFG[rec.type] ?? TYPE_CFG.expense)
  const heroAmount = payment
    ? fmt((payment.principal.amount ?? 0) + (payment.interest.amount ?? 0), txCur)
    : `${cfg.sign}${fmt(rec.amount, txCur)}`
  const cat = catMap[rec.category ?? '']
  const acct = acctMap[rec.account ?? '']
  const fromAcct = acctMap[rec.fromAccount ?? '']
  const toAcct = acctMap[rec.toAccount ?? '']
  const editCatList = categories
    .filter(c => c.type === rec.type)
    .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999) || a.name.localeCompare(b.name))

  /* One action row per mode, pinned by Sheet under the scrolling body.

     They used to be the last thing inside each mode's block, so anything
     that made the card tall - a plan warning, a long note - pushed Save or
     Delete below the fold of a panel that scrolls as one piece. */
  const footer = {
    detail: (
      <div className="flex gap-3">
        <Button variant="dangerTint" className="flex-1" onClick={() => setMode('confirm-delete')}>
          Delete
        </Button>
        {canRefund && stillOut > 0 && (
          <Button variant="secondary" className="flex-1" onClick={() => setRefundOpen(true)}>
            Refund
          </Button>
        )}
        {/* Nor for a loan payment: its split is worked out from the loan's
            rate, and editing one half would leave the other wrong. Delete
            takes both, and paying again splits it afresh. Nor for a refund:
            the form only knows money going out, so Edit opened a page that
            said "This one cannot be edited". Delete it and record it again. */}
        {!adjustment && !payment && !isRefund(rec) && (
          <Button className="flex-[2]" onClick={enterEdit}>
            Edit
          </Button>
        )}
      </div>
    ),
    edit: (
      <div className="flex gap-2.5">
        <Button variant="secondary" className="flex-1" onClick={() => setMode('detail')} disabled={saving}>
          Cancel
        </Button>
        <Button className="flex-[1.6]" onClick={handleSave} disabled={saving || !parseFloat(editAmount)}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    ),
    /* A drag, not a tap. This sheet already exists because a tap was too
       cheap for the act; answering it with another tap put the whole weight
       of the decision on reading a heading. Cancel stays a tap - backing out
       should always be the easy one. */
    'confirm-delete': (
      <div>
        <SwipeConfirm
          tone="danger"
          label={planCount > 1 ? `Swipe to delete all ${planCount}` : 'Swipe to delete'}
          confirmingLabel="Deleting…"
          busy={saving}
          onConfirm={handleDelete}
        />
        {!saving && (
          <Button block variant="quiet" size="sm" className="mt-2" onClick={() => setMode('detail')}>
            Cancel
          </Button>
        )}
      </div>
    ),
  }[mode]

  /* Only edit heads itself with Sheet's own left-aligned title. Detail's
     heading is the coloured type pill and delete's is a red disc over a
     centred line - both graphics rather than lines of text, so both stay in
     the body and ariaLabel names the dialog instead. */
  // Sentence case, as every page and sheet title is: "Edit expense".
  const title = mode === 'edit' ? `Edit ${cfg.label.toLowerCase()}` : null

  const deleteHeading =
    planCount > 1 ? 'Delete whole plan?' : payment ? 'Delete this loan payment?' : 'Delete this transaction?'

  return (
    <>
      {/* ── A floating card, not a slab, and now not by hand ──

          This panel was flush to the bottom edge with only its top corners
          rounded - the Android bottom-sheet shape - and was hand-converted to
          the iOS one: inset from every edge, rounded all the way round, so
          the page is visibly behind it rather than covered by it.

          That geometry lives in Sheet now, and Sheet does the harder half of
          it: it measures at open time and only floats while the content fits,
          docking to the bottom edge when it does not - because a card that
          has to scroll with a gap beneath it puts its own bottom edge and the
          screen's in the same place, and the rounded corners then read as a
          rendering fault. So no maxHeight here: asking for a height would pin
          this to the docked shape permanently, and detail and delete both fit
          without scrolling on every phone this runs on.

          The glass went with the hand-rolled panel - Sheet's material is
          opaque, which retires the argument that a translucent card needs
          something soft behind it. The 55% scrim stays anyway, on its own
          merits: this opens over the transaction list, the densest page in
          the app, and what shows behind a sheet should read as a page rather
          than as rows you can almost finish reading.

          The grab handle comes back with Sheet, and the header's close button
          goes: the handle, the scrim and Escape all dismiss this now. ── */}
      <Sheet
        open={open}
        onClose={onClose}
        /* Escape and Back from the delete confirmation or the edit go back to
           the details, as their Cancel does; from the details they close. */
        onBack={mode === 'detail' ? null : () => setMode('detail')}
        z={zIndex}
        /* Not while it is writing: the sheet that is saving or deleting a
           transaction must not be dismissed out from under the write. This
           is the `if (saving) return` the old local close() opened with. */
        dismissible={!saving}
        title={title}
        /* Used whenever there is no title - detail and delete. */
        ariaLabel={mode === 'confirm-delete' ? deleteHeading : `${cfg.label} details`}
        titleAction={
          mode === 'edit' ? (
            <IconButton label="Back to details" size="sm" onClick={() => setMode('detail')}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </IconButton>
          ) : null
        }
        footer={footer}
      >
        <div>
          <TxDetailView
            mode={mode}
            cfg={cfg}
            payment={payment}
            heroAmount={heroAmount}
            backAlready={backAlready}
            txCur={txCur}
            stillOut={stillOut}
            sharedTotal={sharedTotal}
            sharedLeft={sharedLeft}
            legs={legs}
            wholePurchase={wholePurchase}
            rec={rec}
            cat={cat}
            acct={acct}
            shares={shares}
            transferFee={transferFee}
            acctMap={acctMap}
            fromAcct={fromAcct}
            toAcct={toAcct}
            tags={everyTx?.find(t => t.id === rec.id)?.tags ?? rec.tags ?? []}
            onTags={() => setShowTags(true)}
          />

          <TxDetailEdit
            mode={mode}
            editAmount={editAmount}
            txCur={txCur}
            setEditAmount={setEditAmount}
            editDescription={editDescription}
            setEditDescription={setEditDescription}
            editDate={editDate}
            setEditDate={setEditDate}
            rec={rec}
            editCategory={editCategory}
            setShowCatPicker={setShowCatPicker}
            editAccount={editAccount}
            setShowAcctPicker={setShowAcctPicker}
            editFrom={editFrom}
            setShowFromPicker={setShowFromPicker}
            editTo={editTo}
            setShowToPicker={setShowToPicker}
          />

          <TxDetailConfirmDelete
            mode={mode}
            deleteHeading={deleteHeading}
            cfg={cfg}
            planCount={planCount}
            planTotal={planTotal}
            txCur={txCur}
            splitParts={splitParts}
            wholePurchase={wholePurchase}
            heroAmount={heroAmount}
            payment={payment}
            rec={rec}
            acct={acct}
            fromAcct={fromAcct}
            toAcct={toAcct}
            transferFee={transferFee}
          />
        </div>
      </Sheet>

      {/* ── The nested pickers, outside <Sheet> rather than among its children ──

          `.sheet-panel` animates a transform, and a transformed element is the
          containing block for any position:fixed descendant - a picker
          rendered inside this panel would centre itself against the panel
          instead of the viewport.

          The wrapper is a stacking context one step above this sheet, and
          that is the whole of its job: the pickers carry z-[130] of their
          own, which clears this sheet at its default z of 100 but not the 160
          the desktop pages hand it. Nesting them in a context above this
          sheet's holds them on top whatever z it is given - which is what the
          old hand-rolled wrapper did by keeping the panel and the pickers
          inside one z-indexed element. Fixed and empty, so it takes no space
          and catches no taps when every picker is closed. ── */}
      <div className="fixed" style={{ zIndex: zIndex + 1 }}>
        <TagRowsSheet
          open={showTags}
          onClose={() => setShowTags(false)}
          rows={everyTx?.filter(t => t.id === rec.id) ?? []}
        />
        <CategoryPickerSheet
          open={showCatPicker}
          onClose={() => setShowCatPicker(false)}
          categories={editCatList}
          selected={editCategory}
          onSelect={c => {
            setEditCategory(c)
            setShowCatPicker(false)
          }}
        />
        <AccountPickerSheet
          open={showAcctPicker}
          onClose={() => setShowAcctPicker(false)}
          accounts={accounts}
          selected={editAccount}
          onSelect={a => {
            setEditAccount(a)
            setShowAcctPicker(false)
          }}
        />
        <AccountPickerSheet
          open={showFromPicker}
          onClose={() => setShowFromPicker(false)}
          accounts={accounts}
          selected={editFrom}
          onSelect={a => {
            setEditFrom(a)
            setShowFromPicker(false)
          }}
          exclude={editTo ? [editTo.id] : []}
        />
        <AccountPickerSheet
          open={showToPicker}
          onClose={() => setShowToPicker(false)}
          accounts={accounts}
          selected={editTo}
          onSelect={a => {
            setEditTo(a)
            setShowToPicker(false)
          }}
          exclude={editFrom ? [editFrom.id] : []}
        />
      </div>

      <RefundSheet
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        tx={tx}
        allTxs={allTxs}
        accounts={accounts}
        onRefund={handleRefund}
        saving={refunding}
      />
    </>
  )
}
