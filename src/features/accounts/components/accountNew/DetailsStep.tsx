import { TYPE_OPTIONS, ROLE_OPTIONS, defaultRole } from '@/features/accounts/components/Accounts'
import { ColorRail, SchemeRail } from '@/features/accounts/components/CardStyle'
import { inputClass } from '@/features/accounts/components/Shared'
import { INVESTMENT_KINDS } from '@/features/accounts/lib/accountMeta'
import { currencyOf, symbolOf } from '@/shared/lib/money/currency'
import { baseDecimals } from '@/shared/lib/money/money'
import { moneyChangeHandler } from '@/shared/lib/money/moneyInput'
import Chip from '@/shared/ui/Chip'
import { fieldFrame } from '@/shared/ui/Field'
import MoneyField from '@/shared/ui/MoneyField'
import PickSelect from '@/shared/ui/PickSelect'
import Rail from '@/shared/ui/Rail'
import SectionLabel from '@/shared/ui/SectionLabel'
import Segmented from '@/shared/ui/Segmented'
import Switch from '@/shared/ui/Switch'

import type { NewAccountDraft } from '@/features/accounts/components/NewCardStyleStep'
import type { Account } from '@/types'

export interface DetailsStepProps {
  draft: NewAccountDraft
  set: (patch: Partial<NewAccountDraft>) => void
  isCredit: boolean
  isLoan: boolean
  isInvestment: boolean
  isHolding: boolean
  setCurrencyOpen: (open: boolean) => void
  setName: (name: string) => void
  nameRef: React.RefObject<HTMLInputElement>
  /** Why the name will not do, once there is a reason to say so. */
  nameError: string | null
  /** An account is already called what this bank is. */
  bankTaken: boolean
  /** The account at the same bank this one could go under. */
  parent: Account | null
  under: boolean
  setUnder: (under: boolean) => void
}

/** The new-account flow's details step: name, kind, role, opening figure. Part of ../AccountNew.tsx. */
export function DetailsStep({
  draft,
  set,
  isCredit,
  isLoan,
  isInvestment,
  isHolding,
  setCurrencyOpen,
  setName,
  nameRef,
  nameError,
  bankTaken,
  parent,
  under,
  setUnder,
}: DetailsStepProps) {
  return (
    <div className="px-5 mt-4 space-y-7">
      <div>
        <SectionLabel htmlFor="new-account-name" error={nameError}>
          Account name
        </SectionLabel>
        <input
          id="new-account-name"
          ref={nameRef}
          value={draft.name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Travel Fund or Savings"
          maxLength={40}
          autoComplete="off"
          className={inputClass(!!nameError)}
        />
        {bankTaken && (
          <p className="text-12 text-slate-500 dark:text-slate-400 mt-2 px-1">
            You already have an account called {draft.preset || draft.bank}, so this one needs a name of its own.
          </p>
        )}
      </div>

      {/* One bank app, several pots. Off until asked for: most second
          accounts at a bank are accounts of their own. */}
      {parent && (
        <div>
          <div className="flex items-center justify-between gap-4 px-1">
            <span className="min-w-0 text-14 font-medium text-slate-800 dark:text-white truncate">
              Add under {parent.name}
            </span>
            <Switch on={under} onChange={setUnder} label={`Add under ${parent.name}`} />
          </div>
          <p className="text-12 text-slate-500 dark:text-slate-400 mt-2 px-1">
            {under
              ? `If ${parent.name}’s balance already includes this money, leave the balance at zero and transfer it in.`
              : 'Shows the two together, with one total.'}
          </p>
        </div>
      )}

      <div>
        <SectionLabel>Account type</SectionLabel>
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
          {/* The phone's select has no arrow of its own; the computer's menu draws one. */}
          <span
            className="shrink-0 pointer-events-none text-slate-400 dark:text-slate-500 [html.web_&]:hidden"
            aria-hidden="true"
          >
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
              <Chip key={k.value} on={draft.kind === k.value} onClick={() => set({ kind: k.value })}>
                {k.label}
              </Chip>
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
          <SectionLabel>{isLoan ? 'Amount owed' : isInvestment ? 'Value now' : 'Opening balance'}</SectionLabel>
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
            className="press press-fade mt-3 flex items-center gap-2 px-1 active:opacity-60"
          >
            <span className="text-12 text-slate-400 dark:text-slate-500">Currency</span>
            <span className="text-12 font-semibold text-slate-700 dark:text-slate-200">
              {symbolOf(draft.currency)} {draft.currency}
            </span>
            <span className="text-12 text-slate-400 dark:text-slate-500 truncate">
              {currencyOf(draft.currency).name}
            </span>
            <svg
              className="shrink-0 text-slate-300 dark:text-slate-600"
              width="12"
              height="12"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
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
  )
}
