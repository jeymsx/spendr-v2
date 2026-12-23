import { useCssVar } from '@/features/designSystem/hooks/useCssVar'
import Card from '@/shared/ui/Card'
import { cx } from '@/shared/ui/cx'
import Divider from '@/shared/ui/Divider'
import SectionHeading from '@/shared/ui/SectionHeading'

/*
 * The pieces every design-system page is built from, and the only ones it
 * may use: a page that frames an example by hand drifts, which is the very
 * thing the design system is here to stop.
 *
 *   DsSection   a heading, then its blocks one gap apart. Blocks never carry
 *               their own outer margin; the section owns the spacing.
 *   Specimen    any live example: a card with 16px padding and a caption.
 *   TokenList   name and value rows in one card.
 *   Rules       a rule and its reason, rows in one card.
 *   Unsettled   where the code still disagrees.
 *
 * dev/qa/design-system.mjs fails if any text sits closer than 10px to the
 * edge of the box that holds it, in either layout.
 */

export interface DsSectionProps {
  title: string
  note?: string
  children: React.ReactNode
}

/** A titled block of a page. A short note sits beside the title; one that lists
 *  several files goes under it, where it can wrap instead of squeezing the title out. */
export function DsSection({ title, note, children }: DsSectionProps) {
  const beside = !note || note.length <= 24
  return (
    <section className="mb-8">
      <SectionHeading subtitle={beside ? (note ?? null) : null} gap={beside ? 'loose' : 'none'}>
        {title}
      </SectionHeading>
      {!beside && <p className="mx-5 mt-0.5 mb-3 text-12 text-slate-400 dark:text-slate-500">{note}</p>}
      <div className="mx-5 flex flex-col gap-3">{children}</div>
    </section>
  )
}

export interface SpecimenProps {
  label: string
  note?: string
  children: React.ReactNode
  className?: string
}

/**
 * A live example: the real component, on a card, with what it is above it.
 * `className` lays out the examples inside; the frame is always the same.
 */
export function Specimen({ label, note, children, className = '' }: SpecimenProps) {
  return (
    <Card padding="md">
      <p className="text-12 font-semibold text-slate-500 dark:text-slate-400">{label}</p>
      {note && <p className="text-12 text-slate-400 dark:text-slate-500 mt-0.5">{note}</p>}
      <div className={cx('mt-3', className || 'flex flex-wrap items-center gap-3')}>{children}</div>
    </Card>
  )
}

export interface TokenRow {
  name: string
  value: React.ReactNode
  lead?: React.ReactNode
  note?: string
}

export interface TokenListProps {
  rows: TokenRow[]
}

/** Rows of name and value in one card. */
export function TokenList({ rows }: TokenListProps) {
  return (
    <Card clip>
      {rows.map((r, i) => (
        // Names repeat on purpose ("Yes", "No" in Words), so the position is part of the key.
        <div key={`${i}-${r.name}`}>
          {i > 0 && <Divider inset="row" />}
          <div className="flex items-center gap-3 px-4 py-3">
            {r.lead}
            <div className="flex-1 min-w-0">
              <p className="text-13 font-semibold text-slate-800 dark:text-white truncate">{r.name}</p>
              {r.note && <p className="text-12 text-slate-400 dark:text-slate-500 mt-0.5">{r.note}</p>}
            </div>
            <div className="shrink-0 text-12 font-mono text-slate-500 dark:text-slate-400 text-right max-w-[55%] break-all">
              {r.value}
            </div>
          </div>
        </div>
      ))}
    </Card>
  )
}

export interface LiveVarProps {
  name: string
}

/** A custom property's live value, read from the stylesheet. */
export function LiveVar({ name }: LiveVarProps) {
  const value = useCssVar(name)
  return <span title={name}>{value || 'not set'}</span>
}

export interface SwatchProps {
  color: string
  ring?: boolean
}

/** A square of a colour. */
export function Swatch({ color, ring = false }: SwatchProps) {
  return (
    <span
      aria-hidden="true"
      className={cx('w-8 h-8 rounded-xl shrink-0', ring && 'border border-slate-200 dark:border-white/10')}
      style={{ background: color }}
    />
  )
}

export interface RulesProps {
  items: Array<{ rule: string; why?: string }>
}

/**
 * Rules, each with the reason it exists. A rule without its why gets argued
 * away the first time it is inconvenient.
 */
export function Rules({ items }: RulesProps) {
  return (
    <Card clip>
      {items.map((it, i) => (
        <div key={it.rule}>
          {i > 0 && <Divider inset="row" />}
          <div className="px-4 py-3">
            <p className="text-14 font-semibold text-slate-800 dark:text-white">{it.rule}</p>
            {it.why && <p className="text-13 text-slate-500 dark:text-slate-400 mt-0.5">{it.why}</p>}
          </div>
        </div>
      ))}
    </Card>
  )
}

export interface UnsettledProps {
  items: string[]
}

/**
 * Where the app still does it more than one way. Shown on the page it
 * concerns, so the docs are honest about the code rather than describing a
 * system that does not exist yet.
 */
export function Unsettled({ items }: UnsettledProps) {
  return (
    <div className="rounded-2xl px-4 py-3 bg-amber-50 border border-amber-100 dark:bg-amber-500/[0.08] dark:border-amber-500/20">
      <p className="text-12 font-semibold text-amber-700 dark:text-amber-300">Not settled yet</p>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {items.map(t => (
          <li key={t} className="text-13 text-amber-900/80 dark:text-amber-100/80">
            {t}
          </li>
        ))}
      </ul>
    </div>
  )
}

export interface LeadProps {
  children: React.ReactNode
}

/** Prose, in the app's body size. */
export function Lead({ children }: LeadProps) {
  return <p className="mx-5 mb-6 text-14 text-slate-600 dark:text-slate-300">{children}</p>
}
