/** The account form: its state, save and delete, and the sheet or page around it. Part of ../AccountForm.tsx. */

import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

import { createInvestment, createCard } from '@/db/accountWrites'
import { useAccountFormLeave } from '@/features/accounts/hooks/useAccountFormLeave'
import { useAccountFormState } from '@/features/accounts/hooks/useAccountFormState'
import { useCardLedger } from '@/features/accounts/hooks/useCardLedger'
import { useHydrateAccountForm } from '@/features/accounts/hooks/useHydrateAccountForm'
import { bankOf, bankToSave } from '@/features/accounts/lib/accountBank'
import { balanceAdjustment, loanFigures, owedFigures, presetColorOf } from '@/features/accounts/lib/accountFormFigures'
import {
  deleteAccountLocal,
  deleteBlockOf,
  nameTakenByAnother,
  saveAccountEdit,
} from '@/features/accounts/lib/accountFormWrites'
import { buildAccountRow, createAccount } from '@/features/accounts/lib/accountRow'
import DiscardSheet from '@/shared/components/DiscardSheet'
import SubPage from '@/shared/components/SubPage'
import { useTable } from '@/shared/hooks/useTable'
import { fmt } from '@/shared/lib/money/money'
import { parseMoney } from '@/shared/lib/money/moneyInput'
import { stripInvisible } from '@/shared/lib/nameKey'
import { useToast } from '@/shared/providers/ToastContext'
import Sheet from '@/shared/ui/Sheet'
import { deleteAccountRemote } from '@/sync/sync'

import AccountFormBody from './AccountFormBody'
import AccountFormDeleteBody from './AccountFormDeleteBody'
import AccountFormOverlays from './AccountFormOverlays'
import { SheetDeleteAction, SheetFooter } from './AccountFormSheetButtons'

import type { Account } from '@/types'

/** What a new account can start from: a preset, or a parent to sit under. */
export interface AccountPrefill {
  name?: string
  type?: string
  role?: string
  color?: string
  currency?: string
  kind?: string
  bank?: string
  parentName?: string | null
}

export interface AccountFormSheetProps {
  open: boolean
  onClose: () => void
  /** The account being edited; none to create one. */
  account?: Account | null
  prefill?: AccountPrefill | null
  variant?: 'sheet' | 'page'
}

/**
 * The account form, as a bottom sheet or as a whole page.
 *
 * `variant` decides the chrome and nothing else - every field, the save, the
 * delete and the balance adjustment are the same code either way, which is
 * the point. Editing is a page on mobile because it is long: name, kind,
 * network, role, five credit fields, grouping and a QR photo do not belong
 * in something you drag up from the bottom of the screen. Creating from a
 * preset stays a sheet, and so does the desktop, where a sheet is already
 * rendered as a centred modal by the .web rules in index.css.
 */
