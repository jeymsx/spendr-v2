import { useCreditAvailMap } from '@/features/accounts/hooks/useCreditAvailMap'
import { accountLabel } from '@/features/accounts/lib/accountBank'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { TYPE_LABEL } from '@/features/accounts/lib/accountMeta'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'
import { fmt } from '@/shared/lib/money/money'
import ListRow from '@/shared/ui/ListRow'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import BrandMark from './BrandMark'
import AccountMenu, { useOpener } from './desktop/AccountMenu'

/* On a computer the picker is a menu under the field that opened it, not a
   sheet in the middle of the window (features/accounts/components/desktop/AccountMenu). The phone never
   draws it. */
import type { Account } from '@/types'

/**
 * The account's own card face, at chip size.
 *
 * This replaced a coloured dot inside a tinted square - a generic swatch that
 * said "this account is blue" and nothing else. Everywhere else in the app an
 * account already HAS a face: the home carousel, the Accounts tab, the
 * transaction filter. Picking one from a list of dots meant recognising a
 * colour you had only ever seen as a card.
 *
 * Same class and the same custom properties as the real thing, `data-design`
 * included, so a card you restyled is the card you see here. The brand mark
 * survives a custom colour by design - accountBrand only overrides the
 * gradient - so a repainted Metrobank card still carries the Metrobank mark.
 *
 * The row keeps the name, the type and the balance. A grid of full card faces
 * was the other option and it is the wrong one for THIS sheet: choosing which
 * account to pay from is a question about balances, and a face big enough to
 * carry one legibly is a face too big to fit eight of on a screen.
 */
/* Exported: the sort sheet draws the same rows as this picker, and used to
   draw them with a coloured dot in a tinted square - the pattern
   AccountSelectRow replaced on the forms. Sorting the accounts and choosing
   one should show you the same list. */
export interface AccountChipProps {
  acct: Partial<Account>
  size?: 'md' | 'sm'
}

export function AccountChip({ acct, size = 'md' }: AccountChipProps) {
  const brand = accountBrand(acct)
  const big = size === 'md'
  return (
    <span
      className={`acct-card shrink-0 flex items-center justify-center text-white ${
        big ? 'w-[46px] h-[32px] rounded-lg' : 'w-[40px] h-[28px] rounded-lg'
      }`}
      style={{ '--card-from': brand.from, '--card-to': brand.to } as React.CSSProperties}
      data-design={normalizeDesign(acct.design)}
      aria-hidden="true"
    >
      <BrandMark mark={brand.mark} size={big ? 15 : 13} className="opacity-95" />
    </span>
  )
}

export interface AccountPickerSheetProps {
  open: boolean
  onClose: () => void
  accounts: Account[]
  selected?: Account | null
  onSelect: (acct: Account) => void
  /** Account ids to leave out: the other side of a transfer. */
  exclude?: Array<number | undefined>
}

