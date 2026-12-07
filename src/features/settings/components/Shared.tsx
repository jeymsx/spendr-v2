/**
 * The pieces every Settings screen shares.
 *
 * Settings.tsx was 3,522 lines because six unrelated features lived in it -
 * categories, budgets, templates, profile, backup and the page itself - and
 * every one of them reached for the same dozen helpers. Splitting the features
 * out needed these to have a home first, or each new file would have grown its
 * own copy of SettingsRow, which is exactly the drift the design system work
 * spent this long undoing.
 *
 * Nothing here changed in the move. It is the same code at the same values.
 */
import {
  Database01,
  FaceId,
  FileDownload02,
  Inbox01,
  LogOut01,
  MessageAlertCircle,
  Passcode,
  RefreshCw01,
  ShieldTick,
  Sliders04,
} from '@untitledui/icons'

import { transactionsToCsv } from '@/features/import/lib/export'
import { IconChevronRight } from '@/shared/components/Icons'
import { toDateInput } from '@/shared/lib/txDate'
import Divider from '@/shared/ui/Divider'
import { fieldFrame } from '@/shared/ui/Field'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { Transaction } from '@/types'

// ── Constants ──────────────────────────────────────────────────────────────────

/* The version in the Settings footer is the app's own, from package.json by
   way of features/settings/lib/release.ts. It was typed in here, and read 0.4.0 while the app
   was on 0.5.0 - the one version people can actually see was the stalest. */
export { APP_VERSION } from '@/features/settings/lib/release'

export const EMOJI_OPTIONS = [
  '🍔',
  '🛍️',
  '🚗',
  '🎮',
  '💆',
  '🧾',
  '📦',
  '💰',
  '🏠',
  '💊',
  '🎓',
  '✈️',
  '🐾',
  '💻',
  '🎁',
  '🔧',
  '📱',
  '🏋️',
  '🎵',
  '🍷',
  '☕',
  '🎬',
  '⚽',
  '🎯',
  '💅',
  '🧴',
  '🛒',
  '🏥',
  '🌮',
  '🍕',
  '🍜',
  '⛽',
  '🚇',
  '💳',
  '🎀',
  '🧸',
  '🪴',
  '🧹',
  '💈',
  '🎪',
]

// design-ok: a palette to pick a category's colour from, not meanings.
export const CAT_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#22c55e', '#2D9DFF', '#8b5cf6', '#ec4899', '#14b8a6']

export const DEFAULT_CAT_NAMES = new Set(['Others', 'Income', 'Transfer', 'Transfer Fee'])

// design-ok: the accent presets a person picks from; the first is the default accent.
export const ACCENT_COLORS = [
  { hex: '#2D9DFF', name: 'Azure', hint: 'The default. Cool and quiet.' },
  { hex: '#845EF7', name: 'Cosmos', hint: 'Deep violet, low glare at night.' },
  { hex: '#F06595', name: 'Blush', hint: 'Warm pink, softer than red.' },
  { hex: '#51CF66', name: 'Sage', hint: 'Fresh green, reads as positive.' },
  { hex: '#20C997', name: 'Lagoon', hint: 'Teal. Green without the alarm.' },
  { hex: '#FFB347', name: 'Amber', hint: 'Warm orange, high energy.' },
  { hex: '#FF6B6B', name: 'Ember', hint: 'Coral red. Bold on dark.' },
  { hex: '#FCC419', name: 'Honey', hint: 'Bright yellow, lightest of the set.' },
]

// ── Formatters ─────────────────────────────────────────────────────────────────

