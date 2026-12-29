import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import { createInvestment, createCard } from '@/db/accountWrites'
import { defaultRole, buildAccountRow, createAccount } from '@/features/accounts/components/Accounts'
import { parentAtBank, presetBank } from '@/features/accounts/lib/accountBank'
import { GRADIENT_PRESETS } from '@/features/accounts/lib/accountBrands'
import { initialDraft, loanTerms, presetCalled, presetsMatching } from '@/features/accounts/lib/newAccountFlow'
import { useBack } from '@/shared/hooks/useBack'
import { useBackGuard, useLeaveGuard } from '@/shared/hooks/useBackGuard'
import { useTable } from '@/shared/hooks/useTable'
import { parseMoney } from '@/shared/lib/money/moneyInput'
import { nameKey, stripInvisible } from '@/shared/lib/nameKey'
import { useToast } from '@/shared/providers/ToastContext'

import type { NewAccountDraft } from '@/features/accounts/components/NewCardStyleStep'
import type { PhAccountPreset } from '@/features/accounts/lib/phAccounts'

/**
 * The state behind the new-account flow (features/accounts/components/AccountNew.tsx):
 * the draft, which step it is on, and what Continue, Back and Add account do.
 */
export function useAccountNew() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const accounts = useTable('accounts', [])

  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [created, setCreated] = useState(false)
  const [touchedName, setTouchedName] = useState(false)
  /* What is in the bank search. Apart from the name: it was the same field, so
     picking a bank you already had was a name you already had, and the flow
     stopped there with no way to add a second account at it. */
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  // Named by hand, so picking another bank leaves the name alone.
  const [ownName, setOwnName] = useState(false)
  // Whether it goes under the account already at that bank.
  const [under, setUnder] = useState(false)
  const [currencyOpen, setCurrencyOpen] = useState(false)

  const [draft, setDraft] = useState<NewAccountDraft>(initialDraft())

  /* Leaving the flow - Back on the first step, the edge swipe, system Back -
     asks once a bank is picked or typed, or a step is behind you. Up to Accounts when
     it was opened cold, back to where you were otherwise (shared/hooks/useBack). */
  const leavePage = useBack('/accounts')
  const leaveGuard = useLeaveGuard(!created && (draft.preset !== '' || query.trim() !== '' || step > 0), leavePage)
  // System Back on a later step is the step back, as the header's button is.
  useBackGuard(!created && step > 0, () => {
    setStep(s => Math.max(s - 1, 0))
    return step - 1 > 0 ? 'stay' : undefined
  })
  const set = useCallback((patch: Partial<NewAccountDraft>) => setDraft(d => ({ ...d, ...patch })), [])

  const isCredit = draft.type === 'credit'
  const isLoan = draft.type === 'loan'
  const isInvestment = draft.type === 'investment'

  const { loanRate, loanMonthsLeft } = loanTerms(draft, isLoan)

  // The credit step is skipped for anything that cannot carry a statement,
  // rather than shown with its four fields disabled.
  // `style` replaced `review`, and is last so its button is the one that
  // creates the account. For an ordinary account that puts the card style at
  // step three; a credit card gets it at four, because its statement fields
  // have to be asked for somewhere and they are not something to interrupt
  // the visual step with.
  /* No style step for an investment or a loan: neither is drawn as a card
     (accounts/HoldingTile), so there is no card design to choose - its colour
     is asked for on the details step instead, and the last step's button is
     the one that adds it. */
  const isHolding = isInvestment || isLoan
  const steps = useMemo(
    () => [
      'institution',
      'details',
      ...(isCredit ? ['credit'] : []),
      ...(isLoan ? ['loan'] : []),
      ...(isHolding ? [] : ['style']),
    ],
    [isCredit, isLoan, isHolding],
  )
  // Changing type away from credit can strand the index past the end.
  const current = steps[Math.min(step, steps.length - 1)]

  /* Compared as the name reads (shared/lib/nameKey.ts): case, spaces and characters
     nobody can see do not make a name with a zero-width space in it a different account from Cash. */
  const taken = useMemo(() => new Set((accounts ?? []).map(a => nameKey(a.name ?? ''))), [accounts])
  const trimmed = stripInvisible(draft.name)
  const duplicate = !!trimmed && taken.has(nameKey(trimmed))
  // A duplicate name is not cosmetic: sync upserts accounts on (user, name),
  // so two accounts sharing one would silently merge in the cloud.
  const nameProblem = !trimmed
    ? 'Give the account a name'
    : duplicate
      ? 'You already have an account with this name'
      : null

  const visiblePresets = useMemo(() => presetsMatching(query, filter), [query, filter])

  /* The bank Continue would take: the tile that is on, or whatever is typed
     when none is. '' is no bank at all, which cash and envelopes are. */
  const bankChosen = draft.preset ? draft.bank : stripInvisible(query)

  // The account already at this bank, if this one could go under it.
  const parent = useMemo(() => parentAtBank(accounts ?? [], draft.bank, draft.type), [accounts, draft.bank, draft.type])

  /** The name a bank's account starts with: the bank's, unless an account already has it. */
  const nameFor = (suggested: string) => (taken.has(nameKey(suggested)) ? '' : suggested)

  function pickPreset(preset: PhAccountPreset) {
    /* Tapping the tile that is already on clears it.

       The grid is how you choose an institution, so it should also be how
       you un-choose one. Back to the draft's own defaults rather than just
       forgetting the bank: the preset set four other fields on the way in -
       type, role, colour, and the house colour the swatch row offers back -
       and leaving those behind would mean an account at no bank still carrying
       BPI's crimson. A name typed by hand stays. */
    setUnder(false)
    if (draft.preset === preset.name) {
      set({
        preset: '',
        bank: '',
        ...(ownName ? {} : { name: '' }),
        type: 'cash',
        role: defaultRole('cash'),
        color: GRADIENT_PRESETS[0].join(','),
        customColor: false,
        presetColor: null,
      })
      return
    }

    set({
      preset: preset.name,
      bank: presetBank(preset),
      // Any number of accounts can be at one bank; only the name has to be new.
      ...(ownName ? {} : { name: nameFor(preset.name) }),
      type: preset.type,
      role: defaultRole(preset.type),
      // An investment preset knows what kind it is - MP2, a fund, stocks.
      ...(preset.kind ? { kind: preset.kind } : {}),
      color: preset.color,
      // Switching institution drops any earlier override, so the new one
      // arrives in its own colours rather than inheriting the last pick.
      customColor: false,
      // Kept so the swatch row can offer the house colour back. Most of the
      // list - PNB, BDO, PSBank - has a real logo and a real house colour
      // without an entry in BRAND_GRADIENTS, so accountBrand reports them as
      // `custom` and there is no gradient to look up. Without this the row
      // would show nothing selected on exactly the accounts most likely to
      // have been picked from the grid.
      presetColor: preset.color,
    })
  }

  /* An account already has this bank's name, which is why the name was left for
     you to fill in - and the one time the field explains itself. */
  const bankTaken = !!draft.bank && !ownName && taken.has(nameKey(draft.preset || draft.bank))

  /** Typing looks for a bank, so it lets go of the one that was picked. */
  function search(text: string) {
    setQuery(text)
    // From the whole list: the tile that is on can be behind another filter.
    const on = draft.preset ? presetCalled(draft.preset) : undefined
    if (on) pickPreset(on)
  }

  function setName(name: string) {
    set({ name })
    setOwnName(name.trim() !== '')
    setTouchedName(true)
  }

  /**
   * A step change starts at the top.
   *
   * Necessary the moment the action button moved into the flow: Continue now
   * lives at the BOTTOM of a step, so tapping it left the scroller parked
   * down there and the next step opened halfway through itself - on the
   * institution list, below the fold entirely.
   *
   * Instant, not smooth. This is a new page rather than a movement within
   * one, and animating it would read as the old page sliding away.
   *
   * <main> is the scroller, not the window - see app/phone/AppLayout.tsx - so
   * window.scrollTo would do nothing here.
   */
  useEffect(() => {
    document.getElementById('app-main')?.scrollTo({ top: 0, behavior: 'auto' })
  }, [step])

  const nameRef = useRef<HTMLInputElement>(null)

  /* The button is not greyed out for a missing name: pressing it goes to the
     field and says why, which a dead button never did. */
  function askForName() {
    setTouchedName(true)
    nameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    nameRef.current?.focus({ preventScroll: true })
  }

  function next() {
    if (current === 'institution' && !draft.preset) {
      // A bank off the list, typed. One on it, typed in full, is that one.
      const known = bankChosen ? presetCalled(bankChosen) : undefined
      if (known) pickPreset(known)
      else if (draft.bank !== bankChosen) {
        setUnder(false)
        set({ bank: bankChosen, ...(ownName ? {} : { name: nameFor(bankChosen) }) })
      }
    }
    if (current === 'details' && nameProblem) {
      askForName()
      return
    }
    setStep(s => Math.min(s + 1, steps.length - 1))
  }

  function back() {
    if (step === 0) leaveGuard.tryLeave()
    else setStep(s => Math.max(s - 1, 0))
  }

  async function save() {
    /* Not only this step's own check: another device can sync an account with
       this name while you stand on the last step. */
    if (nameProblem) {
      setStep(steps.indexOf('details'))
      askForName()
      return
    }
    setSaving(true)
    try {
      const row = buildAccountRow({
        name: trimmed,
        bank: stripInvisible(draft.bank) || null,
        parentName: under && parent ? parent.name : null,
        type: draft.type,
        role: draft.role,
        color: draft.color,
        creditLimit: draft.creditLimit,
        statementDay: '',
        dueDay: draft.dueDay,
        cutoffDay: draft.cutoffDay,
        minPayment: draft.minPayment,
        interestRate: isLoan ? loanRate : '',
        scheme: draft.scheme,
        design: draft.design,
        customColor: draft.customColor,
        currency: draft.currency,
        kind: draft.kind,
        // Blank means everything in it so far is what went in.
        investedStart: isInvestment && !draft.investedStart.trim() ? draft.startingBal : draft.investedStart,
      })
      /* An investment's opening value is written as a dated value row, so
         the net-worth line steps on the day it was added; a loan's balance is
         what you owe, stored negative; a card has no balance to set - what it
         owes comes from its charges - so what it already owes is written as
         its first one, a correction (db/accountWrites.ts createCard), and it
         fills in from there. */
      if (isInvestment) await createInvestment(row, parseMoney(draft.startingBal) || 0)
      else if (isCredit) await createCard(row, parseMoney(draft.owedNow) || 0)
      else await createAccount(row, isLoan ? -(parseMoney(draft.startingBal) || 0) : parseMoney(draft.startingBal))
      /* No toast, and no navigation. The next screen IS the confirmation,
         and a toast sliding over it would be the same news twice. */
      setCreated(true)
    } catch (e) {
      console.error('[AccountNew] save failed:', e)
      showToast('Could not add the account. Try again.', 'error')
      setSaving(false)
    }
  }

  return {
    navigate,
    step,
    saving,
    created,
    touchedName,
    setName,
    query,
    search,
    bankChosen,
    bankTaken,
    parent,
    under,
    setUnder,
    filter,
    setFilter,
    currencyOpen,
    setCurrencyOpen,
    draft,
    set,
    leaveGuard,
    isCredit,
    isLoan,
    isInvestment,
    isHolding,
    loanRate,
    loanMonthsLeft,
    steps,
    current,
    nameProblem,
    visiblePresets,
    pickPreset,
    nameRef,
    next,
    back,
    save,
  }
}