export default function AccountPickerSheet({
  open,
  onClose,
  accounts,
  selected,
  onSelect,
  exclude = [],
}: AccountPickerSheetProps) {
  const creditAvailMap = useCreditAvailMap(accounts)
  // The row that opened it, on a computer; null on a phone, and then nothing changes.
  const opener = useOpener(open)
  if (opener === undefined) return null
  if (opener) {
    return (
      <AccountMenu
        open={open}
        anchor={opener}
        onClose={onClose}
        accounts={accounts}
        selected={selected}
        onSelect={onSelect}
        exclude={exclude}
        creditAvailMap={creditAvailMap}
      />
    )
  }

  /* Sheet owns the overlay, the panel, the handle, the scroll lock, Escape,
     the focus trap and the exit animation. Picking closes it the ordinary
     way - the parent sets open to false and Sheet animates out. */
  const pick = (acct: Account) => {
    onSelect(acct)
    onClose()
  }

  // Derive parent/child structure from all accounts (not filtered)
  const parentNames = new Set((accounts || []).filter(a => a.parentName).map(a => a.parentName))
  const selectable = (accounts || []).filter(a => !exclude.includes(a.id))

  const sortByOrder = (arr: Account[]) => [...arr].sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999))

  // Visible parent accounts (selectable parents whose children exist)
  const visibleParents = selectable.filter(a => parentNames.has(a.name))
  const visibleParentSet = new Set(visibleParents.map(a => a.name))
  // Flat: not a parent, and either no parentName or parent is excluded (orphaned child)
  const flatAccts = selectable.filter(
    a => !parentNames.has(a.name) && (!a.parentName || !visibleParentSet.has(a.parentName)),
  )
  // Single globally-ordered top-level list — respects sort_order across parents + flat
  const topLevelItems = sortByOrder([...visibleParents, ...flatAccts])

  return (
    /* 52dvh, down from 78.

       78 was chosen to fit a whole seven-account list without scrolling.
       That turned out to be the wrong goal: at nine accounts it fills the
       screen with near-identical rows, and a wall of them is harder to read
       than a short list you flick - you are picking one account, not auditing
       them.

       Measured at 390x844: rows are 60px with 42px of handle above, so 52dvh
       (439px) shows six whole rows and half of the seventh. The half row is
       the point - it says "more below" without a scrollbar, and the sheet
       opens at the top either way, since nothing here scrolls to the current
       selection. dvh scales with the screen where a pixel height would not.

       No title: the sheet opens from a row that already says Account, From or
       To, and every line in it is an account. ariaLabel names it for a screen
       reader without spending a line of the panel on it. */
    <Sheet open={open} onClose={onClose} z={130} maxHeight="52dvh" ariaLabel="Select account">
      <SheetList>
        {topLevelItems.map(item => (
          <div key={item.id}>
            <AccountRow acct={item} selected={selected} creditAvailMap={creditAvailMap} onPick={pick} />
            {parentNames.has(item.name) &&
              sortByOrder(selectable.filter(a => a.parentName === item.name)).map(acct => (
                <AccountRow
                  key={acct.id}
                  acct={acct}
                  child
                  selected={selected}
                  creditAvailMap={creditAvailMap}
                  onPick={pick}
                />
              ))}
          </div>
        ))}
      </SheetList>
    </Sheet>
  )
}

// ── One account ──────────────────────────────────────────────────────────────

interface AccountRowProps {
  acct: Account
  /** Under its parent, a step in. */
  child?: boolean
  selected?: Account | null
  creditAvailMap?: Record<string, number>
  onPick: (acct: Account) => void
}

function AccountRow({ acct, child = false, selected, creditAvailMap, onPick }: AccountRowProps) {
  const isCredit = acct.type === 'credit'
  const face = <AccountChip acct={acct} size="sm" />
  return (
    <ListRow
      onClick={() => onPick(acct)}
      picked={selected?.id === acct.id}
      /* A child is led by a dot, which carries the hierarchy, and keeps its own
         card face: a sub-account of "Maya" is exactly where a name alone is
         ambiguous. */
      tile={
        child ? (
          <span className="flex items-center gap-3">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-white/20" aria-hidden="true" />
            {face}
          </span>
        ) : (
          face
        )
      }
      title={accountLabel(acct)}
      cut="middle"
      sub={TYPE_LABEL[acct.type] ?? acct.type}
      value={fmt(isCredit ? (creditAvailMap?.[acct.name] ?? 0) : acct.balance, acct.currency)}
      note={isCredit ? 'available' : 'balance'}
    />
  )
}

export interface AccountChoiceProps {
  acct?: Account | null
  /** What it is for: "Paying from", "Landing in". */
  label: string
  onClick: () => void
}

/**
 * The account some money leaves or lands in, on a sheet where that is the one
 * thing left to choose: it opens <AccountPickerSheet>. In a form, among
 * fields, it is AccountSelectRow.
 *
 * Five sheets had this same row typed out: paying a card, a loan or a person,
 * moving what a budget had left, and a refund.
 */
export function AccountChoice({ acct, label, onClick }: AccountChoiceProps) {
  return (
    <SheetList className="mb-2">
      <ListRow
        onClick={onClick}
        aria-label={`${label}: ${accountLabel(acct) || 'choose an account'}`}
        tile={
          acct ? (
            <AccountChip acct={acct} size="sm" />
          ) : (
            <span className="w-10 h-7 rounded-lg border border-dashed border-slate-300 dark:border-white/20" />
          )
        }
        title={accountLabel(acct) || 'Choose an account'}
        cut="middle"
        sub={label}
        value={acct && acct.type !== 'credit' ? fmt(acct.balance ?? 0, acct.currency) : undefined}
        valueTone="quiet"
        opens
      />
    </SheetList>
  )
}