export function fmtRelTime(isoStr: string | null | undefined) {
  if (!isoStr) return 'Never'
  const d = new Date(isoStr)
  const diff = Date.now() - d.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

/** "Synced just now", "Synced 5m ago", "Synced on Sep 20". */
export function syncedLabel(isoStr: string | null) {
  const rel = fmtRelTime(isoStr)
  if (rel === 'Never') return 'Not synced yet'
  if (rel === 'Just now') return 'Synced just now'
  return /ago$/.test(rel) ? `Synced ${rel}` : `Synced on ${rel}`
}

// ── CSV export ─────────────────────────────────────────────────────────────────

/**
 * The ledger as a CSV file, saved to the device.
 *
 * The columns, and why each one is there, are in features/import/lib/export.ts, which
 * writes the text - beside the importer that reads it back, so a file made
 * here can be imported without editing. This is only the download.
 */
export function buildAndDownloadCSV(transactions: Transaction[]) {
  const blob = new Blob([transactionsToCsv(transactions)], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `spendr-export-${toDateInput()}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function IconPalette() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 011.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
    </svg>
  )
}

export function IconTag() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  )
}

export function IconDownload() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  )
}

export function IconTrash() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
    </svg>
  )
}

export function IconCloud() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
    </svg>
  )
}

export function IconFileText() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  )
}

export function IconTarget() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  )
}

// ── Settings' own icons ──────────────────────────────────────────────────────
/* Imported here rather than added to shared/components/Icons.tsx: that module is in
   the first bundle, and a Settings-only icon has no business riding in it.
   Same size and stroke as its uui() wrapper, so they sit with the rest. */
type UiIcon = typeof LogOut01
type UiIconProps = React.ComponentProps<UiIcon>
const ui = (Cmp: UiIcon) => {
  const Wrapped = (props: UiIconProps) => <Cmp size={18} strokeWidth={1.8} {...props} />
  Wrapped.displayName = `Icon(${Cmp.displayName ?? 'settings'})`
  return Wrapped
}
export const IconLogOut = ui(LogOut01)
export const IconShield = ui(ShieldTick)
export const IconSliders = ui(Sliders04)
export const IconSyncing = ui(RefreshCw01)
export const IconReport = ui(FileDownload02)
export const IconFeedback = ui(MessageAlertCircle)
export const IconInbox = ui(Inbox01)
export const IconDatabase = ui(Database01)
export const IconFaceId = ui(FaceId)
export const IconPasscode = ui(Passcode)

// ── UI primitives ──────────────────────────────────────────────────────────────

export interface SectionHeaderProps {
  children: React.ReactNode
}

/* A 12px semibold caption at the page gutter - which is SectionLabel, a
   shade off. It was slate-400/slate-500 where SectionLabel is
   slate-500/slate-400, and mb-2 where the named gaps are 1.5 and 3. Three
   differences, none of them a decision. The 7 call sites keep the name. */
export function SectionHeader({ children }: SectionHeaderProps) {
  return (
    <SectionLabel inset="gutter" gap="normal">
      {children}
    </SectionLabel>
  )
}

/* Was a local hairline at slate-50 / white-4%, one of the sixteen recipes
   the app had. It is the shared one now; the 8 call sites keep their name. */
export const RowDivider = () => <Divider inset="row" />

export interface SectionCardProps {
  children: React.ReactNode
}

export function SectionCard({ children }: SectionCardProps) {
  return <div className="card mx-5 rounded-2xl overflow-hidden">{children}</div>
}

/* Each row colour as a flat, low tint with the icon in the colour itself -
   and in dark mode, the icon white on the tint: a coloured outline on a
   coloured wash in the dark read as a smudge. `blue` is the accent, so it
   follows whatever accent is chosen. */
const TILE: Record<string, string> = {
  slate: 'bg-slate-100 text-slate-600 dark:bg-white/[0.08]',
  blue: 'bg-primary/[0.10] text-primary dark:bg-primary/[0.20]',
  green: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/[0.20]',
  amber: 'bg-amber-100 text-amber-600 dark:bg-amber-500/[0.20]',
  violet: 'bg-violet-100 text-violet-600 dark:bg-violet-500/[0.20]',
  red: 'bg-red-100 text-red-500 dark:bg-red-500/[0.20]',
  teal: 'bg-teal-100 text-teal-600 dark:bg-teal-500/[0.20]',
}

export interface RowIconProps {
  color: string
  children: React.ReactNode
}

export function RowIcon({ color, children }: RowIconProps) {
  return (
    <span
      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 dark:text-white ${TILE[color] ?? TILE.slate}`}
    >
      {children}
    </span>
  )
}

