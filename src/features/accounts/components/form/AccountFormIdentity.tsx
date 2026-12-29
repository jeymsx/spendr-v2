import { ColorRail, PreviewCard, SchemeRail } from '@/features/accounts/components/CardStyle'
import { HoldingTile } from '@/features/accounts/components/HoldingTile'
import { inputClass } from '@/features/accounts/components/Shared'
import {
  TYPE_LABEL,
  TYPE_OPTIONS,
  defaultRole,
  INVESTMENT_KINDS,
  ROLE_OPTIONS,
} from '@/features/accounts/lib/accountMeta'
import { onDesktop } from '@/features/accounts/lib/accountRow'
import { IconCard } from '@/shared/components/Icons'
import Button from '@/shared/ui/Button'
import Chip from '@/shared/ui/Chip'
import { cx } from '@/shared/ui/cx'
import { fieldFrame } from '@/shared/ui/Field'
import Rail from '@/shared/ui/Rail'
import RowChevron from '@/shared/ui/RowChevron'
import SectionLabel from '@/shared/ui/SectionLabel'
import Segmented from '@/shared/ui/Segmented'

import type { CardStyleDraft, CardStylePatch } from '@/features/accounts/components/CardStyleSheet'
import type { Account } from '@/types'

export interface AccountFormIdentityProps {
  isInvestmentType: boolean
  isLoanType: boolean
  account?: Account | null
  name: string
  bank: string
  setBankOpen: (open: boolean) => void
  type: string
  kind: string
  color: string
  customColor: boolean
  presetColor: string | null
  currency: string
  isEdit: boolean
  balanceFromField: (s: string) => number
  startingBal: string
  draft: CardStyleDraft
  setDraft: (patch: CardStylePatch) => void
  setStyleOpen: (open: boolean) => void
  setName: (v: string) => void
  setNameError: (v: false | 'required' | 'taken') => void
  nameError: false | 'required' | 'taken'
  setType: (v: string) => void
  setRole: (v: string) => void
  scheme: string
  setScheme: (v: string) => void
  setKind: (v: string) => void
  role: string
  isParentItself: boolean
  potentialParents: Account[]
  setParentName: (v: string | null) => void
  parentName: string | null
}

