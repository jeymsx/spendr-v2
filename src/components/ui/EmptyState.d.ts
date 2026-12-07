// Temporary: types for EmptyState.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ReactNode } from 'react'

export interface EmptyStateProps {
  /** A glass picture, by name. */
  art?: string | null
  hue?: string | null
  icon?: ReactNode
  title: ReactNode
  body?: ReactNode
  action?: ReactNode
  tone?: 'calm' | 'good'
  size?: 'sm' | 'md'
  className?: string
}

export default function EmptyState(props: EmptyStateProps): ReactNode

export function EmptyArt(props: { name: string, hue?: string | null, size?: number }): ReactNode
