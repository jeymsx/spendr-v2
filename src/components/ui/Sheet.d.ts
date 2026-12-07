// Temporary: types for Sheet.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ReactNode, RefObject } from 'react'

export interface SheetProps {
  open: boolean
  onClose: () => void
  /** Heading text. Also the sheet's accessible name, via aria-labelledby. */
  title?: ReactNode
  /** A control on the title's right. */
  titleAction?: ReactNode
  /** When there is no visible title, names the dialog for screen readers. */
  ariaLabel?: string | null
  /** Pinned under the body. */
  footer?: ReactNode
  handle?: boolean
  dismissible?: boolean
  /** true, false, or 'typed' to work it out from what was typed. */
  unsaved?: boolean | 'typed'
  onBack?: (() => void) | null
  z?: number
  scrim?: number
  initialFocus?: RefObject<HTMLElement | null> | null
  maxHeight?: string | null
  surface?: string
  className?: string
  bodyClassName?: string
  children?: ReactNode
}

export default function Sheet(props: SheetProps): ReactNode

export interface DiscardSheetProps {
  open: boolean
  onKeep: () => void
  onDiscard: () => void
  z?: number
}

export function DiscardSheet(props: DiscardSheetProps): ReactNode
