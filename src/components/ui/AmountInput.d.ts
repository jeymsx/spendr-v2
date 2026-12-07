// Temporary: types for AmountInput.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ChangeEventHandler, ComponentPropsWithoutRef, ForwardRefExoticComponent, RefAttributes } from 'react'

export interface AmountInputProps extends Omit<ComponentPropsWithoutRef<'input'>, 'value' | 'onChange' | 'size' | 'color'> {
  /** The digits only. The mark is added for display. */
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  label?: string
  color?: string
  size?: 'hero' | 'page'
  sign?: string
  currency?: string | null
  placeholder?: string
  className?: string
}

declare const AmountInput: ForwardRefExoticComponent<AmountInputProps & RefAttributes<HTMLInputElement>>
export default AmountInput
