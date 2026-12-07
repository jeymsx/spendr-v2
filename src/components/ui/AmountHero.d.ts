// Temporary: types for AmountHero.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ReactNode } from 'react'

export interface AmountHeroProps {
  /** Already signed and formatted. */
  children?: ReactNode
  color?: string
  /** A quieter line under the figure. */
  sub?: ReactNode
  className?: string
}

export default function AmountHero(props: AmountHeroProps): ReactNode