export function AccountFormSheet({ open, onClose, account, prefill = null, variant = 'sheet' }: AccountFormSheetProps) {
  const isPage = variant === 'page'
  const navigate = useNavigate()
  const { showToast } = useToast()
  const f = useAccountFormState()
  const {
    saving,
    setSaving,
    mode,
    setMode,
    deleteBlocked,
    setDeleteBlocked,
    name,
    type,
    role,
    color,
    startingBal,
    currency,
    creditLimit,
    statementDay,
    dueDay,
    cutoffDay,
    minPayment,
    interestRate,
    lateFee,
    owedNow,
    kind,
    investedStart,
    loanMonths,
    setNameError,
    qrImage,
    setQrCropOpen,
    setQrSrc,
    qrFileRef,
    parentName,
    scheme,
    design,
    customColor,
  } = f
  const allAccounts = useTable('accounts', [])

  const isEdit = !!account?.id

  const cardStatus = useCardLedger(open, isEdit, account)

  // The institution's own colour, recovered from its name (presetColorOf).
  /* The bank it is at. Until one is picked it is read off the name as you
     type, and a name that stops saying one leaves it where it was: renaming
     GoTyme to "Bills" does not move the account to no bank. */
  const bank = f.bank ?? (bankOf({ name, type }) || bankOf(account))
  const presetColor = useMemo(() => presetColorOf(name, bank), [name, bank])

  /* The draft half of the shape features/accounts/components/CardStyle.tsx
     speaks; the patch half is setDraft, in useAccountFormState. */
  const draft = { name, bank, type, color, customColor, design, scheme, creditLimit, presetColor, currency }

  useHydrateAccountForm(open, account, prefill, f)

  /* All that is left of close(): the page's Back button, which is not a sheet
     dismissal and so keeps the in-flight guard by hand. The sheet's copy of
     that guard is `dismissible={!saving}`, and the exit animation it used to
     run here belongs to Sheet. */
  const close = () => {
    if (!saving) onClose()
  }

  const { dirty, leaveGuard } = useAccountFormLeave(open, isPage, f, close)

  /* The picker opens from the form, not from inside the crop sheet.

     It used to be the sheet's job, which meant tapping "Add Payment QR"
     opened a sheet whose entire content was a second dashed box saying
     "Choose a photo" - a whole screen spent asking again. Now the sheet is
     only ever entered with an image in hand, and it is only ever about the
     crop. */
  const pickQrFile = () => qrFileRef.current?.click()

  function onQrFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Cleared before the early return, so picking the SAME file again still
    // fires a change event.
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    // readAsDataURL, so the result is a string.
    reader.onload = () => {
      setQrSrc(reader.result as string | null)
      setQrCropOpen(true)
    }
    reader.readAsDataURL(file)
  }

  async function handleSave() {
    /* Without the characters you cannot see. "Ca" + a zero-width space +
       "sh" prints as Cash, and was saved beside the real one: two accounts
       that look identical and are two different keys (shared/lib/nameKey.ts). */
    const cleanName = stripInvisible(name)
    if (!cleanName) {
      setNameError('required')
      return
    }
    // One name, one account (nameTakenByAnother).
    if (await nameTakenByAnother(cleanName, isEdit, account)) {
      setNameError('taken')
      return
    }
    setSaving(true)
    try {
      const data = buildAccountRow({
        name: cleanName,
        bank: bankToSave(account, cleanName, type, stripInvisible(bank)),
        type,
        role,
        color,
        creditLimit,
        statementDay,
        dueDay,
        cutoffDay,
        minPayment,
        lateFee,
        interestRate: type === 'loan' ? loanRate : interestRate,
        qrImage,
        parentName,
        scheme,
        design,
        customColor,
        currency,
        kind,
        // Blank means everything in it so far is what went in.
        investedStart: type === 'investment' && !isEdit && !investedStart.trim() ? startingBal : investedStart,
      })

      if (isEdit) {
        await saveAccountEdit({
          id: account!.id!,
          oldName: account!.name,
          cleanName,
          data,
          adjustDiff,
          newBal: balanceFromField(startingBal),
          owedChange,
          currency,
        })
      } else if (type === 'investment') {
        await createInvestment(data, parseMoney(startingBal) || 0)
      } else if (type === 'credit') {
        await createCard(data, parseMoney(owedField) || 0)
      } else {
        await createAccount(data, balanceFromField(startingBal))
      }
      showToast(
        !isEdit
          ? 'Account created'
          : adjustDiff !== 0
            ? `${type === 'loan' ? 'Owed' : 'Balance'} corrected to ${fmt(parseMoney(startingBal), currency)}`
            : owedChange !== 0
              ? `Owed corrected to ${fmt(parseMoney(owedField), currency)}`
              : 'Account updated',
      )
      leaveGuard.leave(close)
    } catch (e) {
      console.error('[AccountForm] save failed:', e)
      showToast('Could not save the account. Try again.', 'error')
      setSaving(false)
    }
  }

  /* Delete is only offered while editing, so the account is there. */
  async function handleDeleteCheck() {
    setDeleteBlocked(await deleteBlockOf(account!))
    setMode('confirm-delete')
  }

  async function handleDelete() {
    if (deleteBlocked) return
    setSaving(true)
    try {
      await deleteAccountLocal(account!)
      // Without this the next pull re-adds the account from Supabase.
      await deleteAccountRemote(account!.name, account!.syncId)
      /* As a page, Back would land on this account's own page - which now
         says "Account not found". Accounts is where it lived. */
      if (isPage) leaveGuard.leave(() => navigate('/accounts', { replace: true }))
      else close()
    } catch (e) {
      console.error('[AccountForm] delete failed:', e)
      showToast('Could not delete the account. Try again.', 'error')
      setSaving(false)
    }
  }

  const isParentItself = (allAccounts ?? []).some(a => a.parentName === account?.name)
  /* Grouping is for money you spend and save - a GSave under GCash. An
     investment or a loan has its own section on Accounts, so it neither
     groups under anything nor has anything grouped under it. */
  const potentialParents = (allAccounts ?? []).filter(
    a => !a.parentName && !['credit', 'loan', 'investment'].includes(a.type) && a.name !== name,
  )

  const isLoanType = type === 'loan'
  const isInvestmentType = type === 'investment'
  /* The field is what you OWE on a loan, a positive figure; the account
     stores it negative so every balance sum treats it as a debt. */
  const balanceFromField = (s: string) => (isLoanType ? -parseMoney(s) : parseMoney(s))

  const { loanRate, loanMonthsLeft } = loanFigures({ isLoanType, startingBal, minPayment, interestRate, loanMonths })

  /* The page can bail the moment it is closed; the sheet must not. Sheet
     keeps rendering its children for the 240ms its exit animation takes, and
     returning null here would cut that short. */
  if (isPage && !open) return null

  /* Hoisted out of the adjust block, which used to be an IIFE: the Apply
     button is Sheet's footer now, and it needs the same difference the
     preview inside the body shows. */
  const adjustDiff = balanceAdjustment({ isEdit, type, fieldBalance: balanceFromField(startingBal), account, currency })

  const isCardType = type === 'credit'
  const { owedField, owedChange } = owedFigures({ isCardType, isEdit, owedNow, cardStatus, currency })

  const deleteBody = (
    <AccountFormDeleteBody
      deleteBlocked={deleteBlocked}
      accountName={account?.name}
      saving={saving}
      onBack={() => setMode('form')}
      onDelete={handleDelete}
    />
  )

  const inner = (
    <AccountFormBody
      f={f}
      account={account}
      isPage={isPage}
      isEdit={isEdit}
      isLoanType={isLoanType}
      isInvestmentType={isInvestmentType}
      isCardType={isCardType}
      presetColor={presetColor}
      balanceFromField={balanceFromField}
      draft={draft}
      isParentItself={isParentItself}
      potentialParents={potentialParents}
      owedField={owedField}
      owedChange={owedChange}
      adjustDiff={adjustDiff}
      loanRate={loanRate}
      loanMonthsLeft={loanMonthsLeft}
      pickQrFile={pickQrFile}
      onQrFileChange={onQrFileChange}
      handleSave={handleSave}
      handleDeleteCheck={handleDeleteCheck}
      deleteBody={deleteBody}
    />
  )

  /* The sheet's chrome, by mode. On a page none of it applies - SubPage
     carries the title and Back, and the buttons stay in the body. */
  const sheetTitle =
    mode === 'form'
      ? isEdit
        ? 'Edit account'
        : 'New account'
      : /* confirm-delete keeps its centred, icon-topped heading in the body, so
       the dialog takes its name from ariaLabel instead. */
        null

  const sheetTitleAction = mode === 'form' && isEdit ? <SheetDeleteAction onClick={handleDeleteCheck} /> : null

  const sheetFooter =
    mode === 'form' ? <SheetFooter isEdit={isEdit} saving={saving} onCancel={onClose} onSave={handleSave} /> : null

  return (
    <>
      {isPage ? (
        /* Title and Back both follow `mode`. The page swaps its whole body for
         the confirmation, so leaving it headed "Edit account" described a
         screen that was no longer there - and Back would have left the
         account entirely rather than returning to the form behind it. */
        <SubPage
          title={isEdit ? 'Edit account' : 'New account'}
          onBack={mode === 'form' ? leaveGuard.tryLeave : () => setMode('form')}
        >
          {inner}
          <DiscardSheet open={leaveGuard.asking} onKeep={leaveGuard.keep} onDiscard={leaveGuard.discard} />
        </SubPage>
      ) : (
        /* The overlay, the panel, the grab handle, the scroll lock, Escape, the
         focus trap, the dialog role and the exit animation all live in
         <Sheet> now.

         -mx-5 cancels Sheet's page gutter, and has to: `inner` is the PAGE's
         body as well, SubPage draws no gutter of its own, and every block
         inside carries its own px-5. Undoing it once here is the one place
         that knows about both. */
        <Sheet
          open={open}
          onClose={onClose}
          dismissible={!saving}
          unsaved={dirty}
          maxHeight="92dvh"
          title={sheetTitle}
          /* Only reaches the dialog in confirm-delete mode, where sheetTitle is
           null because that heading stays in the body. Sheet ignores it
           whenever there is a title. */
          ariaLabel="Delete account"
          titleAction={sheetTitleAction}
          footer={sheetFooter}
        >
          <div className="-mx-5">{inner}</div>
        </Sheet>
      )}

      <AccountFormOverlays f={f} isPage={isPage} draft={draft} deleteBody={deleteBody} />
    </>
  )
}
