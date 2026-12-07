// Temporary: types for ToastContext.jsx until it is converted; delete this file when it is.
// TypeScript reads a sibling .d.ts before the .jsx, and Vite never sees it.
import type { ReactNode } from 'react'

export interface ToastPresenter {
  show: (t: {
    message: string
    type: string
    actionLabel: string | null
    onAction: (() => void) | null
    duration?: number
  }) => void
  dismiss: () => void
}

export interface ToastOptions {
  actionLabel?: string | null
  onAction?: (() => void) | null
  duration?: number
  /** News that can wait: dropped rather than shown over a toast with a button on it. */
  ifIdle?: boolean
}

export interface ToastValue {
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | (string & {}), options?: ToastOptions) => void
  dismiss: () => void
}

export function setToastPresenter(p: ToastPresenter): () => void

export function ToastProvider(props: { children?: ReactNode }): ReactNode

export function useToast(): ToastValue
