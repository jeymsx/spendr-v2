/** The account form's fields, one useState each, and the card-style adapter over them. Part of ../components/form/AccountFormSheet.tsx. */

import { useState, useRef, useCallback } from 'react'

import { PALETTE } from '@/features/accounts/lib/accountMeta'
import { getBaseCurrency } from '@/shared/lib/money/money'

import type { CardStylePatch } from '@/features/accounts/components/CardStyleSheet'

export function useAccountFormState() {
  const [saving, setSaving] = useState(false)
  const [mode, setMode] = useState<'form' | 'confirm-delete'>('form')
  const [deleteBlocked, setDeleteBlocked] = useState<'sub-accounts' | number | null>(null)

  /* No scroll lock of its own any more, and no condition to get wrong.

     It used to be conditional because the lock is what stops the body
     scrolling behind a sheet: on a page the body IS the form, and locking it
     left everything below the colour row unreachable - but once the delete
     confirmation was up there was a sheet again, and the form behind it
     should sit still. Both of those are a <Sheet> now, and a Sheet locks the
     body for exactly as long as it is up. */

  const [name, setName] = useState('')
  /* The bank, once it is a choice: what the account says, or what was picked
     here. null is "read it off the name", which is what it does until then. */
  const [bank, setBank] = useState<string | null>(null)
  const [bankOpen, setBankOpen] = useState(false)
  const [type, setType] = useState('cash')
  const [role, setRole] = useState('spending')
  const [color, setColor] = useState(PALETTE[0])
  const [startingBal, setStartingBal] = useState('0')
  const [currency, setCurrency] = useState(getBaseCurrency())
  const [currencyOpen, setCurrencyOpen] = useState(false)
  const [creditLimit, setCreditLimit] = useState('0')
  const [statementDay, setStatementDay] = useState('')
  const [dueDay, setDueDay] = useState('')
  const [cutoffDay, setCutoffDay] = useState('')
  const [minPayment, setMinPayment] = useState('0')
  const [interestRate, setInterestRate] = useState('')
  const [lateFee, setLateFee] = useState('0')
  /* What a card owes, as typed. null is "not touched": the field then shows
     what the card owes now, which is only known once its transactions have
     loaded, so there is nothing to pre-fill and nothing to race. */
  const [owedNow, setOwedNow] = useState<string | null>(null)
  // An investment's kind and what went in before it was added; a loan's months left.
  const [kind, setKind] = useState('fund')
  const [investedStart, setInvestedStart] = useState('')
  const [loanMonths, setLoanMonths] = useState('')
  // false, or why the name will not do: 'required', or 'taken' by another account.
  const [nameError, setNameError] = useState<false | 'required' | 'taken'>(false)
  const [qrImage, setQrImage] = useState<string | null>(null)
  const [qrCropOpen, setQrCropOpen] = useState(false)
  const [qrSrc, setQrSrc] = useState<string | null>(null)
  const qrFileRef = useRef<HTMLInputElement>(null)
  const [parentName, setParentName] = useState<string | null>(null)
  const [scheme, setScheme] = useState('')
  const [design, setDesign] = useState('')
  const [customColor, setCustomColor] = useState(false)
  const [styleOpen, setStyleOpen] = useState(false)
  // Which record the fields were last filled from, so changes are judged against it.
  const [filledFor, setFilledFor] = useState<number | 'new' | null>(null)

  /**
   * The patch half of the shape features/accounts/components/CardStyle.tsx speaks.
   *
   * The form keeps one useState per field, which is right for a form; the
   * card components came from the create flow's reducer and take a draft
   * plus a patch function. Adapting here means neither side has to change,
   * and there is exactly one copy of the truth - these fields - rather than
   * a draft that could drift from them.
   */
  const setDraft = useCallback((patch: CardStylePatch) => {
    if ('color' in patch) setColor(patch.color!)
    if ('customColor' in patch) setCustomColor(patch.customColor!)
    if ('design' in patch) setDesign(patch.design!)
    if ('scheme' in patch) setScheme(patch.scheme!)
  }, [])

  return {
    saving,
    setSaving,
    mode,
    setMode,
    deleteBlocked,
    setDeleteBlocked,
    name,
    setName,
    bank,
    setBank,
    bankOpen,
    setBankOpen,
    type,
    setType,
    role,
    setRole,
    color,
    setColor,
    startingBal,
    setStartingBal,
    currency,
    setCurrency,
    currencyOpen,
    setCurrencyOpen,
    creditLimit,
    setCreditLimit,
    statementDay,
    setStatementDay,
    dueDay,
    setDueDay,
    cutoffDay,
    setCutoffDay,
    minPayment,
    setMinPayment,
    interestRate,
    setInterestRate,
    lateFee,
    setLateFee,
    owedNow,
    setOwedNow,
    kind,
    setKind,
    investedStart,
    setInvestedStart,
    loanMonths,
    setLoanMonths,
    nameError,
    setNameError,
    qrImage,
    setQrImage,
    qrCropOpen,
    setQrCropOpen,
    qrSrc,
    setQrSrc,
    qrFileRef,
    parentName,
    setParentName,
    scheme,
    setScheme,
    design,
    setDesign,
    customColor,
    setCustomColor,
    styleOpen,
    setStyleOpen,
    filledFor,
    setFilledFor,
    setDraft,
  }
}

/** Everything useAccountFormState hands back: the fields and their setters. */
export type AccountFormState = ReturnType<typeof useAccountFormState>
