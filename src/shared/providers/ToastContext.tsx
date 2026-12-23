import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

import { IconTick, IconWarning, IconX } from '@/shared/components/Icons'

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

/** What useToast() hands out. */
export interface ToastValue {
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | (string & {}), options?: ToastOptions) => void
  dismiss: () => void
}

/** The toast on the bar, and whether it is on its way out. */
interface ToastState {
  message: string
  type: string
  id: number
  actionLabel: string | null
  leaving?: boolean
}

const ToastContext = createContext<ToastValue | null>(null)

/**
 * Somewhere else to show toasts: the desktop registers one (src/app/desktop
 * WebToaster), so a toast there is a stacked card in the bottom corner
 * rather than the phone's bar over its tab bar. Every caller keeps calling
 * showToast() and never knows which it got.
 */
let presenter: ToastPresenter | null = null

/**
 * @returns stop using it
 */
export function setToastPresenter(p: ToastPresenter): () => void {
  presenter = p
  return () => {
    if (presenter === p) presenter = null
  }
}

/* Icons, not glyphs. These were the characters U+2713, U+26A0 and U+2715
   with `font-bold` on them - a text tick rendered by whatever font the OS
   picked, next to a toast whose every other element is drawn. font-bold also
   did nothing an SVG can use; the weight now comes from the icon's stroke. */
const VARIANTS: Record<string, { Icon: typeof IconTick; iconClass: string } | undefined> = {
  success: { Icon: IconTick, iconClass: 'text-emerald-400 dark:text-emerald-500' },
  warning: { Icon: IconWarning, iconClass: 'text-amber-400 dark:text-amber-500' },
  error: { Icon: IconX, iconClass: 'text-red-400 dark:text-red-500' },
}

/**
 * The phone's toast: one bar over the tab bar.
 *
 * A toast that is going keeps its words and its icon until it has faded -
 * they used to vanish at once, leaving a shrunken dark pill with a tick in it
 * for the length of the fade. One that replaces another does not snap: the
 * new words come in over a short blur (index.css `.toast-swap`), keyed by the
 * toast, while the bar itself stays put.
 */
interface GlobalToastProps {
  toast: ToastState | null
  onAction: () => void
  /** A finger on it, or the focus in it: its time stops while it is held. */
  onHold: (held: boolean) => void
}

function GlobalToast({ toast, onAction, onHold }: GlobalToastProps) {
  const v = VARIANTS[toast?.type ?? 'success']
  const shown = !!toast && !toast.leaving
  const hasAction = shown && !!toast?.actionLabel

  return (
    <div
      className={`toast-host fixed bottom-28 inset-x-0 z-[650] flex justify-center px-6
        transition-[opacity,translate] duration-slow ease-[var(--ease-out)]
        ${shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 motion-reduce:translate-y-0'}
        ${hasAction ? '' : 'pointer-events-none'}`}
      onPointerEnter={() => onHold(true)}
      onPointerLeave={() => onHold(false)}
      onPointerUp={e => e.pointerType !== 'mouse' && onHold(false)}
      onPointerCancel={() => onHold(false)}
      onFocus={() => onHold(true)}
      onBlur={() => onHold(false)}
    >
      <div
        key={toast?.id ?? 0}
        className="toast-swap flex items-center gap-2.5 px-5 py-3 rounded-2xl max-w-full
        bg-slate-900 dark:bg-white
        shadow-[0_8px_32px_rgba(0,0,0,0.28)]"
      >
        {v && (
          <span className={`${v.iconClass} shrink-0`}>
            <v.Icon size={16} />
          </span>
        )}
        {/* A live region, always there, so a screen reader says what just
            happened - "Filed under Food", "Moved to Recently deleted" - as
            it happens, the way it is seen. It was silent. */}
        <p role="status" className="text-sm font-semibold text-white dark:text-slate-900 break-words leading-snug">
          {toast?.message}
        </p>
        {toast?.actionLabel && (
          <button
            onClick={onAction}
            tabIndex={hasAction ? 0 : -1}
            className="shrink-0 ml-1 px-3 py-1 -my-1 rounded-xl text-sm font-bold
              text-primary bg-white/[0.12] dark:bg-slate-900/[0.08]
              press press-chip"
          >
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>
  )
}

export interface ToastProviderProps {
  children?: React.ReactNode
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toast, setToast] = useState<ToastState | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /* What it has left. A toast's time is for reading it, so it only runs while
     it can be read: not with a finger on it, and not while the app is behind
     another one, which is where an Undo used to run out unseen. */
  const left = useRef({ ms: 0, since: 0 })
  // Held in a ref, not in state, so firing it can't be stale after a re-render.
  const actionRef = useRef<(() => void) | null>(null)

  const pause = useCallback(() => {
    if (!timerRef.current) return
    clearTimeout(timerRef.current)
    timerRef.current = null
    left.current.ms -= Date.now() - left.current.since
  }, [])

  const run = useCallback(() => {
    if (timerRef.current || left.current.ms <= 0 || document.hidden) return
    left.current.since = Date.now()
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      left.current.ms = 0
      // Going, not gone: it fades with its words still in it.
      setToast(t => (t ? { ...t, leaving: true } : t))
      actionRef.current = null
    }, left.current.ms)
  }, [])

  const hold = useCallback((held: boolean) => (held ? pause() : run()), [pause, run])
  useEffect(() => {
    const seen = () => hold(document.hidden)
    document.addEventListener('visibilitychange', seen)
    return () => document.removeEventListener('visibilitychange', seen)
  }, [hold])

  /**
   * @param message
   * @param type     'success' | 'warning' | 'error'
   * @param options  { actionLabel, onAction, duration } — an actionable toast
   *                 becomes clickable and stays up longer.
   *                 { ifIdle } — news that can wait: dropped rather than shown
   *                 over a toast with a button on it, whose Undo would go
   *                 with it. There is one slot, and the button is the one
   *                 that cannot be got back.
   */
  const showToast = useCallback(
    (message: string, type: string = 'success', options: ToastOptions = {}) => {
      const { actionLabel = null, onAction = null, duration, ifIdle = false } = options
      /* Stacked, nothing is pushed out by what comes after it - so news that
       can wait (ifIdle) is simply shown too. */
      if (presenter) {
        presenter.show({ message, type, actionLabel, onAction, duration })
        return
      }
      if (ifIdle && actionRef.current) return
      pause()

      const id = Date.now()
      actionRef.current = onAction
      setToast({ message, type, id, actionLabel })

      const ms = duration ?? (actionLabel ? 6000 : type === 'error' ? 4000 : 2500)
      left.current = { ms, since: 0 }
      run()
    },
    [pause, run],
  )

  const dismiss = useCallback(() => {
    presenter?.dismiss()
    pause()
    left.current.ms = 0
    actionRef.current = null
    setToast(t => (t ? { ...t, leaving: true } : t))
  }, [pause])

  // Clear before running, so a double-tapped action can only fire once.
  const runAction = useCallback(() => {
    const fn = actionRef.current
    actionRef.current = null
    dismiss()
    if (fn) fn()
  }, [dismiss])

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <GlobalToast toast={toast} onAction={runAction} onHold={hold} />
    </ToastContext.Provider>
  )
}

/* Every caller sits inside ToastProvider (main.tsx mounts it at the root)
   and reads it without a check. */
export function useToast(): ToastValue {
  return useContext(ToastContext)!
}
