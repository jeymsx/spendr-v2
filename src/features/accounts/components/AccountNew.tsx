import { useAccountNew } from '@/features/accounts/hooks/useAccountNew'
import CurrencyPickerSheet from '@/shared/components/CurrencyPickerSheet'
import DiscardSheet from '@/shared/components/DiscardSheet'

import { CreditStep } from './accountNew/CreditStep'
import { DetailsStep } from './accountNew/DetailsStep'
import { InstitutionStep } from './accountNew/InstitutionStep'
import { LoanStep } from './accountNew/LoanStep'
import { NewAccountAction } from './accountNew/NewAccountAction'
import { NewAccountHeader } from './accountNew/NewAccountHeader'
import { PreviewCard } from './CardStyle'
import { HoldingTile, holdingFromDraft } from './HoldingTile'
import { StyleStep, CreatedStep } from './NewCardStyleStep'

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
 *
 * The state and the save live in hooks/useAccountNew.ts, the filters and a
 * loan's terms in lib/newAccountFlow.ts, and each step in ./accountNew.
 */

// ── The live preview ───────────────────────────────────────────────────────────

/**
 * The card face, built from whatever has been filled in so far. Identical
 * material to the Accounts list, because the point is that this IS the card
 * you are about to get, not an illustration of one.
 */
// ── Page ───────────────────────────────────────────────────────────────────────

export default function AccountNew() {
  const {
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
  } = useAccountNew()

  // One button, two homes: see accountNew/NewAccountAction.tsx.
  const actionButton = (
    <NewAccountAction
      last={current === steps[steps.length - 1]}
      saving={saving}
      save={save}
      next={next}
      label={
        current !== 'institution' || draft.preset
          ? 'Continue'
          : bankChosen
            ? `Continue with “${bankChosen}”`
            : 'Continue without a bank'
      }
    />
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
          onAddTransaction={
            isLoan
              ? undefined
              : () =>
                  isInvestment
                    ? navigate('/transfer', { replace: true, state: { prefill: { toAccount: draft.name.trim() } } })
                    : navigate('/expense', { replace: true })
          }
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-[calc(100dvh-5rem)] pb-4">
      <NewAccountHeader step={step} steps={steps} current={current} back={back} />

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
        <InstitutionStep
          draft={draft}
          query={query}
          search={search}
          filter={filter}
          setFilter={setFilter}
          visiblePresets={visiblePresets}
          pickPreset={pickPreset}
        />
      )}

      {/* ── Step: details ── */}
      {current === 'details' && (
        <DetailsStep
          draft={draft}
          set={set}
          isCredit={isCredit}
          isLoan={isLoan}
          isInvestment={isInvestment}
          isHolding={isHolding}
          setCurrencyOpen={setCurrencyOpen}
          setName={setName}
          nameRef={nameRef}
          nameError={touchedName ? nameProblem : null}
          bankTaken={bankTaken}
          parent={parent}
          under={under}
          setUnder={setUnder}
        />
      )}

      {/* ── Step: credit ── */}
      {current === 'credit' && <CreditStep draft={draft} set={set} />}

      {/* ── Step: loan ── */}
      {current === 'loan' && <LoanStep draft={draft} set={set} loanRate={loanRate} loanMonthsLeft={loanMonthsLeft} />}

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
        <div
          className="mt-auto flex flex-col items-center gap-2 px-5 pt-4
          pb-[calc(5rem+env(safe-area-inset-bottom,0px))]"
        >
          {actionButton}
        </div>
      )}

      <CurrencyPickerSheet
        open={currencyOpen}
        onClose={() => setCurrencyOpen(false)}
        selected={draft.currency}
        onSelect={(code: string) => set({ currency: code })}
      />
      {/* Before what you set up is thrown away (shared/hooks/useBackGuard.ts). */}
      <DiscardSheet open={leaveGuard.asking} onKeep={leaveGuard.keep} onDiscard={leaveGuard.discard} />
    </div>
  )
}