/** The top of the account form: the card, name, type, network, kind, role and parent. Part of ../AccountForm.tsx. */
export default function AccountFormIdentity({
  isInvestmentType,
  isLoanType,
  account,
  name,
  bank,
  setBankOpen,
  type,
  kind,
  color,
  customColor,
  presetColor,
  currency,
  isEdit,
  balanceFromField,
  startingBal,
  draft,
  setDraft,
  setStyleOpen,
  setName,
  setNameError,
  nameError,
  setType,
  setRole,
  scheme,
  setScheme,
  setKind,
  role,
  isParentItself,
  potentialParents,
  setParentName,
  parentName,
}: AccountFormIdentityProps) {
  return (
    <>
      {/* The card, lying flat, at the top.

          This screen used to open on a text input, which is a strange
          way to start editing something whose whole point is that it
          looks like a card. It is the same face the create flow shows
          while you fill it in, and it updates on every keystroke and
          every tap below.

          Flat rather than upright because this is a preview, not a
          choice - the card only stands up in Customise card, where the
          thing being chosen IS how it looks. */}
      {/* An investment or a loan is not drawn as a card, so it has no
          card to design: its tile, and the one thing of the card's
          style it keeps - the colour on its logo square. */}
      {isInvestmentType || isLoanType ? (
        <div className="pt-1 pb-1">
          <div className="mx-auto max-w-[184px]">
            <HoldingTile
              acct={{
                ...(account ?? {}),
                name,
                bank,
                type,
                kind,
                color,
                customColor,
                presetColor,
                currency,
                balance: isEdit ? account?.balance : balanceFromField(startingBal),
              }}
              preview
            />
          </div>
          <div className="mt-4">
            <SectionLabel>Colour</SectionLabel>
            <ColorRail draft={draft} set={setDraft} />
          </div>
        </div>
      ) : (
        <div className="pt-1 pb-1">
          <PreviewCard draft={draft} large />

          {/* One button rather than a design row inline. The gallery is
            six full card faces and a colour row; opening it in place
            would push every field on this page below the fold. */}
          <div className="mt-4 flex justify-center">
            <Button size="sm" variant="tint" className="px-4" onClick={() => setStyleOpen(true)}>
              <IconCard size={14} />
              Customise card
            </Button>
          </div>
        </div>
      )}

      {/* Name */}
      <div>
        <SectionLabel
          error={
            nameError && (nameError === 'taken' ? 'You already have an account with this name' : 'Name is required')
          }
        >
          Account name
        </SectionLabel>
        <input
          value={name}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            setName(e.target.value)
            setNameError(false)
          }}
          placeholder="e.g. BDO Savings"
          maxLength={40}
          className={inputClass(nameError !== false)}
        />
      </div>

      {/* The logo and the colours come from here, not from the name, so the
          name can be anything. Cash is at no bank. */}
      {(type !== 'cash' || bank) && (
        <div>
          <SectionLabel>Bank</SectionLabel>
          <button
            type="button"
            onClick={() => setBankOpen(true)}
            aria-label={`Bank: ${bank || 'none'}`}
            className={cx(fieldFrame(), 'press w-full')}
          >
            <span
              className={cx(
                'min-w-0 flex-1 truncate text-left text-sm font-medium',
                bank ? 'text-slate-800 dark:text-white' : 'text-slate-400 dark:text-slate-500',
              )}
            >
              {bank || 'None'}
            </span>
            <RowChevron />
          </button>
        </div>
      )}

      {/* Type */}
      <div>
        <SectionLabel>Account type</SectionLabel>
        {isEdit ? (
          <p
            className="h-[48px] flex items-center px-4 rounded-2xl text-sm font-medium text-slate-700 dark:text-slate-300
            bg-slate-50 dark:bg-white/[0.04] border border-edge dark:border-white/[0.09]"
          >
            {TYPE_LABEL[type]}
            <span className="ml-2 text-xs text-slate-400 dark:text-slate-500 font-normal">(cannot change)</span>
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {/* Not investments or loans on desktop yet: its Accounts
                page has no section for them, so one made there would
                vanish from the list it was made on. */}
            {TYPE_OPTIONS.filter(o => !(onDesktop() && (o.value === 'investment' || o.value === 'loan'))).map(o => (
              <Chip
                on={type === o.value}
                key={o.value}
                onClick={() => {
                  setType(o.value)
                  setRole(defaultRole(o.value))
                }}
              >
                {o.shortLabel}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {/* Card network — what the plastic actually carries. Cash has no
          network; everything else can, since PH e-wallets issue Visa and
          Mastercard debit too. Stored unindexed, so no migration.

          The marks themselves, not their names in chips: the mark IS
          the name on a real card, and it is what you look at to check
          which network yours is on. Same control as the create flow. */}
      {!['cash', 'investment', 'loan'].includes(type) && (
        <div>
          <SectionLabel>Card network</SectionLabel>
          <SchemeRail value={scheme} onChange={(v: string) => setScheme(v)} />
        </div>
      )}

      {/* What kind of investment. A label and a glyph, nothing more -
          every kind is valued the same way, by typing what the
          provider shows you. */}
      {isInvestmentType && (
        <div>
          <SectionLabel>Invested in</SectionLabel>
          <Rail className="items-center gap-2 px-5 -mx-5 py-0.5">
            {INVESTMENT_KINDS.map(k => (
              <Chip on={kind === k.value} key={k.value} onClick={() => setKind(k.value)}>
                {k.label}
              </Chip>
            ))}
          </Rail>
        </div>
      )}

      {/* Counts as — hidden for credit, and for the two kinds whose
          answer is fixed: an investment is invested, a loan is owed. */}
      {!['credit', 'investment', 'loan'].includes(type) && (
        <div>
          <SectionLabel>Counts as</SectionLabel>
          {/* The create flow's control, not a second one.

              This was a pair of filled buttons with a wallet and a bank
              icon; the create flow asks the same question with a
              segmented track two taps earlier. Same question, same
              control - and the hint is now the chosen answer's own
              line rather than a sentence about the home screen, which
              is what the other form already said. */}
          <Segmented options={ROLE_OPTIONS} value={role} onChange={setRole} />
          <p className="text-12 text-slate-500 dark:text-slate-400 mt-2 px-1">
            {ROLE_OPTIONS.find(r => r.value === role)?.hint}
          </p>
        </div>
      )}

      {/* No colour row here.

          It was one, briefly, and it was the same control that sits in
          Customise card two taps away - so the page asked about the
          card's appearance in two places and left the reader to work
          out whether they were the same setting. Appearance lives
          behind the one button, next to the design it belongs with;
          this page is the account's facts. */}

      {/* Group under parent */}
      {!['credit', 'loan', 'investment'].includes(type) && !isParentItself && potentialParents.length > 0 && (
        <div>
          <SectionLabel>Group under</SectionLabel>
          {/* One line that scrolls, not a wrapping block.

              Wrapped, this grew a row for every account you own and
              pushed the rest of the form down by however many that
              happens to be - the one field on the page whose height
              depended on your data. It scrolls now, like the network
              row above it, and None stays pinned at the left margin
              where the default belongs. */}
          {/* No snapping. snap-start on the first chip made the
              browser align it to the scrollport's edge on load, which
              ate the 20px of padding and left None flush against the
              screen, 20px left of its own label. Chips are not pages;
              there is nothing here worth snapping to. */}
          <Rail className="items-center gap-2 px-5 -mx-5 py-0.5">
            <Chip on={parentName === null} onClick={() => setParentName(null)}>
              None
            </Chip>
            {potentialParents.map(acct => (
              <Chip on={parentName === acct.name} key={acct.id} onClick={() => setParentName(acct.name)}>
                {acct.name}
              </Chip>
            ))}
          </Rail>
        </div>
      )}
    </>
  )
}
