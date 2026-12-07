import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import { createInvestment, createCard } from '@/db/accountWrites'
import db from '@/db/db'
import { GRADIENT_PRESETS } from '@/features/accounts/lib/accountBrands'
import { INVESTMENT_KINDS } from '@/features/accounts/lib/accountMeta'
import { CARD_DESIGNS } from '@/features/accounts/lib/cardDesigns'
import { monthsToClear, rateLabel, solveMonthlyRate } from '@/features/accounts/lib/loans'
import { PH_ACCOUNTS, PH_HOLDINGS } from '@/features/accounts/lib/phAccounts'
import CurrencyPickerSheet from '@/shared/components/CurrencyPickerSheet'
import DiscardSheet from '@/shared/components/DiscardSheet'
import { useBack } from '@/shared/hooks/useBack'
import { useBackGuard, useLeaveGuard } from '@/shared/hooks/useBackGuard'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { currencyOf, symbolOf } from '@/shared/lib/money/currency'
import { getBaseCurrency, baseDecimals } from '@/shared/lib/money/money'
import { parseMoney, moneyChangeHandler } from '@/shared/lib/money/moneyInput'
import { nameKey, stripInvisible } from '@/shared/lib/nameKey'
import { useToast } from '@/shared/providers/ToastContext'
import { fieldFrame } from '@/shared/ui/Field'
import Field from '@/shared/ui/Field'
import IconButton from '@/shared/ui/IconButton'
import MoneyField from '@/shared/ui/MoneyField'
import PickSelect from '@/shared/ui/PickSelect'
import PinnedTop from '@/shared/ui/PinnedTop'
import Rail from '@/shared/ui/Rail'
import SearchField from '@/shared/ui/SearchField'
import SectionLabel from '@/shared/ui/SectionLabel'
import Segmented from '@/shared/ui/Segmented'

import {
  TYPE_OPTIONS, ROLE_OPTIONS, defaultRole, buildAccountRow, createAccount,
} from './Accounts'
import {
  ColorRail,
  PreviewCard,
  SchemeRail,
} from './CardStyle'
import { HoldingTile, holdingFromDraft } from './HoldingTile'
import { StyleStep, CreatedStep } from './NewCardStyleStep'
import { BrandTile, StepProgress } from './NewFields'
import { inputClass } from './Shared'

import type { NewAccountDraft } from './NewCardStyleStep'
import type { PhAccountPreset } from '@/features/accounts/lib/phAccounts'

/**
 * Creating an account, as a guided page rather than one long sheet.
 *
 * The old form was a bottom sheet with every field on one scroll: name, type,
 * role, colour, opening balance, network, and five credit fields that only
 * apply to one account type in five. You could not see what you were making
 * until it appeared in the list.
 *
 * So the card is the subject of the page. It sits pinned at the top and
 * updates on every keystroke and tap - pick BPI and it turns crimson and
 * takes BPI's mark; choose Mastercard and the mark appears where a real card
 * prints it. The fields are split into steps, which is not decoration: the
 * credit step is skipped entirely for accounts that cannot have a statement,
 * so nobody is scrolled past four fields that do not apply to them.
 *
 * Saving goes through buildAccountRow/createAccount in Accounts.tsx, shared
 * with the edit sheet, so the two screens cannot drift on which fields a
 * credit card nulls or that currency is always PHP.
 */

// The category glyph for each account type, so the Kind grid shows a shape
// rather than an emoji.
// Values are the real group strings from phAccounts, so renaming a group
// cannot silently stop the filter matching.
const FILTERS = [
  { value: 'all',               label: 'All' },
  { value: 'E-Wallets',         label: 'Wallets' },
  { value: 'Traditional Banks', label: 'Banks' },
  { value: 'Digital Banks',     label: 'Digital' },
  { value: 'Investments',       label: 'Investments' },
  { value: 'Loans',             label: 'Loans' },
]

/* Every tile the grid can offer. The investments and loans come last, and
   "All" leaves them out: most accounts added here are wallets and banks,
   and forty bank logos followed by a loan agreement reads as a mistake.
   Their own filters - and a search - find them. */
