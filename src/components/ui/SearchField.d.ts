// Temporary: types for SearchField.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ChangeEventHandler, ComponentPropsWithoutRef, ForwardRefExoticComponent, RefAttributes } from 'react'

export interface SearchFieldProps extends Omit<ComponentPropsWithoutRef<'input'>, 'value' | 'onChange'> {
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  /** Show a clear button, and call this when it is pressed. */
  onClear?: (() => void) | null
  placeholder?: string
  invalid?: boolean
  tone?: 'default' | 'onDark'
  className?: string
}

declare const SearchField: ForwardRefExoticComponent<SearchFieldProps & RefAttributes<HTMLInputElement>>
export default SearchField
