/*
 * JS boundary: the components and hooks these pages use that are still
 * JavaScript, with the props they really take.
 *
 * TypeScript reads a JS component's props from its defaults, so `title = null`
 * types as only ever null, and a prop with no default as always required. The
 * pages pass real values to them, so each is given its props here. Every one
 * is the same function under a second name; nothing about it changes at run
 * time. Delete an entry, and import the component directly again, once the
 * file it comes from is TypeScript.
 */
import type { AuthError, Session } from '@supabase/supabase-js'
import SubPageJs from '../../components/SubPage'
import TxDetailSheetJs from '../../components/TxDetailSheet'
import CardJs from '../../components/ui/Card'
import DetailRowJs from '../../components/ui/DetailRow'
import EmptyStateJs from '../../components/ui/EmptyState'
import FieldJs from '../../components/ui/Field'
import ProgressBarJs from '../../components/ui/ProgressBar'
import RailJs from '../../components/ui/Rail'
import SectionHeadingJs from '../../components/ui/SectionHeading'
import SectionLabelJs from '../../components/ui/SectionLabel'
import SheetJs from '../../components/ui/Sheet'
import SkeletonJs from '../../components/ui/Skeleton'
import SwitchJs from '../../components/ui/Switch'
import { useAuth as useAuthJs } from '../../context/AuthContext'
import { useToast as useToastJs } from '../../context/ToastContext'
import { Empty as EmptyJs } from '../../web/ui/display'
import { DetailTxRow as DetailTxRowJs } from '../accounts/DetailParts'
import { TrendRangeChips as TrendRangeChipsJs } from '../accounts/Trend'
import { SettingsRow as SettingsRowJs } from '../settings/shared'
import type { Account, Category, Transaction } from '../../types'

export interface SubPageProps {
  title: React.ReactNode
  action?: React.ReactNode
  onBack?: () => void
  children?: React.ReactNode
  className?: string
}
export const SubPage = SubPageJs as React.ComponentType<SubPageProps>

export interface TxDetailSheetProps {
  open: boolean
  onClose: () => void
  transaction: Transaction | null
  accounts?: Account[]
  categories?: Category[]
  zIndex?: number
  onEdit?: ((tx: Transaction) => void) | null
  startWith?: string
}
export const TxDetailSheet = TxDetailSheetJs as React.ComponentType<TxDetailSheetProps>

export type CardProps = Omit<React.AllHTMLAttributes<HTMLElement>, 'as'> & {
  as?: React.ElementType
  to?: string
  surface?: string
  radius?: string
  padding?: string
  clip?: boolean
  interactive?: boolean
}
export const Card = CardJs as React.ComponentType<CardProps>

export interface DetailRowProps {
  label: React.ReactNode
  value: React.ReactNode
  sub?: React.ReactNode
  dot?: string | null
  tone?: string
  isLast?: boolean
  padded?: boolean
  wrap?: boolean
  className?: string
}
export const DetailRow = DetailRowJs as React.ComponentType<DetailRowProps>

export interface EmptyStateProps {
  art?: string | null
  hue?: string | null
  icon?: React.ReactNode
  title: React.ReactNode
  body?: React.ReactNode
  action?: React.ReactNode
  tone?: 'calm' | 'good'
  size?: 'md' | 'sm'
  className?: string
}
export const EmptyState = EmptyStateJs as React.ComponentType<EmptyStateProps>

export type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label?: React.ReactNode
  hint?: React.ReactNode
  error?: React.ReactNode
  left?: React.ReactNode
  right?: React.ReactNode
  children?: React.ReactNode
  inputClassName?: string
  id?: string | null
}
export const Field = FieldJs as React.ComponentType<FieldProps>

export interface ProgressBarProps {
  value?: number
  color?: string
  fillClass?: string
  scale?: number
  marker?: boolean
  className?: string
}
export const ProgressBar = ProgressBarJs as React.ComponentType<ProgressBarProps>

export const Rail = RailJs as React.ForwardRefExoticComponent<
  React.HTMLAttributes<HTMLDivElement> & React.RefAttributes<HTMLDivElement>
>

export interface SectionHeadingProps {
  children?: React.ReactNode
  subtitle?: React.ReactNode
  action?: React.ReactNode
  actionLabel?: string | null
  actionTo?: string | null
  align?: 'baseline' | 'center'
  inset?: 'none' | 'gutter'
  gap?: 'none' | 'tight' | 'normal' | 'loose'
  className?: string
}
export const SectionHeading = SectionHeadingJs as React.ComponentType<SectionHeadingProps>

export interface SectionLabelProps {
  children?: React.ReactNode
  hint?: React.ReactNode
  action?: React.ReactNode
  htmlFor?: string | null
  inset?: 'none' | 'field' | 'gutter'
  gap?: 'none' | 'tight' | 'normal' | 'loose'
  className?: string
}
export const SectionLabel = SectionLabelJs as React.ComponentType<SectionLabelProps>

export interface SheetProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  titleAction?: React.ReactNode
  ariaLabel?: string | null
  footer?: React.ReactNode
  handle?: boolean
  dismissible?: boolean
  unsaved?: boolean
  onBack?: (() => void) | null
  z?: number
  scrim?: number
  maxHeight?: number | string | null
  surface?: string
  className?: string
  bodyClassName?: string
  children?: React.ReactNode
}
export const Sheet = SheetJs as React.ComponentType<SheetProps>

export const Skeleton = SkeletonJs as React.ComponentType<React.HTMLAttributes<HTMLDivElement>>

export interface SwitchProps {
  on: boolean
  onChange: (on: boolean) => void
  label: string
  disabled?: boolean
  busy?: boolean
  className?: string
}
export const Switch = SwitchJs as React.ComponentType<SwitchProps>

/** What useAuth hands back: the session, and the way in. */
export interface AuthApi {
  session: Session | null | undefined
  loading: boolean
  signInWithGoogle: (options?: { reauthenticate?: boolean }) => Promise<{ error: AuthError | null }>
}
export const useAuth = useAuthJs as () => AuthApi

/** What useToast hands back. */
export interface ToastApi {
  showToast: (message: string, type?: string, options?: {
    actionLabel?: string | null
    onAction?: (() => void) | null
    duration?: number
    ifIdle?: boolean
  }) => void
}
export const useToast = useToastJs as unknown as () => ToastApi

export interface EmptyProps {
  art?: string
  title: React.ReactNode
  body?: React.ReactNode
  action?: React.ReactNode
  size?: 'md' | 'sm'
  className?: string
}
export const Empty = EmptyJs as React.ComponentType<EmptyProps>

export interface DetailTxRowProps {
  tx: Transaction
  /* The row's own account, which a transaction may not have. */
  accountName?: string | null
  onSelect?: (tx: Transaction) => void
  catMap?: Record<string, Category>
  label?: string | null
  meta?: string | null
}
export const DetailTxRow = DetailTxRowJs as React.ComponentType<DetailTxRowProps>

export interface TrendRangeChipsProps {
  range: string
  onRange: (key: string) => void
  ranges?: Array<{ key: string, label: string }>
}
export const TrendRangeChips = TrendRangeChipsJs as React.ComponentType<TrendRangeChipsProps>

export interface SettingsRowProps {
  iconEl?: React.ReactNode
  label: React.ReactNode
  sublabel?: React.ReactNode
  right?: React.ReactNode
  onTap?: () => void
  destructive?: boolean
  disabled?: boolean
  checked?: boolean
}
export const SettingsRow = SettingsRowJs as React.ComponentType<SettingsRowProps>
