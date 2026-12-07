/**
 * Types for the modules Settings and setup use that are still JavaScript.
 *
 * A JavaScript module's types are inferred, and for a component or a context
 * the inference is unusable from TypeScript: a prop with no default reads as
 * required, a prop defaulting to `null` reads as "only ever null", and a
 * `createContext(null)` reads as a context that only ever holds null. So each
 * one is given here the shape its callers in this slice use.
 *
 * Every type here hands back the module's OWN type as soon as that module is
 * TypeScript - `Healed` only falls back to the shape below while the inferred
 * type is one of those unusable ones. So nothing needs undoing when they are
 * converted: the casts that use these become casts of a thing to its own type,
 * and are then safe to delete.
 *
 * Types only. Every import is `import type`, so this file is erased from the
 * build and changes nothing about which module loads which.
 */
import type { User } from '@supabase/supabase-js'
import type { Transition } from 'motion/react'
import type { useAuth } from '../../context/AuthContext'
import type { useTheme } from '../../context/ThemeContext'
import type { useToast } from '../../context/ToastContext'
import type { useSyncManager } from '../../components/SyncManager'
import type { SPRING, EXIT } from '../recap/theme'

type IsAny<T> = 0 extends 1 & T ? true : false

/** Whether any of a component's props was inferred as `any` - a JavaScript
 *  prop with no default. A TypeScript component has none (no-explicit-any). */
type HasAnyProp<P> = true extends { [K in keyof P]-?: IsAny<P[K]> }[keyof P] ? true : false

/** A JavaScript `forwardRef` component: its only inferred props are the ref's. */
type OnlyRef<P> = [Exclude<keyof P, 'ref' | 'key'>] extends [never] ? true : false

/** A JavaScript-inferred value: `never` (after a context hook's guard), `null`
 *  (a bare `createContext(null)`), or `any`. */
type Unusable<T> = [T] extends [never] ? true : [T] extends [null] ? true : IsAny<T>

/** A hook's result: its own once its module is TypeScript, `Shape` until then. */
export type Healed<T, Shape> = Unusable<T> extends true ? Shape : T

/** A component: its own type once it is TypeScript, `Props` until then. */
export type Typed<C, Props> = C extends React.ComponentType<infer P>
  ? (HasAnyProp<P> extends true ? React.ComponentType<Props> : OnlyRef<P> extends true ? React.ComponentType<Props> : C)
  : React.ComponentType<Props>

/** A plain value: its own type when it already fits `Want`, `Want` until then. */
export type Fits<T, Want> = [T] extends [Want] ? T : Want

/** A prop JavaScript inference got wrong: one with no default (`any`, and
 *  required), one defaulting to `null` (only ever null), or one defaulting to
 *  `[]` (an array of nothing). */
type Misread<T> = IsAny<T> extends true ? true : [T] extends [null | undefined] ? true : [NonNullable<T>] extends [never[]] ? true : false
type AnyMisread<P> = true extends { [K in keyof P]-?: Misread<P[K]> }[keyof P] ? true : false

/** Loosens just those props: a defaulted-to-null prop takes anything, an
 *  undefaulted one stops being required. `any` stays `any`, so a callback
 *  passed to it still gets its parameters from the call. */
type Widen<T> = IsAny<T> extends true ? T : [T] extends [null | undefined] ? unknown : [NonNullable<T>] extends [never[]] ? unknown[] : T

/** A JavaScript component with its misread props loosened; the component's
 *  own type once it is TypeScript (which misreads none). `Fix` gives the real
 *  type of a prop whose default misleads in some other way - Sheet's
 *  `unsaved` defaults to false, and also takes 'typed'. */
export type Loose<C, Fix = object> = C extends React.ComponentType<infer P>
  ? (AnyMisread<P> extends true ? React.ComponentType<Omit<{ [K in keyof P]?: Widen<P[K]> }, keyof Fix> & Fix> : C)
  : C

/** Sheet's own prop types that its defaults misstate. */
export interface SheetFix {
  unsaved?: boolean | 'typed'
}

// ── Contexts ──────────────────────────────────────────────────────────────

export interface ToastOptions {
  actionLabel?: string | null
  onAction?: (() => void) | null
  duration?: number
  ifIdle?: boolean
}

export type Toast = Healed<ReturnType<typeof useToast>, {
  showToast: (message: string, type?: string, options?: ToastOptions) => void
  dismiss: () => void
}>

export type Auth = Healed<ReturnType<typeof useAuth>, {
  user: User | null
  loading: boolean
  signInWithGoogle: (o?: { reauthenticate?: boolean }) => Promise<unknown>
  signOut: () => Promise<unknown>
}>

export type Theme = Healed<ReturnType<typeof useTheme>, {
  theme: string
  setTheme: (theme: string) => void
  toggleTheme: () => void
  style: string
  setStyle: (style: string) => void
  accentColor: string
  setAccentColor: (hex: string) => void
}>

export type SyncManager = Healed<ReturnType<typeof useSyncManager>, {
  status: string
  runSync: (o?: { silent?: boolean, choice?: string | null, light?: boolean, auto?: boolean, changes?: boolean }) => Promise<unknown>
  live: string
}>

// ── forwardRef components (inferred with no props but the ref) ────────────

export interface SearchFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onClear?: (() => void) | null
  placeholder?: string
  invalid?: boolean
  tone?: 'default' | 'onDark'
  className?: string
  ref?: React.Ref<HTMLInputElement>
}

export interface RailProps extends React.HTMLAttributes<HTMLDivElement> {
  ref?: React.Ref<HTMLDivElement>
}

// ── Motion ────────────────────────────────────────────────────────────────

/** The recap's spring and exit (pages/recap/theme), as motion's transitions. */
export type Spring = Fits<typeof SPRING, Transition>
export type Exit = Fits<typeof EXIT, Transition>
