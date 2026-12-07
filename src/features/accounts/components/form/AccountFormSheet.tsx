/** The account form: its state, save and delete, and the sheet or page around it. Part of ../AccountForm.tsx. */

import { useState, useRef, useMemo, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

import { renameAccountInTransactions, recordCardOwed, createInvestment, createCard, cardOwedChange } from '@/db/accountWrites'
import db, { UNSYNCED } from '@/db/db'
import { deleteTxGroup } from '@/db/txHelpers'
import { CardStyleSheet } from '@/features/accounts/components/CardStyleSheet'
import { QrCropSheet } from '@/features/accounts/components/QrSheets'
import { PALETTE, defaultRole } from '@/features/accounts/lib/accountMeta'
import { buildAccountRow, createAccount } from '@/features/accounts/lib/accountRow'
import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { solveMonthlyRate, monthsToClear } from '@/features/accounts/lib/loans'
import { PH_ACCOUNTS, PH_RETIRED_ACCOUNTS } from '@/features/accounts/lib/phAccounts'
import { CORRECTION_DESC, isAdjustment } from '@/features/transactions/lib/flows'
import CurrencyPickerSheet from '@/shared/components/CurrencyPickerSheet'
import DiscardSheet from '@/shared/components/DiscardSheet'
import { IconTrash } from '@/shared/components/Icons'
import SubPage from '@/shared/components/SubPage'
import { useChangedSince, useLeaveGuard } from '@/shared/hooks/useBackGuard'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { roundMoney } from '@/shared/lib/money/currency'
import { getBaseCurrency, fmt } from '@/shared/lib/money/money'
import { numToMoneyStr, parseMoney } from '@/shared/lib/money/moneyInput'
import { stripInvisible, nameKey } from '@/shared/lib/nameKey'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Sheet from '@/shared/ui/Sheet'
import { deleteAccountRemote } from '@/sync/sync'

import AccountFormBalance from './AccountFormBalance'
import AccountFormIdentity from './AccountFormIdentity'
import AccountFormQr from './AccountFormQr'
import AccountFormTerms from './AccountFormTerms'

import type { CardStylePatch } from '@/features/accounts/components/CardStyleSheet'
import type { Account, Transaction } from '@/types'

/** What a new account can start from: a preset, or a parent to sit under. */
export interface AccountPrefill {
  name?: string
  type?: string
  role?: string
  color?: string
  currency?: string
  kind?: string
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
  const [saving,     setSaving]     = useState(false)
  const [mode,       setMode]       = useState<'form' | 'confirm-delete'>('form')
  const [deleteBlocked, setDeleteBlocked] = useState<'sub-accounts' | number | null>(null)

  /* No scroll lock of its own any more, and no condition to get wrong.

     It used to be conditional because the lock is what stops the body
     scrolling behind a sheet: on a page the body IS the form, and locking it
     left everything below the colour row unreachable - but once the delete
     confirmation was up there was a sheet again, and the form behind it
     should sit still. Both of those are a <Sheet> now, and a Sheet locks the
     body for exactly as long as it is up. */

  const [name,           setName]           = useState('')
  const [type,           setType]           = useState('cash')
  const [role,           setRole]           = useState('spending')
  const [color,          setColor]          = useState(PALETTE[0])
  const [startingBal,    setStartingBal]    = useState('0')
  const [currency,       setCurrency]       = useState(getBaseCurrency())
  const [currencyOpen,   setCurrencyOpen]   = useState(false)
  const [creditLimit,    setCreditLimit]    = useState('0')
  const [statementDay,   setStatementDay]   = useState('')
  const [dueDay,         setDueDay]         = useState('')
  const [cutoffDay,      setCutoffDay]      = useState('')
  const [minPayment,     setMinPayment]     = useState('0')
  const [interestRate,   setInterestRate]   = useState('')
  const [lateFee,        setLateFee]        = useState('0')
  /* What a card owes, as typed. null is "not touched": the field then shows
     what the card owes now, which is only known once its transactions have
     loaded, so there is nothing to pre-fill and nothing to race. */
  const [owedNow,        setOwedNow]        = useState<string | null>(null)
  // An investment's kind and what went in before it was added; a loan's months left.
  const [kind,           setKind]           = useState('fund')
  const [investedStart,  setInvestedStart]  = useState('')
  const [loanMonths,     setLoanMonths]     = useState('')
  // false, or why the name will not do: 'required', or 'taken' by another account.
  const [nameError,      setNameError]      = useState<false | 'required' | 'taken'>(false)
  const [qrImage,        setQrImage]        = useState<string | null>(null)
  const [qrCropOpen,     setQrCropOpen]     = useState(false)
  const [qrSrc,          setQrSrc]          = useState<string | null>(null)
  const qrFileRef = useRef<HTMLInputElement>(null)
  const [parentName,     setParentName]     = useState<string | null>(null)
  const [scheme,         setScheme]         = useState('')
  const [design,         setDesign]         = useState('')
  const [customColor,    setCustomColor]    = useState(false)
  const [styleOpen,      setStyleOpen]      = useState(false)
  // Which record the fields were last filled from, so changes are judged against it.
  const [filledFor,      setFilledFor]      = useState<number | 'new' | null>(null)
  const allAccounts = useLiveQuery(() => db.accounts.toArray(), [], [])

  const isEdit = !!account?.id

  /* A card's own ledger, for "Amount owed now" - the figure its screens show,
     not a stored one. Only read when a card is being edited; undefined until
     it has loaded, and the field says nothing is changing until then. By id,
     so a row that names the card twice is counted once. */
  const cardTxs = useLiveQuery(async () => {
    if (!open || !isEdit || account?.type !== 'credit') return []
    const name = account.name
    const [a, f, t] = await Promise.all([
      db.transactions.where('account').equals(name).toArray(),
      db.transactions.where('fromAccount').equals(name).toArray(),
      db.transactions.where('toAccount').equals(name).toArray(),
    ])
    return [...new Map([...a, ...f, ...t].map(tx => [tx.id, tx])).values()]
  }, [open, isEdit, account?.id, account?.name, account?.type], undefined)
  const cardStatus = useMemo(
    () => (cardTxs && account?.type === 'credit' ? getCreditStatus(account, cardTxs) : null),
    [cardTxs, account],
  )

  /**
   * The institution's own colour, recovered from its name.
   *
   * ColorRail's first swatch puts the house colours back, so it has to know
   * what they were - and for a brand with no hard-coded gradient the only
   * record of that is the preset grid the account was made from. Looked up
   * by name rather than stored, because the name is already the key
   * everywhere else that resolves a brand.
   */
  const presetColor = useMemo(() => {
    const n = name.trim().toLowerCase()
    return [...PH_ACCOUNTS, ...PH_RETIRED_ACCOUNTS].find(p => p.name.toLowerCase() === n)?.color ?? null
  }, [name])

  /**
   * The shape features/accounts/components/CardStyle.tsx speaks.
   *
   * The form keeps one useState per field, which is right for a form; the
   * card components came from the create flow's reducer and take a draft
   * plus a patch function. Adapting here means neither side has to change,
   * and there is exactly one copy of the truth - these fields - rather than
   * a draft that could drift from them.
   */
  const draft = { name, type, color, customColor, design, scheme, creditLimit, presetColor, currency }
  const setDraft = useCallback((patch: CardStylePatch) => {
    if ('color'       in patch) setColor(patch.color!)
    if ('customColor' in patch) setCustomColor(patch.customColor!)
    if ('design'      in patch) setDesign(patch.design!)
    if ('scheme'      in patch) setScheme(patch.scheme!)
  }, [])

  useEffect(() => {
    if (!open) return
    // Hydrate-on-open. The sheet renders null when closed but stays
    // mounted through its own exit animation, so the parent can neither
    // unmount nor re-key it to reset these fields for the next record.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode('form')
    setDeleteBlocked(null)
    setSaving(false)
    setNameError(false)
    if (account?.id) {
      const t = account.type ?? 'cash'
      setName(account.name ?? '')
      setType(t)
      setRole(account.role ?? defaultRole(t))
      setColor(account.color ?? PALETTE[0])
      // A loan's balance is stored negative; the field is what you owe.
      setStartingBal(numToMoneyStr(t === 'loan' ? -(account.balance ?? 0) : (account.balance ?? 0)))
      setKind(account.kind ?? 'other')
      setInvestedStart(account.investedStart ? numToMoneyStr(account.investedStart) : '')
      setLoanMonths('')
      /* Rows written before the picker existed all say PHP, which was the
         literal, not a choice - but it is still what their figures are in,
         so it is honoured rather than second-guessed. */
      setCurrency(account.currency || getBaseCurrency())
      setCreditLimit(numToMoneyStr(account.creditLimit ?? 0))
      setStatementDay(account.statementDate != null ? String(account.statementDate) : '')
      setDueDay(account.dueDate != null ? String(account.dueDate) : '')
      setCutoffDay(account.cutoffDate != null ? String(account.cutoffDate) : '')
      setMinPayment(numToMoneyStr(account.minimumPayment ?? 0))
      setInterestRate(account.interestRate != null ? String(account.interestRate) : '')
      setLateFee(numToMoneyStr(account.lateFee ?? 0))
      setOwedNow(null)
      setQrImage(account.qrImage ?? null)
      setParentName(account.parentName ?? null)
      setScheme(account.scheme ?? '')
      setDesign(account.design ?? '')
      setCustomColor(!!account.customColor)
    } else {
      const t = prefill?.type ?? 'cash'
      setName(prefill?.name ?? '')
      setType(t)
      setRole(prefill?.role ?? defaultRole(t))
      setColor(prefill?.color ?? PALETTE[Math.floor(Math.random() * PALETTE.length)])
      setStartingBal('0')
      setCurrency(prefill?.currency || getBaseCurrency())
      setCreditLimit('0')
      setStatementDay('')
      setDueDay('')
      setCutoffDay('')
      setMinPayment('0')
      setInterestRate('')
      setOwedNow(null)
      setKind(prefill?.kind ?? 'fund')
      setInvestedStart('')
      setLoanMonths('')
      setQrImage(null)
      setParentName(prefill?.parentName ?? null)
      setScheme('')
      setDesign('')
      setCurrencyOpen(false)
      // A preset hands over its house colour, which is not an override.
      setCustomColor(false)
    }
    setFilledFor(account?.id ?? 'new')
    // Hydrates the form when the sheet opens. Listing every field would
    // re-run the effect that SETS them and clobber edits in progress;
    // `open` plus the record id is what actually means "something else is
    // being edited now".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, account?.id])

  /* All that is left of close(): the page's Back button, which is not a sheet
     dismissal and so keeps the in-flight guard by hand. The sheet's copy of
     that guard is `dismissible={!saving}`, and the exit animation it used to
     run here belongs to Sheet. */
  const close = () => { if (!saving) onClose() }

  /* Whether leaving would lose something (shared/hooks/useBackGuard.ts): any field
     moved since the form was filled in. The QR image by its size and start,
     not its whole data URL, which would be a long string to compare on
     every keystroke. */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setFilledFor(null)
  }, [open])
  const changed = useChangedSince([
    name, type, role, color, startingBal, currency, creditLimit, statementDay, dueDay, cutoffDay,
    minPayment, interestRate, lateFee, owedNow, kind, investedStart, loanMonths, parentName, scheme, design,
    customColor, qrImage ? `${String(qrImage).length}:${String(qrImage).slice(0, 48)}` : null,
  ], open && filledFor != null)
  const dirty = changed && !saving
  const leaveGuard = useLeaveGuard(isPage && dirty, close)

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
    reader.onload = () => { setQrSrc(reader.result as string | null); setQrCropOpen(true) }
    reader.readAsDataURL(file)
  }

  async function handleSave() {
    /* Without the characters you cannot see. "Ca" + a zero-width space +
       "sh" prints as Cash, and was saved beside the real one: two accounts
       that look identical and are two different keys (shared/lib/nameKey.ts). */
    const cleanName = stripInvisible(name)
    if (!cleanName) { setNameError('required'); return }
    /* One name, one account. The New account flow always refused a name
       already in use, and editing did not: renaming Piggy Bank to "Cash"
       gave two accounts called Cash, and because every transaction, bill and
       balance finds its account BY NAME, the two shared one ledger - and
       renaming it back carried Cash's whole history away with it. Case,
       spaces and invisible characters do not make a name different. Renaming
       an account to its own name in another case is still fine - nothing
       else holds the name - and so is saving one whose name did not change,
       which must not start failing because of a twin made before this check. */
    if (!(isEdit && cleanName === String(account!.name ?? ''))) {
      const key = nameKey(cleanName)
      const taken = (await db.accounts.toArray())
        .some(a => (!isEdit || a.id !== account!.id) && nameKey(a.name) === key)
      if (taken) { setNameError('taken'); return }
    }
    setSaving(true)
    try {
      const data = buildAccountRow({
        name: cleanName, type, role, color, creditLimit,
        statementDay, dueDay, cutoffDay, minPayment, lateFee,
        interestRate: type === 'loan' ? loanRate : interestRate,
        qrImage, parentName, scheme, design, customColor, currency,
        kind,
        // Blank means everything in it so far is what went in.
        investedStart: type === 'investment' && !isEdit && !investedStart.trim()
          ? startingBal : investedStart,
      })

      if (isEdit) {
        const oldName = account!.name
        await db.transaction('rw', [db.accounts, db.balances, db.transactions, db.goals, db.recurring, db.templates, db.trash], async () => {
          await db.accounts.update(account!.id!, data)
          if (oldName !== cleanName) {
            // Migrate balance record
            const bal = await db.balances.get(oldName)
            if (bal) {
              await db.balances.delete(oldName)
              await db.balances.put({ account: cleanName, balance: bal.balance })
            }
            /* Migrate transaction references - stamped as changed, so the
               rename syncs (db/accountWrites.ts renameAccountInTransactions). */
            await renameAccountInTransactions(oldName, cleanName)
            // Update children's parentName reference
            await db.accounts.where('parentName').equals(oldName).modify({ parentName: cleanName })
            // Goals name their funding accounts. `accounts` is a multi-entry
            // index, so where().equals() finds the goals holding this name
            // without scanning the table - see the v9 comment in db/db.ts.
            // Missing this would leave a goal pointing at an account that no
            // longer exists, and it would silently read as ₱0 funded.
            const linked = await db.goals.where('accounts').equals(oldName).toArray()
            for (const g of linked) {
              await db.goals.update(g.id!, {
                accounts: (g.accounts ?? []).map(n => (n === oldName ? cleanName : n)),
                updatedAt: new Date().toISOString(),
                synced: 0,
              })
            }
            /* And everything else that names it. Left behind, a bill kept
               paying from an account that no longer existed - Rent posted
               ₱12,000 against "BPI" after BPI became "BPI Payroll", moving
               no balance at all - and a template did the same. Recently
               deleted keeps copies of rows too; put back, they would land on
               the old name. */
            await db.recurring.where('account').equals(oldName).modify({ account: cleanName })
            for (const field of ['account', 'fromAccount', 'toAccount']) {
              await db.templates.where(field).equals(oldName).modify({ [field]: cleanName })
            }
            const rename = (t: Transaction) => ({
              ...t,
              ...(t?.account === oldName ? { account: cleanName } : {}),
              ...(t?.fromAccount === oldName ? { fromAccount: cleanName } : {}),
              ...(t?.toAccount === oldName ? { toAccount: cleanName } : {}),
            })
            for (const e of await db.trash.toArray()) {
              const txs = Array.isArray(e.txs) ? e.txs : []
              if (!txs.some(t => t?.account === oldName || t?.fromAccount === oldName || t?.toAccount === oldName)) continue
              await db.trash.update(e.id!, { txs: txs.map(rename) })
            }
          }

          /* The balance correction, inside the same transaction as the rename
             above and deliberately after it: the rename has already moved
             every row onto cleanName, so this one is written against the name
             the account now has rather than the one it had when the form
             opened. Either both land or neither does.

             The row is an ordinary inflow or expense, not a special kind:
             the balance IS the ledger, so the only honest way to change it is
             to add the movement that explains the difference. `adjust` says
             it is a correction, which keeps it out of income and spending
             (features/transactions/lib/flows.ts) while it still moves the balance and net worth. */
          if (adjustDiff !== 0) {
            const now = new Date()
            const nowISO = now.toISOString()
            await db.transactions.add({
              txId:        crypto.randomUUID(),
              type:        adjustDiff > 0 ? 'inflow' : 'expense',
              date:        nowISO,
              description: CORRECTION_DESC,
              category:    adjustDiff > 0 ? 'Income' : 'Others',
              account:     cleanName,
              amount:      Math.abs(adjustDiff),
              adjust:      'correction',
              synced:      UNSYNCED,
              updatedAt:   nowISO,
            })
            const newBal = balanceFromField(startingBal)
            await db.accounts.update(account!.id!, { balance: newBal, updatedAt: nowISO })
            await db.balances.put({ account: cleanName, balance: newBal })
          }

          /* A card has no balance to type over: what it owes is its charges
             against its payments. Changing "Amount owed now" writes the
             difference as a correction on the card, the same row New account
             and setup write for what a card already owes. */
          if (owedChange !== 0) await recordCardOwed(cleanName, owedChange, currency)
        })
      } else if (type === 'investment') {
        await createInvestment(data, parseMoney(startingBal) || 0)
      } else if (type === 'credit') {
        await createCard(data, parseMoney(owedField) || 0)
      } else {
        await createAccount(data, balanceFromField(startingBal))
      }
      showToast(
        !isEdit ? 'Account created'
        : adjustDiff !== 0
          ? `${type === 'loan' ? 'Owed' : 'Balance'} corrected to ${fmt(parseMoney(startingBal), currency)}`
        : owedChange !== 0
          ? `Owed corrected to ${fmt(parseMoney(owedField), currency)}`
        : 'Account updated',
      )
      leaveGuard.leave(close)
    } catch (e) {
      console.error('[AccountForm] save failed:', e)
      showToast('Failed to save account', 'error')
      setSaving(false)
    }
  }

  /* An investment's value updates only mean something while it exists - its
     opening value is one, so without this a new investment could never be
     deleted at all. They go with it; anything else still blocks. */
  const valueRowsOf = async () => (account?.type === 'investment'
    ? (await db.transactions.where('account').equals(account.name).toArray()).filter(isAdjustment)
    : [])

  /* Delete is only offered while editing, so the account is there. */
  async function handleDeleteCheck() {
    const byAcct = await db.transactions.where('account').equals(account!.name).count()
      - (await valueRowsOf()).length
    const byFrom = await db.transactions.where('fromAccount').equals(account!.name).count()
    const byTo   = await db.transactions.where('toAccount').equals(account!.name).count()
    const txTotal = byAcct + byFrom + byTo
    // Also block if this account has sub-accounts
    const childCount = await db.accounts.where('parentName').equals(account!.name).count()
    setDeleteBlocked(childCount > 0 ? `sub-accounts` : txTotal > 0 ? txTotal : null)
    setMode('confirm-delete')
  }

  async function handleDelete() {
    if (deleteBlocked) return
    setSaving(true)
    try {
      const valueRows = await valueRowsOf()
      if (valueRows.length) await deleteTxGroup(valueRows)
      await db.transaction('rw', [db.accounts, db.balances, db.goals], async () => {
        await db.accounts.delete(account!.id!)
        // Unhook it from any goal it was funding, so no goal is left
        // pointing at an account that is gone.
        const linked = await db.goals.where('accounts').equals(account!.name).toArray()
        for (const g of linked) {
          await db.goals.update(g.id!, {
            accounts: (g.accounts ?? []).filter(n => n !== account!.name),
            updatedAt: new Date().toISOString(),
            synced: 0,
          })
        }
        await db.balances.delete(account!.name)
      })
      // Without this the next pull re-adds the account from Supabase.
      await deleteAccountRemote(account!.name)
      /* As a page, Back would land on this account's own page - which now
         says "Account not found". Accounts is where it lived. */
      if (isPage) leaveGuard.leave(() => navigate('/accounts', { replace: true }))
      else close()
    } catch (e) {
      console.error('[AccountForm] delete failed:', e)
      showToast('Failed to delete account', 'error')
      setSaving(false)
    }
  }

  const isParentItself = (allAccounts ?? []).some(a => a.parentName === account?.name)
  /* Grouping is for money you spend and save - a GSave under GCash. An
     investment or a loan has its own section on Accounts, so it neither
     groups under anything nor has anything grouped under it. */
  const potentialParents = (allAccounts ?? []).filter(a =>
    !a.parentName && !['credit', 'loan', 'investment'].includes(a.type) && a.name !== name
  )

  const isLoanType = type === 'loan'
  const isInvestmentType = type === 'investment'
  /* The field is what you OWE on a loan, a positive figure; the account
     stores it negative so every balance sum treats it as a debt. */
  const balanceFromField = (s: string) => (isLoanType ? -parseMoney(s) : parseMoney(s))


  /* A loan's monthly rate: the one typed in, or - left blank - the rate at
     which the monthly payment clears what is owed in the months left. That
     is how lenders quote a loan, and few people know their effective rate. */
  const loanOwed = isLoanType ? (parseMoney(startingBal) || 0) : 0
  const loanPayment = isLoanType ? (parseMoney(minPayment) || 0) : 0
  const loanRate = (() => {
    if (!isLoanType) return interestRate
    if (String(interestRate).trim()) return interestRate
    const n = parseInt(loanMonths)
    if (!(n > 0) || !(loanPayment > 0) || !(loanOwed > 0)) return ''
    const r = solveMonthlyRate(loanOwed, loanPayment, n)
    return r > 0 ? String(Math.round(r * 100 * 10000) / 10000) : ''
  })()
  const loanMonthsLeft = isLoanType && loanPayment > 0 && loanOwed > 0
    ? monthsToClear(loanOwed, loanPayment, (parseFloat(loanRate) || 0) / 100)
    : null

  /* The page can bail the moment it is closed; the sheet must not. Sheet
     keeps rendering its children for the 240ms its exit animation takes, and
     returning null here would cut that short. */
  if (isPage && !open) return null

  /* Hoisted out of the adjust block, which used to be an IIFE: the Apply
     button is Sheet's footer now, and it needs the same difference the
     preview inside the body shows. */
  /* What saving will write, if anything. Zero for a new account, which has
     no balance to correct yet, and for a credit card, whose field is the
     amount it owes - owedChange, below. */
  /* On the cent, not on the float. The field now shows the balance rounded
     (see numToMoneyStr), while the stored figure may still carry noise from
     before rounding existed - 140.0000000123. Compared raw, opening an
     account and pressing Save without touching anything would write a
     "Balance adjustment" transaction for P0.0000000123 and sync it. */
  /* Not for an investment either: its value is updated from its own page,
     which dates the figure - see UpdateValueSheet. */
  const adjustDiff = isEdit && type !== 'credit' && type !== 'investment'
    ? roundMoney(balanceFromField(startingBal) - (account?.balance ?? 0), currency)
    : 0

  /* The same for a card, which has no balance to set: what it owes. The field
     shows what the card owes now until it is typed in, and what saving writes
     is the difference - see cardOwedChange. Zero for a new card until an
     amount is typed, and for an edit until the card's history has loaded. */
  const isCardType = type === 'credit'
  const owedField = owedNow ?? (cardStatus && cardStatus.currentBalance > 0
    ? numToMoneyStr(cardStatus.currentBalance, currency) : '')
  const owedChange = !isCardType ? 0
    : isEdit ? (owedNow === null || !cardStatus ? 0 : cardOwedChange({ want: parseMoney(owedField), status: cardStatus, currency }))
    : cardOwedChange({ want: parseMoney(owedField), status: null, currency })

  /* The delete confirmation's content, defined once.

     In the sheet it replaces the sheet's body, which is what a sheet is for.
     On a page it cannot do that: swapping a whole screen for three lines and
     a button left the form gone, the header describing a screen that was no
     longer there, and two thirds of the display empty. It is a modal over
     the page instead - the form stays where it was, which is also the honest
     picture of what is happening, since nothing has been deleted yet. */
  const deleteBody = (
    <>
            {deleteBlocked ? (
              <>
                <p className="text-sm text-center text-slate-500 dark:text-slate-400 mb-2">
                  Cannot delete <span className="font-semibold text-slate-800 dark:text-white">{account?.name}</span>
                </p>
                <p className="text-xs text-center text-slate-400 dark:text-slate-500 mb-6 leading-relaxed">
                  {deleteBlocked === 'sub-accounts'
                    ? 'This account has sub-accounts. Delete or re-assign them first.'
                    : `This account has ${deleteBlocked} ${deleteBlocked === 1 ? 'transaction' : 'transactions'}. Remove those transactions first.`}
                </p>
                <Button variant="secondary" block onClick={() => setMode('form')}>
                  Go back
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm text-center text-slate-500 dark:text-slate-400 mb-1">
                  Permanently delete <span className="font-semibold text-slate-800 dark:text-white">{account?.name}</span>?
                </p>
                <p className="text-xs text-center text-slate-400 dark:text-slate-500 mb-6">
                  This cannot be undone.
                </p>
                <div className="flex gap-3">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => setMode('form')} disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    className="flex-[2]"
                    onClick={handleDelete} disabled={saving}
                  >
                    {saving ? 'Deleting…' : 'Delete account'}
                  </Button>
                </div>
              </>
            )}
    </>
  )

  /* One body, two chromes. Everything below is identical whether this is a
     sheet or a page - only the frame around it changes, at the bottom of the
     component. */
  const inner = (
    <>
        {/* ── Form mode ──
            Still rendered under the page's delete modal: the account has not
            been deleted, so the form has no business disappearing. */}
        {(mode === 'form' || (isPage && mode === 'confirm-delete')) && (
          <div className="px-5 pt-5 pb-2 flex flex-col gap-4">

            <AccountFormIdentity
              isInvestmentType={isInvestmentType}
              isLoanType={isLoanType}
              account={account}
              name={name}
              type={type}
              kind={kind}
              color={color}
              customColor={customColor}
              presetColor={presetColor}
              currency={currency}
              isEdit={isEdit}
              balanceFromField={balanceFromField}
              startingBal={startingBal}
              draft={draft}
              setDraft={setDraft}
              setStyleOpen={setStyleOpen}
              setName={setName}
              setNameError={setNameError}
              nameError={nameError}
              setType={setType}
              setRole={setRole}
              scheme={scheme}
              setScheme={setScheme}
              setKind={setKind}
              role={role}
              isParentItself={isParentItself}
              potentialParents={potentialParents}
              setParentName={setParentName}
              parentName={parentName}
            />

            <AccountFormBalance
              isEdit={isEdit}
              isInvestmentType={isInvestmentType}
              isCardType={isCardType}
              isLoanType={isLoanType}
              owedField={owedField}
              startingBal={startingBal}
              setOwedNow={setOwedNow}
              currency={currency}
              setStartingBal={setStartingBal}
              owedChange={owedChange}
              adjustDiff={adjustDiff}
              setCurrencyOpen={setCurrencyOpen}
              saving={saving}
              investedStart={investedStart}
              setInvestedStart={setInvestedStart}
            />

            <AccountFormTerms
              isLoanType={isLoanType}
              minPayment={minPayment}
              setMinPayment={setMinPayment}
              currency={currency}
              dueDay={dueDay}
              setDueDay={setDueDay}
              isEdit={isEdit}
              loanMonths={loanMonths}
              setLoanMonths={setLoanMonths}
              interestRate={interestRate}
              setInterestRate={setInterestRate}
              loanRate={loanRate}
              loanMonthsLeft={loanMonthsLeft}
              type={type}
              creditLimit={creditLimit}
              setCreditLimit={setCreditLimit}
              lateFee={lateFee}
              setLateFee={setLateFee}
              cutoffDay={cutoffDay}
              setCutoffDay={setCutoffDay}
              statementDay={statementDay}
              setStatementDay={setStatementDay}
            />

            <AccountFormQr
              isLoanType={isLoanType}
              isInvestmentType={isInvestmentType}
              qrImage={qrImage}
              pickQrFile={pickQrFile}
              setQrImage={setQrImage}
              qrFileRef={qrFileRef}
              onQrFileChange={onQrFileChange}
            />

            {/* Save, on the page only.

                No Cancel beside it there: the back button in the header is
                the cancel, and offering two of them side by side invites the
                question of whether they do different things. In the sheet the
                Cancel/Save pair is Sheet's footer, pinned under the body so
                it cannot scroll out of reach. */}
            {isPage && (
              <div className="flex gap-3 pt-2">
                <Button className="flex-1" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add account'}
                </Button>
              </div>
            )}

            {/* Last, and quiet. Text on the page rather than a filled red
                button: deleting an account is rare and irreversible, and a
                solid red block competes with Save for the eye every time
                someone comes here to change a credit limit. */}
            {isPage && isEdit && (
              <button
                onClick={handleDeleteCheck}
                disabled={saving}
                className="mt-1 mx-auto px-4 py-2.5 rounded-xl text-13 font-semibold
                  text-red-500 dark:text-red-400 disabled:opacity-40
                  active:bg-red-50 dark:active:bg-red-500/10 transition-colors"
              >
                Delete account
              </button>
            )}
          </div>
        )}

        {/* ── Confirm delete mode ──
            The heading came out of the panel header and into the body: it is
            centred and topped with the trash icon, which is not what Sheet's
            left-aligned title is, so the dialog is named by ariaLabel
            instead. flex rather than text-center because Preflight sets
            `svg { display: block }`, so the icon was a block box inside a
            text-align container and sat against the left padding. */}
        {mode === 'confirm-delete' && !isPage && (
          <div className="px-5 pt-1 pb-2">
            <div className="flex flex-col items-center mb-5">
              <span className="text-red-500 dark:text-red-400"><IconTrash size={24} /></span>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-white mt-2">Delete account?</h3>
            </div>
            {deleteBody}
          </div>
        )}
        <div className="h-8" />
    </>
  )

  /* The sheet's chrome, by mode. On a page none of it applies - SubPage
     carries the title and Back, and the buttons stay in the body. */
  const sheetTitle =
    mode === 'form' ? (isEdit ? 'Edit account' : 'New account')
    /* confirm-delete keeps its centred, icon-topped heading in the body, so
       the dialog takes its name from ariaLabel instead. */
    : null

  const sheetTitleAction =
    mode === 'form' && isEdit ? (
      /* Only in the sheet. On a page Delete is the last thing on the form
         instead - a destructive action does not belong at the top of a
         screen, a thumb's width from Back. */
      <button
        onClick={handleDeleteCheck}
        className="text-xs font-semibold text-red-500 dark:text-red-400 px-3 py-1.5 rounded-xl
          bg-red-50 dark:bg-red-500/10 active:bg-red-100 dark:active:bg-red-500/20 transition-colors"
      >
        Delete
      </button>
    ) : null

  /* Pinned under the body rather than trailing it. The panel is capped at
     92dvh and scrolls, so on a short screen Save sat below the fold. */
  const sheetFooter =
    mode === 'form' ? (
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button className="flex-[2]" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add account'}
        </Button>
      </div>
    ) : null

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

    {/* Over the page, with the form still behind it.

        A bottom sheet rather than a centred dialog, for two reasons that
        both check out in this repo. Every other confirmation here is one -
        DupWarningSheet and OverdrawWarningSheet are the same shape, a
        warning with two ways out - and a centred box would have been the
        only dialog of its kind in the app. And `html.web .sheet-panel` in
        index.css already re-positions any sheet as a centred modal on
        desktop, so this IS centred there, for free; a hand-rolled centred
        box would have stayed a phone-sized card in the middle of a 1440px
        screen.

        Which is exactly what <Sheet> is, so it is one now - and it gains the
        exit animation, Escape and the focus trap it never had as a static
        panel. `open` rather than a && , so the exit has something to play
        on; Sheet renders nothing when it is closed. */}
    <Sheet
      open={isPage && mode === 'confirm-delete'}
      onClose={() => setMode('form')}
      z={150}
      scrim={55}
      dismissible={!saving}
      ariaLabel="Delete account"
    >
      {/* flex rather than text-center because Preflight sets
          `svg { display: block }`, so the icon was a block box inside a
          text-align container and sat against the left padding. */}
      <div className="flex flex-col items-center">
        <span className="text-red-500 dark:text-red-400"><IconTrash size={24} /></span>
        <h3 className="text-base font-semibold text-slate-800 dark:text-white mt-2">
          Delete account?
        </h3>
      </div>
      <div className="pt-4">{deleteBody}</div>
    </Sheet>

    <CardStyleSheet
      open={styleOpen}
      onClose={() => setStyleOpen(false)}
      draft={draft}
      set={setDraft}
    />

    <QrCropSheet
      open={qrCropOpen}
      initialSrc={qrSrc}
      onClose={() => { setQrCropOpen(false); setQrSrc(null) }}
      onConfirm={base64 => setQrImage(base64)}
    />

    <CurrencyPickerSheet
      open={currencyOpen}
      onClose={() => setCurrencyOpen(false)}
      selected={currency}
      onSelect={setCurrency}
      hint="What this account's balance and its transactions are in."
    />
    </>
  )
}