/**
 * The way into a row: a chevron in a small disc, the row's last thing. A bare
 * chevron at the edge read as a hairline; in a disc it reads as the button it
 * is.
 */
export function RowChevron() {
  return (
    <span
      className="w-7 h-7 rounded-full flex items-center justify-center bg-slate-100 text-slate-500 dark:bg-white/[0.08] dark:text-slate-300"
      aria-hidden="true"
    >
      <IconChevronRight size={12} strokeWidth="2.4" />
    </span>
  )
}

export interface ProfileAvatarProps {
  letter: string
  size?: number
}

/**
 * Your initial on a disc of the accent's tint, the same flat treatment as
 * the row icons - the profile's picture, since Spendr keeps no photo of you.
 */
export function ProfileAvatar({ letter, size = 88 }: ProfileAvatarProps) {
  return (
    <span
      className="inline-flex items-center justify-center shrink-0 rounded-full bg-primary/[0.12] text-primary dark:bg-primary/[0.22] dark:text-white"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="font-bold tracking-tight" style={{ fontSize: Math.round(size * 0.4) }}>
        {letter}
      </span>
    </span>
  )
}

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

/**
 * A row with no `onTap` is a DIV, not a disabled button.
 *
 * It was always a button, disabled when nothing happened on tap - which is
 * announced as a dimmed control to a screen reader, and, more practically,
 * blocks pointer events on everything inside it. A row whose whole purpose is
 * the control on its right (a dropdown, a switch that owns its own handler)
 * could therefore never be operated: the disabled button swallowed the tap
 * before it reached the child. A select inside a button is invalid markup
 * anyway, disabled or not.
 */
export function SettingsRow({
  iconEl,
  label,
  sublabel,
  right,
  onTap,
  destructive = false,
  disabled = false,
  checked,
}: SettingsRowProps) {
  const tappable = !!onTap
  const Wrap = tappable ? 'button' : 'div'
  /* A row that turns something on or off says so: without the role a screen
     reader heard "Skip confirmation, button" and never whether it was on. */
  const toggle = tappable && typeof checked === 'boolean'
  return (
    <Wrap
      {...(tappable ? { type: 'button', onClick: onTap, disabled } : {})}
      {...(toggle ? { role: 'switch', 'aria-checked': checked } : {})}
      className={[
        'w-full flex items-center gap-4 px-4 py-3.5 text-left select-none transition-colors',
        tappable && !disabled ? 'cursor-pointer active:bg-slate-50 dark:active:bg-white/[0.04]' : 'cursor-default',
        disabled ? 'opacity-40' : '',
      ].join(' ')}
    >
      {iconEl}
      <div className="flex-1 min-w-0">
        <p
          className={`text-sm font-semibold ${
            destructive ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-white'
          }`}
        >
          {label}
        </p>
        {sublabel && (
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate max-w-[200px]">{sublabel}</p>
        )}
      </div>
      {right !== undefined && <div className="shrink-0 ml-1 text-slate-400 dark:text-slate-500">{right}</div>}
    </Wrap>
  )
}

/**
 * The frame, for the inputs in this file that are not <Field>s yet.
 *
 * Built from fieldFrame so there is one capsule, one height and one fill
 * rather than this file's own 48px radius-16 version - which is what made
 * Settings' fields visibly different objects from the add-forms'.
 */
export function inputClass(error = false): string {
  return [
    fieldFrame(error).replace('flex items-center gap-3', 'w-full block'),
    'text-sm font-medium text-slate-800 dark:text-white',
    'placeholder-slate-400 dark:placeholder-slate-500',
    'outline-none',
  ].join(' ')
}

/* SectionLabel now comes from ui/Field, so this file and the add-forms cannot
   drift apart again. It was 11px with widest tracking here and 12px
   sentence case there, for the same job. */
