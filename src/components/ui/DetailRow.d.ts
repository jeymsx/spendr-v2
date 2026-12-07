// Temporary: types for DetailRow.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ReactNode } from 'react'

export interface DetailRowProps {
  label: ReactNode
  value: ReactNode
  /** A second, smaller line under the value. */
  sub?: ReactNode
  /** A colour swatch before the value. */
  dot?: string | null
  /** Text classes for the value. */
  tone?: string
  isLast?: boolean
  padded?: boolean
  wrap?: boolean
  className?: string
}

export default function DetailRow(props: DetailRowProps): ReactNode
