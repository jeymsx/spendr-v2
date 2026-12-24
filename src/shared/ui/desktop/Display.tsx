import BrandMark from '@/features/accounts/components/BrandMark'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { fmt } from '@/shared/lib/money/money'
import { CATEGORY_FALLBACK } from '@/shared/lib/tones'
import { EmptyArt } from '@/shared/ui/EmptyState'
import { useFitText } from '@/shared/ui/fitText'
import RollingNumber from '@/shared/ui/RollingNumber'

import type { GlyphCat } from '@/features/categories/components/CategoryGlyph'
import type { Account } from '@/types'

/**
 * Small display pieces every desktop page shares: a figure, an amount, an
 * empty state, a progress bar, an account's and a category's tile.
 */

/**
 * A key figure: its label, the number, a line under it. The line may take a
 * second one where it must; `oneLine` keeps it to the one, ending in an
 * ellipsis if it is longer than the card is wide.
 */
export interface StatProps {
  label: React.ReactNode
  value: React.ReactNode
  note?: React.ReactNode
  tone?: 'pos' | 'neg' | 'warn' | null
  icon?: React.ReactNode
  className?: string
  children?: React.ReactNode
  oneLine?: boolean
}

export function Stat({ label, value, note, tone = null, icon, className = '', children, oneLine = false }: StatProps) {
  // A long figure steps its type down to fit rather than losing its end (ui/fitText).
  const fitRef = useFitText<HTMLDivElement>(18)
  return (
    <div className={`d-panel px-6 py-5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="d-stat-label">{label}</span>
        {icon && <span className="text-[var(--d-text-3)]">{icon}</span>}
      </div>
      <div ref={fitRef} className={`d-stat-value truncate ${tone ? `d-${tone}` : ''}`}>
        {value}
      </div>
      {note && <div className={`d-stat-note truncate${oneLine ? ' is-one' : ''}`}>{note}</div>}
      {children}
    </div>
  )
}

/**
 * An amount with its sign and colour: money out red with a minus, in green
 * with a plus, a transfer neutral. `kind` is what the money did.
 */
export interface AmountProps {
  value: number
  currency?: string
  kind?: AmountKind
  sign?: boolean
  className?: string
}
export type AmountKind = 'out' | 'in' | 'refund' | 'transfer' | 'neutral'

export function Amount({ value, currency, kind = 'neutral', sign = true, className = '' }: AmountProps) {
  const mag = Math.abs(value ?? 0)
  const s = !sign ? '' : kind === 'out' ? '−' : kind === 'in' || kind === 'refund' ? '+' : ''
  const tone = kind === 'out' ? 'd-neg' : kind === 'in' || kind === 'refund' ? 'd-pos' : ''
  return (
    <span className={`d-num whitespace-nowrap ${tone} ${className}`}>
      {s}
      {fmt(mag, currency)}
    </span>
  )
}

/**
 * A figure that rolls to its new value, the way the phone's do
 * (shared/ui/RollingNumber): from what this `id` last showed, and only
 * when it has changed - so a figure counts the difference when you switch the
 * period or when another device adds a transaction, and a page you open with
 * nothing new on it is simply its numbers.
 *
 * `id` names the figure, not the page it is on: it must be the same wherever
 * and whenever the figure is drawn, and must not name the period, or changing
 * the period would be a different figure rather than the same one changing.
 */
export interface RollProps {
  id: string
  value: number
  format?: (v: number) => string
}

export function Roll({ id, value, format = v => fmt(v) }: RollProps) {
  return <RollingNumber id={id} value={Number.isFinite(value) ? value : 0} format={format} />
}

/** A figure with its sign always shown: "+₱1,200", "−₱300". */
export const signedFmt = (v: number) => `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v))}`

/**
 * A plain figure, signed only when it is negative - a balance, a total. With
 * `roll`, the name of the figure, it rolls to a new value (see Roll).
 */
export interface MoneyProps {
  value: number
  currency?: string
  className?: string
  colour?: boolean
  roll?: string
}

export function Money({ value, currency, className = '', colour = false, roll }: MoneyProps) {
  const v = value ?? 0
  const text = (n: number) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n), currency)}`
  return (
    <span className={`d-num whitespace-nowrap ${colour && v < 0 ? 'd-neg' : ''} ${className}`}>
      {roll ? <RollingNumber id={`${roll}:${currency ?? ''}`} value={v} format={text} /> : text(v)}
    </span>
  )
}