const ALL_PRESETS = [...PH_ACCOUNTS, ...PH_HOLDINGS]

// ── Icons ──────────────────────────────────────────────────────────────────────

function IconChevronLeft() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  )
}

// ── The live preview ───────────────────────────────────────────────────────────

/**
 * The card face, built from whatever has been filled in so far. Identical
 * material to the Accounts list, because the point is that this IS the card
 * you are about to get, not an illustration of one.
 */
// ── Page ───────────────────────────────────────────────────────────────────────

export default function AccountNew() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])

  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [created, setCreated] = useState(false)
  const [touchedName, setTouchedName] = useState(false)
  const [filter, setFilter] = useState('all')
  const [currencyOpen, setCurrencyOpen] = useState(false)

  const [draft, setDraft] = useState<NewAccountDraft>({
    name: '',
    type: 'cash',
    role: 'spending',
    // The first gradient, not the first solid. Two reasons, and the second is
    // the real one: a flat emerald is a duller card than the app can now make,
    // and PALETTE[0] sat tenth in the swatch row - so centring the selection
    // opened the row on the solids with every gradient scrolled off to the
    // left, hiding them behind a swipe nobody would know to make. A branded
    // account never sees this: pickPreset overwrites it with the
    // institution's own colour.
    color: GRADIENT_PRESETS[0].join(','),
    design: CARD_DESIGNS[0].key,
    customColor: false,
    presetColor: null,
    scheme: '',
    startingBal: '0',
    /* The ledger's currency, not the peso. This is the screen the dollar
       account is created on, and defaulting to what the rest of the ledger
       already uses is right for the four accounts out of five that share it
       without making the fifth impossible. */
    currency: getBaseCurrency(),
    creditLimit: '0',
    // What a card already owes when it is added; blank for a new one.
    owedNow: '',
    cutoffDay: '',
    dueDay: '',
    minPayment: '0',
    // An investment's kind and what went in; a loan's months left and rate.
    kind: 'fund',
    investedStart: '',
    loanMonths: '',
    interestRate: '',
  })

  /* Leaving the flow - Back on the first step, the edge swipe, system Back -
     asks once a name is typed or a step is behind you. Up to Accounts when
     it was opened cold, back to where you were otherwise (shared/hooks/useBack). */
  const leavePage = useBack('/accounts')
  const leaveGuard = useLeaveGuard(!created && (draft.name.trim() !== '' || step > 0), leavePage)
  // System Back on a later step is the step back, as the header's button is.
  useBackGuard(!created && step > 0, () => {
    setStep(s => Math.max(s - 1, 0))
    return step - 1 > 0 ? 'stay' : undefined
  })
  const set = useCallback((patch: Partial<NewAccountDraft>) => setDraft(d => ({ ...d, ...patch })), [])

  const isCredit = draft.type === 'credit'
  const isLoan = draft.type === 'loan'
  const isInvestment = draft.type === 'investment'

  /* A loan's monthly rate: typed, or worked out from the months left - the
     way a lender quotes it. See features/accounts/lib/loans.ts. */
  const loanOwed = isLoan ? (parseMoney(draft.startingBal) || 0) : 0
  const loanPayment = isLoan ? (parseMoney(draft.minPayment) || 0) : 0
  const loanRate = (() => {
    if (!isLoan) return ''
    if (String(draft.interestRate).trim()) return draft.interestRate
    const n = parseInt(draft.loanMonths)
    if (!(n > 0) || !(loanPayment > 0) || !(loanOwed > 0)) return ''
    const r = solveMonthlyRate(loanOwed, loanPayment, n)
    return r > 0 ? String(Math.round(r * 100 * 10000) / 10000) : ''
  })()
  const loanMonthsLeft = isLoan && loanPayment > 0 && loanOwed > 0
    ? monthsToClear(loanOwed, loanPayment, (parseFloat(loanRate) || 0) / 100)
    : null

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
    () => ['institution', 'details', ...(isCredit ? ['credit'] : []), ...(isLoan ? ['loan'] : []), ...(isHolding ? [] : ['style'])],
    [isCredit, isLoan, isHolding],
  )
  // Changing type away from credit can strand the index past the end.
  const current = steps[Math.min(step, steps.length - 1)]

  /* Compared as the name reads (shared/lib/nameKey.ts): case, spaces and characters
     nobody can see do not make a name with a zero-width space in it a different account from Cash. */
  const taken = useMemo(
    () => new Set((accounts ?? []).map(a => nameKey(a.name ?? ''))),
    [accounts],
  )
  const trimmed = stripInvisible(draft.name)
  const duplicate = !!trimmed && taken.has(nameKey(trimmed))
  // A duplicate name is not cosmetic: sync upserts accounts on (user, name),
  // so two accounts sharing one would silently merge in the cloud.
  const nameProblem = !trimmed
    ? 'Give the account a name'
    : duplicate ? 'You already have an account with this name' : null

  const canAdvance = current === 'institution' ? !nameProblem : true

  // Search wins over the filter: typing means you already know what you
  // want, and hiding a match because a category pill happens to be selected
  // is the kind of thing that makes a search box feel broken.
  const visiblePresets = useMemo(() => {
    const q = draft.name.trim().toLowerCase()
    if (q) return ALL_PRESETS.filter(a => a.name.toLowerCase().includes(q))
    if (filter === 'all') return PH_ACCOUNTS
    return ALL_PRESETS.filter(a => a.group === filter)
  }, [draft.name, filter])

  function pickPreset(preset: PhAccountPreset) {
    /* Tapping the tile that is already on clears it.

       The grid is how you choose an institution, so it should also be how
       you un-choose one - and the case that makes this matter is the one
       where the name is rejected: tap BPI, get "you already have an account
       with this name", and the only way out was to go to the field below and
       delete the text the tile had just put there. The tile said "selected"
       and offered no way to say otherwise.

       Back to the draft's own defaults rather than just blanking the name.
       The preset set four other fields on the way in - type, role, colour,
       and the house colour the swatch row offers back - and leaving those
       behind would mean an unnamed account still carrying BPI's crimson and
       calling itself a bank.

       touchedName goes back to false too. It exists to hold the error back
       until you have interacted with the field, and clearing a name on
       purpose should not immediately be told the name is missing. Both
       advancing and saving set it themselves, so nothing stops validating. */
    if (draft.name.trim() === preset.name) {
      set({
        name: '',
        type: 'cash',
        role: defaultRole('cash'),
        color: GRADIENT_PRESETS[0].join(','),
        customColor: false,
        presetColor: null,
      })
      setTouchedName(false)
      return
    }

    set({
      name: preset.name,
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

  function next() {
    if (current === 'institution') {
      setTouchedName(true)
      if (nameProblem) {
        // The button is disabled, so this only runs when something else calls
        // next() - but keeping the scroll here means the reason is always one
        // place, whatever route gets here.
        nameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        nameRef.current?.focus()
        return
      }
    }
    setStep(s => Math.min(s + 1, steps.length - 1))
  }

  function back() {
    if (step === 0) leaveGuard.tryLeave()
    else setStep(s => Math.max(s - 1, 0))
  }

  async function save() {
    if (nameProblem) { setStep(0); setTouchedName(true); return }
    setSaving(true)
    try {
      const row = buildAccountRow({
        name: stripInvisible(draft.name),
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
      showToast('Failed to create account', 'error')
      setSaving(false)
    }
  }

  /* One button, two homes. Steps one and two hang it off the bottom of a
     scrolling page; the style step puts it inside its centred group. Building
     it once here keeps the two from drifting apart.

     w-full, not a min-width pill. At min-w-[15rem] the button was 240px in a
     ~350px gutter, so it floated with an inch of dead space either side and
     read as a suggestion rather than the way forward. Filling the gutter is
     what iOS does with a primary action, and it makes the target the full
     width of the thumb's reach. px-8 stays as the floor for the label. */
  const actionButton = current === steps[steps.length - 1] ? (
    <button
      onClick={save}
      disabled={saving || !!nameProblem}
      className="w-full px-8 py-3 min-h-[44px] rounded-full
        text-15 font-semibold text-white bg-primary
        shadow-[0_6px_20px_-4px_rgba(0,0,0,0.45)]
        disabled:opacity-50 press"
    >
      {saving ? 'Adding\u2026' : 'Add account'}
    </button>
  ) : (
    <button
      onClick={next}
      disabled={!canAdvance}
      className="w-full px-8 py-3 min-h-[44px] rounded-full
        text-15 font-semibold text-white bg-primary
        shadow-[0_6px_20px_-4px_rgba(0,0,0,0.45)]
        disabled:opacity-50 press"
    >
      Continue
    </button>
  )

  // min-h-full plus a flex column is what lets the review step centre
  // itself: <main> is a definite-height scroller, so the flex child can take
  // the leftover space between the progress bar and the action.
  //
  // The navbar clearance belongs to the steps that SCROLL, not to the root.
  //
  // Three versions of this were wrong in three different ways. min-h-[calc
  // (100dvh-5rem)] with pb-nav subtracted the navbar twice, leaving 80px of
  // dead air under the button. min-h-full did not resolve at all - <main>
  // takes its height from flex-grow, and a percentage min-height against a
  // flex-grown parent is not reliably definite, so the section stopped 110px
  // short and mt-auto computed to 0. min-h-[100dvh] with pb-nav resolved
  // fine and then overflowed by exactly 80px, because the padding is space
  // the style step does not need: nothing on it scrolls, so nothing can hide
  // behind the navbar.
  //
  // So the root is the viewport minus the navbar with a small pad, which is
  // the box the style step centres itself in - and the clearance moves to the
  // action wrapper on steps one and two, which are the ones long enough to
  // scroll a button under the navbar. Each piece of padding now belongs to
  // the thing that needs it.
  /* Replaces the whole page rather than sitting on top of it: the form is
     finished, there is nothing left to go back to, and a step header
     counting "3/3" over a screen that says the account exists would be
     describing the wrong thing. Below every hook, so hookcheck stays true. */
  if (created) {
    return (
      <div className="flex flex-col min-h-[calc(100dvh-5rem)] pb-4">
        <CreatedStep
          draft={draft}
          onDone={() => navigate('/accounts', { replace: true })}
          /* A loan is paid from its own page, where the payment is split into
             principal and interest; a plain transfer would put all of it on
             the principal. So a loan offers no second step here. */
          onAddTransaction={isLoan ? undefined : () => (isInvestment
            ? navigate('/transfer', { replace: true, state: { prefill: { toAccount: draft.name.trim() } } })
            : navigate('/expense', { replace: true }))}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-[calc(100dvh-5rem)] pb-4">
      {/* ── Header ── */}
      {/* ── Step chrome, pinned ──────────────────────────────────────────

          Steps one and two scroll - the institution grid is forty tiles - and
          the header scrolled away with them, taking the back button and the
          step count with it. Halfway down the bank list there was nothing on
          screen saying where you were or how to get out.

          The pinned top every page has (ui/PinnedTop.tsx): clear at rest,
          frosted once the bank grid or the card slides under it. It had a
          frost of its own, always on and fading out partway down the bar,
          which left bank logos showing sharp behind the title.

          The progress bar comes along because it is the same chrome: it
          answers "how much is left", which is only useful while you are still
          in it. ── */}
      <PinnedTop className="shrink-0 pb-2">
        <header className="relative flex items-center gap-2 px-5 pt-safe-header pb-3 shrink-0">
          <IconButton
            label={step === 0 ? 'Back to accounts' : 'Previous step'}
            onClick={back}
          >
            <IconChevronLeft />
          </IconButton>
          <h1 className="flex-1 text-center text-base font-semibold text-slate-800 dark:text-white truncate px-1">
            New account
          </h1>
          <span className="w-9 shrink-0 text-right text-11 font-semibold tabular-nums text-slate-500 dark:text-slate-400">
            {steps.indexOf(current) + 1}/{steps.length}
          </span>
        </header>

        {/* ── The final step: the card is the whole screen ──

            Progress moves to the top so nothing sits between the card and the
            middle of the viewport, and the block centres in what is left. On
            every other step the card stays a running preview pinned under the
            header. ── */}
        <StepProgress steps={steps} index={steps.indexOf(current)} className="relative shrink-0" />
      </PinnedTop>

      {current === 'style' ? (
        <StyleStep draft={draft} set={set} action={actionButton} />
      ) : (
        /* The card sat flush against the progress bar, which read as the two
           being one component. pt-3 separated them; pt-7 gives the card room
           to look like the subject of the screen rather than a header
           attachment. */
        <div className="pt-7">
          {isHolding ? (
            <div className="px-5">
              <div className="mx-auto max-w-[184px]">
                <HoldingTile acct={holdingFromDraft(draft)} preview />
              </div>
            </div>
          ) : (
            <PreviewCard draft={draft} />
          )}
        </div>
      )}

      {current === 'institution' && (
        <div className="mt-4">
          <div className="px-5">
            {/* The app's search bar, not a form field with a magnifier laid
                over it. It was the latter, which is why this screen read as
                something to fill in rather than something to search. */}
            <SearchField
              value={draft.name}
              /* Typing IS naming. The grid filters on the same value, so a
                 name that matches an institution surfaces its logo to tap, and
                 one that matches nothing is simply the name - no second field,
                 no "or". Tapping a logo writes its name back into this field,
                 which is what makes the two behaviours one control rather than
                 two sharing a box.

                 A colour already picked survives a rename, deliberately: it
                 was chosen for the card, not for the name on it. */
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => { set({ name: e.target.value }); setTouchedName(true) }}
              placeholder="Search, or type any name"
              ref={nameRef}
              invalid={touchedName && !!nameProblem}
            />
          </div>

          {/* px-5, not px-1. This sits OUTSIDE the field's own px-5 wrapper -
              it is a sibling of that div, not a child - so px-1 put it 4px
              from the screen edge while the field it describes started at 20.
              Aligned to the field's border box rather than its text, which
              starts at 60px behind the search icon; an error indented under
              the icon would read as belonging to the icon. */}
          {touchedName && nameProblem && (
            <p className="text-xs text-red-500 dark:text-red-400 mt-2 px-5">{nameProblem}</p>
          )}

          {/* A filter row instead of four stacked sections. It scrolls
              sideways, so a narrow screen never wraps it into an orphan. */}
          {!draft.name && (
            <Rail className="mt-3 gap-2 px-5 pb-1">
              {FILTERS.map(f => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  aria-pressed={filter === f.value}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-12 font-semibold border
                    press ${
                      filter === f.value
                        ? 'bg-primary/[0.14] border-primary/45 text-primary'
                        : 'bg-white dark:bg-white/[0.05] border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300'
                    }`}
                >
                  {f.label}
                </button>
              ))}
            </Rail>
          )}

          <div className="px-5 mt-4">
            {visiblePresets.length > 0 ? (
              <div className="grid grid-cols-5 gap-x-2 gap-y-3.5">
                {visiblePresets.map(preset => (
                  <BrandTile
                    key={preset.name + preset.group}
                    preset={preset}
                    selected={trimmed === preset.name}
                    onPick={pickPreset}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 px-1">
                No match. Tap Continue to use this name.
              </p>
            )}
          </div>

          {/* Always reachable: the list will never cover every institution,
              and cash, envelopes and joint pots have no institution at all. */}
          {/* The manual-name field used to live here, under an "Or name it
              yourself" heading. It is the field at the top now - see its
              onChange. The error message moved up with it. */}
        </div>
      )}

      {/* ── Step: details ── */}
      {current === 'details' && (
        <div className="px-5 mt-4 space-y-7">
          <div>
            <SectionLabel>Kind of account</SectionLabel>
            {/* A real <select>, because this runs as a PWA on iOS and iOS
                answers a select with its own wheel picker - a scrolling drum
                that lands with a detent, sized and placed by the OS. A grid of
                five tiles is a passable imitation of a control the platform
                will simply hand over if asked.

                appearance-none only strips the default arrow and chrome; the
                native picker still opens, so this is styling the closed state
                rather than replacing the control. The chevron is drawn beside
                it and marked aria-hidden, since the select announces itself.

                text-16, not the 15px the other fields use: below 16px iOS
                zooms the viewport when a form control takes focus, and it does
                not zoom back out.

                The chevron is a flex sibling inside the frame rather than an
                absolute overlay, which is what fieldFrame's row is for - so
                the select simply ends where the chevron begins instead of
                needing a right padding sized to clear it by hand. */}
            <div className={fieldFrame()}>
              <PickSelect
                value={draft.type}
                onChange={e => {
                  const v = e.target.value
                  set({
                    type: v,
                    role: defaultRole(v),
                    // A cash tin has no card network to print.
                    scheme: v === 'cash' ? '' : draft.scheme,
                  })
                }}
                aria-label="Type"
                className="flex-1 min-w-0 bg-transparent outline-none appearance-none cursor-pointer
                  text-16 font-medium text-slate-800 dark:text-white
                  [color-scheme:light] dark:[color-scheme:dark]"
                options={TYPE_OPTIONS.map(t => ({ value: t.value, label: t.label }))}
              />
              <span
                className="shrink-0 pointer-events-none text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </span>
            </div>
          </div>

          {/* What kind of investment - a label and a glyph. Every kind is
              valued the same way: by typing what the provider shows you. */}
          {isInvestment && (
            <div>
              <SectionLabel>Invested in</SectionLabel>
              <Rail className="gap-2 px-5 -mx-5 pb-1">
                {INVESTMENT_KINDS.map(k => (
                  <button
                    key={k.value}
                    type="button"
                    onClick={() => set({ kind: k.value })}
                    aria-pressed={draft.kind === k.value}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-12 font-semibold border
                      press ${
                        draft.kind === k.value
                          ? 'bg-primary/[0.14] border-primary/45 text-primary'
                          : 'bg-white dark:bg-white/[0.05] border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300'
                      }`}
                  >
                    {k.label}
                  </button>
                ))}
              </Rail>
            </div>
          )}

          {/* Counts as: fixed for the kinds whose answer never changes - a card
              is credit, an investment is invested, a loan is owed. */}
          {!isCredit && !isInvestment && !isLoan && (
            <div>
              <SectionLabel>Counts as</SectionLabel>
              <Segmented options={ROLE_OPTIONS} value={draft.role} onChange={(v: string) => set({ role: v })} />
              <p className="text-12 text-slate-500 dark:text-slate-400 mt-2 px-1">
                {ROLE_OPTIONS.find(r => r.value === draft.role)?.hint}
              </p>
            </div>
          )}

          {!isCredit && (
            <div>
              <SectionLabel hint={isLoan ? 'What you still owe on it.' : isInvestment ? 'What it is worth today.' : 'What is in it right now.'}>
                {isLoan ? 'Amount owed' : isInvestment ? 'Value now' : 'Opening balance'}
              </SectionLabel>
              {/* The edit page's field, currency mark and all. This was the
                  frame with a peso absolutely positioned over its left
                  padding - the same control, built twice, looking different
                  on the two screens that ask for a balance. */}
              <MoneyField
                value={draft.startingBal}
                onChange={moneyChangeHandler(v => set({ startingBal: v }), baseDecimals(draft.currency))}
                currency={draft.currency}
              />

              {/* Under the figure it labels. Most accounts never touch this,
                  which is why it is a line of text rather than a field: the
                  ledger's own currency needs no explaining, and the one
                  account held in another does. */}
              <button
                type="button"
                onClick={() => setCurrencyOpen(true)}
                className="mt-3 flex items-center gap-2 px-1 active:opacity-60"
              >
                <span className="text-12 text-slate-400 dark:text-slate-500">Currency</span>
                <span className="text-12 font-semibold text-slate-700 dark:text-slate-200">
                  {symbolOf(draft.currency)} {draft.currency}
                </span>
                <span className="text-12 text-slate-400 dark:text-slate-500 truncate">
                  {currencyOf(draft.currency).name}
                </span>
                <svg className="shrink-0 text-slate-300 dark:text-slate-600" width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="5,2 9,7 5,12" />
                </svg>
              </button>
            </div>
          )}

          {/* What went in, so "Paid in" and the gain are right from the
              first day. Money moved in later is a transfer, added on top. */}
          {isInvestment && (
            <div>
              <SectionLabel hint="Leave it blank if it is the same as the value.">Paid in so far</SectionLabel>
              <MoneyField
                value={draft.investedStart}
                onChange={moneyChangeHandler(v => set({ investedStart: v }), baseDecimals(draft.currency))}
                currency={draft.currency}
              />
            </div>
          )}

          {/* The one piece of the card's style an investment or a loan keeps:
              its colour, on the tile's logo square. The same swatch row the
              style step and Customise card use, house colour first. */}
          {isHolding && (
            <div>
              <SectionLabel>Colour</SectionLabel>
              <ColorRail draft={draft} set={set} />
            </div>
          )}

          {!['cash', 'investment', 'loan'].includes(draft.type) && (
            <div>
              <SectionLabel>Card network</SectionLabel>
              {/* The marks themselves, in a row you swipe - the same control
                  as the colours, for the same reason: five boxed tiles in a
                  3+2 grid left an orphan row, and a box around a logo is a
                  second rectangle competing with the one on the card. */}
              <SchemeRail value={draft.scheme} onChange={(v: string) => set({ scheme: v })} />
            </div>
          )}

          {/* Only worth showing when the brand is unknown: a recognised
              institution takes its own colours, so a swatch here would do
              nothing and look broken. */}
          {/* The colour grid used to be here. It is on the style step now,
              alongside the design gallery, which is where you can actually see
              what a colour does to the card. Asking for it twice in one flow
              was the tell that it was in the wrong place the first time. */}
        </div>
      )}

      {/* ── Step: credit ── */}
      {current === 'credit' && (
        <div className="px-5 mt-4 space-y-6">
          <div>
            <SectionLabel>Credit limit</SectionLabel>
            <MoneyField
              value={draft.creditLimit}
              onChange={moneyChangeHandler(v => set({ creditLimit: v }))}
            />
          </div>

          {/* What the card already owes, if anything. It is the card's first
              entry rather than a balance: see createCard. Blank is a new card. */}
          <div>
            <SectionLabel hint="What the card already owes. Leave it blank for a new card.">Amount owed now</SectionLabel>
            <MoneyField
              value={draft.owedNow}
              onChange={moneyChangeHandler(v => set({ owedNow: v }), baseDecimals(draft.currency))}
              currency={draft.currency}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <SectionLabel hint="Day a new statement starts.">Cutoff day</SectionLabel>
              <input
                inputMode="numeric"
                value={draft.cutoffDay}
                onChange={e => set({ cutoffDay: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                placeholder="e.g. 26"
                className={inputClass()}
              />
            </div>
            <div>
              <SectionLabel hint="Day payment is due.">Due day</SectionLabel>
              <input
                inputMode="numeric"
                value={draft.dueDay}
                onChange={e => set({ dueDay: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                placeholder="e.g. 5"
                className={inputClass()}
              />
            </div>
          </div>

          <div>
            <SectionLabel>Minimum payment</SectionLabel>
            <MoneyField
              value={draft.minPayment}
              onChange={moneyChangeHandler(v => set({ minPayment: v }))}
            />
          </div>

          <p className="text-11 text-slate-500 dark:text-slate-400">
            Spending from the cutoff day goes on the next bill. With no cutoff
            day, the card bills by calendar month.
          </p>
        </div>
      )}

      {/* ── Step: loan ──
          What the lender's statement shows: the monthly payment, the day it
          is due, and how many are left. The rate is optional - left blank,
          it is the one at which those payments clear what is owed. */}
      {current === 'loan' && (
        <div className="px-5 mt-4 space-y-6">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <SectionLabel>Monthly payment</SectionLabel>
              <MoneyField
                value={draft.minPayment === '0' ? '' : draft.minPayment}
                onChange={moneyChangeHandler(v => set({ minPayment: v }), baseDecimals(draft.currency))}
                currency={draft.currency}
              />
            </div>
            <div>
              <SectionLabel>Due day</SectionLabel>
              <input
                inputMode="numeric"
                value={draft.dueDay}
                onChange={e => set({ dueDay: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                placeholder="e.g. 15"
                className={inputClass()}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <SectionLabel>Months left</SectionLabel>
              <input
                inputMode="numeric"
                value={draft.loanMonths}
                onChange={e => set({ loanMonths: e.target.value.replace(/\D/g, '').slice(0, 3) })}
                placeholder="e.g. 48"
                className={inputClass()}
              />
            </div>
            <div>
              <SectionLabel>Interest / mo</SectionLabel>
              <Field
                value={draft.interestRate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ interestRate: e.target.value.replace(/[^0-9.]/g, '') })}
                inputMode="decimal"
                placeholder={loanRate ? rateLabel(loanRate) : 'Optional'}
                right={<span className="text-sm">%</span>}
              />
            </div>
          </div>

          <p className="text-11 text-slate-500 dark:text-slate-400">
            {loanMonthsLeft != null && Number.isFinite(loanMonthsLeft)
              ? `About ${loanMonthsLeft} ${loanMonthsLeft === 1 ? 'payment' : 'payments'} left${loanRate ? ` at ${rateLabel(loanRate)}% a month` : ''}. Each payment you make is split: only the interest counts as spending.`
              : loanMonthsLeft === Infinity
                ? 'That payment does not cover the interest. Check the monthly payment or the rate.'
                : 'Leave the rate blank and it is worked out from the months left.'}
          </p>
        </div>
      )}

      {/* ── The action, in the flow of each step ──

          It has been three things. First a full-width button on an opaque
          blurred bar - a slab bolted to the bottom of the screen, whose
          height had to be kept in step with the navbar by hand, which is
          what clipped it by 4px when I reserved 76px for an 80px navbar.
          Then a fixed pill, which fixed the slab but kept the coupling: a
          fixed element has to be told where the navbar ends, and the page
          had to reserve a matching hole for it.

          Now it is simply the last thing on the page. `mt-auto` pushes it to
          the bottom when the step is short - which is most of them - and
          lets it sit directly under the content when the step is long enough
          to scroll, instead of hovering over it. No z-index, no
          pointer-events dance, no measurement of the navbar: it is laid out
          by the same flow as everything above it, and pb-nav on the root
          keeps the whole page clear of the navbar in one place. ── */}
      {/* pt-4, not pt-6. mt-auto already pushes this to the bottom, so the
          padding was buying separation the empty space above had already
          bought. */}
      {/* Steps one and two: the button is the last thing on a page that
          scrolls, so it belongs at the end of it. mt-auto pushes it down when
          the step is short. The style step does not come through here - it
          renders the same button inside its own centred group, because it is
          the one step that fits on a screen. */}
      {current !== 'style' && (
        <div className="mt-auto flex flex-col items-center gap-2 px-5 pt-4
          pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
          {actionButton}
        </div>
      )}

      <CurrencyPickerSheet
        open={currencyOpen}
        onClose={() => setCurrencyOpen(false)}
        selected={draft.currency}
        onSelect={(code: string) => set({ currency: code })}

        hint="What this account's balance and its transactions are in."
      />
      {/* Before what you set up is thrown away (shared/hooks/useBackGuard.ts). */}
      <DiscardSheet open={leaveGuard.asking} onKeep={leaveGuard.keep} onDiscard={leaveGuard.discard} />
    </div>
  )
}
