import { useLayoutEffect, useState } from 'react'

import { AccountChip } from '@/features/accounts/components/AccountPickerSheet'
import { accountLabel } from '@/features/accounts/lib/accountBank'
import { TYPE_LABEL } from '@/features/accounts/lib/accountMeta'
import { fmt } from '@/shared/lib/money/money'
import { ICheck } from '@/shared/ui/desktop/Icons'
import Popover from '@/shared/ui/desktop/Popover'

import type { Account } from '@/types'

/**
 * Picking an account on a computer: a menu dropping from the field that
 * opened it, as every other choice on the desktop is (PickSelect, the date
 * fields), rather than the phone's sheet in the middle of the window
 * (features/accounts/components/AccountPickerSheet, which hands over to this on a computer).
 *
 * The same list as the sheet's: each account's card face, its name and
 * kind, what it holds (what is available, on a card), parents with their
 * sub-accounts under them, in the order you gave them. The one in use is
 * ticked, and has the focus as it opens; the arrows, Home and End move,
 * Enter picks, Escape closes.
 *
 * Its callers open it with a flag, not from a trigger of their own, so the
 * field it drops from is the one last pressed (useOpener).
 */
export interface AccountMenuProps {
  open: boolean
  anchor: HTMLElement
  onClose: () => void
  accounts: Account[]
  selected?: Account | null
  onSelect: (acct: Account) => void
  exclude?: Array<string | number | undefined>
  creditAvailMap: Record<string, number> | undefined
}

export default function AccountMenu({
  open,
  anchor,
  onClose,
  accounts,
  selected,
  onSelect,
  exclude = [],
  creditAvailMap,
}: AccountMenuProps) {
  const items = pickerItems(accounts, exclude)
  const width = Math.round(Math.min(560, Math.max(320, anchor.getBoundingClientRect().width)))
  return (
    <Popover
      role="menu"
      anchor={anchor}
      open={open}
      onOpenChange={v => {
        if (!v) onClose()
      }}
      width={width}
      label="Select account"
    >
      <div className="max-h-[min(420px,60vh)] overflow-y-auto overscroll-contain flex flex-col gap-0.5">
        {items.map(({ acct, children }) => (
          <div key={acct.id} className="flex flex-col gap-0.5">
            <Item
              acct={acct}
              selected={selected}
              creditAvailMap={creditAvailMap}
              onPick={a => {
                onSelect(a)
                onClose()
              }}
            />
            {children.map(c => (
              <Item
                key={c.id}
                child
                acct={c}
                selected={selected}
                creditAvailMap={creditAvailMap}
                onPick={a => {
                  onSelect(a)
                  onClose()
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </Popover>
  )
}

interface ItemProps {
  acct: Account
  selected?: Account | null
  creditAvailMap: Record<string, number> | undefined
  onPick: (a: Account) => void
  child?: boolean
}

function Item({ acct, selected, creditAvailMap, onPick, child = false }: ItemProps) {
  const credit = acct.type === 'credit'
  const on = selected?.id === acct.id
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={on}
      className={`d-acct-item${child ? ' is-child' : ''}`}
      onClick={() => onPick(acct)}
    >
      <AccountChip acct={acct} size={child ? 'sm' : 'md'} />
      <span className="flex-1 min-w-0">
        <span className="d-acct-name truncate">{accountLabel(acct)}</span>
        <span className="d-acct-sub truncate">{TYPE_LABEL[acct.type] ?? acct.type}</span>
      </span>
      <span className="shrink-0">
        <span className="d-acct-bal">
          {fmt(credit ? (creditAvailMap?.[acct.name] ?? 0) : acct.balance, acct.currency)}
        </span>
        <span className="d-acct-sub text-right">{credit ? 'available' : 'balance'}</span>
      </span>
      <span className="w-4 shrink-0 text-[var(--d-accent)]" aria-hidden="true">
        {on && <ICheck size={16} />}
      </span>
    </button>
  )
}

/**
 * The accounts to list, in order: each top-level account (a parent, or one
 * with none) with its sub-accounts under it - the sheet's own grouping
 * (features/accounts/components/AccountPickerSheet).
 */
export function pickerItems(accounts: Account[] | null | undefined, exclude: Array<string | number | undefined>) {
  const all = accounts ?? []
  const parentNames = new Set(all.filter(a => a.parentName).map(a => a.parentName))
  const selectable = all.filter(a => !exclude.includes(a.id))
  const byOrder = (arr: Account[]) => [...arr].sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999))
  const parents = selectable.filter(a => parentNames.has(a.name))
  const parentSet = new Set(parents.map(a => a.name))
  const flat = selectable.filter(a => !parentNames.has(a.name) && (!a.parentName || !parentSet.has(a.parentName)))
  return byOrder([...parents, ...flat]).map(acct => ({
    acct,
    children: parentNames.has(acct.name) ? byOrder(selectable.filter(a => a.parentName === acct.name)) : [],
  }))
}

/* The element last pressed, so a picker opened by a flag knows where to drop
   from. A press is a pointer's; a key's is whatever has the focus. */
let pressed: Element | null = null
let pressedAt = 0
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    e => {
      pressed = e.target as Element
      pressedAt = performance.now()
    },
    true,
  )
}

/**
 * On a computer, the control that opened a picker as `open` turns true -
 * the button last pressed, or the focused one when it was opened by key.
 * Null on a phone, and null when there is none to drop from, so the caller
 * keeps its sheet. Undefined for the moment between `open` turning true and
 * the opener being found - before the first paint - when the caller draws
 * nothing, so its sheet never starts to open in the menu's place.
 */
export function useOpener(open: boolean): HTMLElement | null | undefined {
  const [desktop] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('web'),
  )
  const [seen, setSeen] = useState<{ open: boolean; el: HTMLElement | null }>({ open: false, el: null })
  useLayoutEffect(() => {
    if (!desktop) return
    /* Kept as it closes, so the menu closes where it opened. Set in a layout
       effect, before the browser paints: the press it reads has happened,
       and nothing of the sheet is drawn in between. */
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!open) {
      setSeen(s => (s.open ? { open: false, el: s.el } : s))
      /* eslint-enable react-hooks/set-state-in-effect */
      return
    }
    const recent = pressed && performance.now() - pressedAt < 1500 ? pressed : null
    const from: Element | null = recent ?? document.activeElement
    const el = from?.closest?.<HTMLElement>('button, [role="button"], a') ?? null
    setSeen({ open: true, el: el && el.isConnected ? el : null })
  }, [desktop, open])
  if (!desktop) return null
  if (open && !seen.open) return undefined
  return seen.el
}