/**
 * Nothing here yet, as the phone says it (shared/ui/EmptyState): a
 * glass picture, a line saying what is empty, one saying what to do, and
 * the way on - centred, in a page's panel and a table's slot alike. `art`
 * names the picture (components/glass); `size="sm"` is the smaller one, for
 * a table, a side panel, or anywhere the panel is not the page.
 */
export interface EmptyProps {
  art?: string
  title: React.ReactNode
  body?: React.ReactNode
  action?: React.ReactNode
  size?: 'md' | 'sm'
  className?: string
}

export function Empty({ art, title, body, action, size = 'md', className = '' }: EmptyProps) {
  return (
    <div className={`d-empty${size === 'sm' ? ' is-sm' : ''} ${className}`}>
      {/* Every page names its picture; the design-system sample alone leaves it out. */}
      <div className="d-empty-art">
        <EmptyArt name={art as string} size={size === 'sm' ? 64 : 88} />
      </div>
      <div className="d-empty-title">{title}</div>
      {body && <div className="d-empty-body">{body}</div>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

/**
 * A thin bar. `value` 0-100; over 100 fills it. `color` defaults to the accent.
 */
export interface ProgressProps {
  value: number
  color?: string
  className?: string
  label?: string
}

export function Progress({ value, color, className = '', label }: ProgressProps) {
  const v = Math.max(0, Math.min(100, value || 0))
  return (
    <div
      className={`d-progress ${className}`}
      role={label ? 'progressbar' : undefined}
      aria-label={label}
      aria-valuenow={label ? Math.round(value || 0) : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
    >
      <span style={{ width: `${v}%`, background: color }} />
    </div>
  )
}

/**
 * An account's tile: its brand gradient with its mark - the card face,
 * shrunk to a chip that sits beside its name in a row.
 */
export interface AccountTileProps {
  account: Partial<Account> | null | undefined
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

export function AccountTile({ account, size = 'md', className = '' }: AccountTileProps) {
  const brand = account ? accountBrand(account) : null
  const px = size === 'sm' ? 14 : size === 'lg' ? 22 : size === 'xl' ? 30 : 17
  return (
    <span
      className={`d-tile ${size === 'sm' ? 'd-tile-sm' : size === 'lg' ? 'd-tile-lg' : size === 'xl' ? 'd-tile-xl' : ''} ${className}`}
      style={{ background: brand ? `linear-gradient(135deg, ${brand.from}, ${brand.to})` : CATEGORY_FALLBACK }}
      aria-hidden="true"
    >
      <BrandMark mark={brand?.mark ?? 'bank'} size={px} />
    </span>
  )
}

/**
 * A category's tile: its glyph in its colour on a wash of it.
 */
export interface CategoryTileProps {
  cat: GlyphCat | null | undefined
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function CategoryTile({ cat, size = 'md', className = '' }: CategoryTileProps) {
  const px = size === 'sm' ? 14 : size === 'lg' ? 22 : 17
  return (
    <span
      className={`d-tile cat-tile ${size === 'sm' ? 'd-tile-sm' : size === 'lg' ? 'd-tile-lg' : ''} ${className}`}
      style={{ '--cat-color': cat?.color ?? CATEGORY_FALLBACK } as React.CSSProperties}
      aria-hidden="true"
    >
      <CategoryGlyph cat={cat} size={px} emoji="💸" />
    </span>
  )
}

/** A grey block standing in for something loading. */
export interface SkeletonProps {
  className?: string
  style?: React.CSSProperties
}

export function Skeleton({ className = '', style }: SkeletonProps) {
  return <span className={`d-skel block ${className}`} style={style} aria-hidden="true" />
}
