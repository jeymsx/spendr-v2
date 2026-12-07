// Temporary: types for AccountMenu.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ReactNode } from 'react'
import type { Account } from '../../types'

export interface AccountMenuProps {
  open: boolean
  anchor: HTMLElement
  onClose: () => void
  accounts: Account[]
  selected?: Partial<Account> | null
  onSelect: (acct: Account) => void
  exclude?: ReadonlyArray<string | number | undefined>
  creditAvailMap?: Record<string, number>
}

export default function AccountMenu(props: AccountMenuProps): ReactNode

export function pickerItems(
  accounts: Account[] | null | undefined,
  exclude: ReadonlyArray<string | number | undefined>,
): Array<{ acct: Account, children: Account[] }>

export function useOpener(open: boolean): HTMLElement | null | undefined
