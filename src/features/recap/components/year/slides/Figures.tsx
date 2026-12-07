import { useYearTone } from '@/features/recap/hooks/useYearTone'

import { Beat, Later } from './Beats'

interface FiguresProps {
  items: Array<{ value: string; label: string }>
  after?: number
}

/** Figures side by side, figure over label, with nothing round them. */
export function Figures({ items, after }: FiguresProps) {
  const { key } = useYearTone()
  const row = (
    <div className="w-full grid gap-4" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(c => (
        <span key={c.label} className="flex flex-col items-center gap-1.5" style={{ color: key }}>
          <b className="text-28 font-semibold tracking-tight tabular-nums leading-none">{c.value}</b>
          <span className="text-13 font-medium leading-tight" style={{ opacity: 0.75 }}>
            {c.label}
          </span>
        </span>
      ))}
    </div>
  )
  return after != null ? (
    <Later after={after} className="w-full">
      {row}
    </Later>
  ) : (
    <Beat className="w-full">{row}</Beat>
  )
}

interface FactProps {
  value: string
  label: string
  note?: string
  after?: number
}

/** Big figure beside what it means. */
export function Fact({ value, label, note, after }: FactProps) {
  const { key } = useYearTone()
  const row = (
    <div className="w-full grid items-center gap-3 text-left" style={{ gridTemplateColumns: '46% 1fr' }}>
      <b
        className={`${value.length > 7 ? 'text-28' : 'text-34'} font-semibold tracking-tight leading-none text-right tabular-nums whitespace-nowrap`}
        style={{ color: key }}
      >
        {value}
      </b>
      <span className="text-15 leading-snug font-medium" style={{ color: key }}>
        {label}
        {note && (
          <em className="block not-italic text-12 mt-0.5" style={{ opacity: 0.7 }}>
            {note}
          </em>
        )}
      </span>
    </div>
  )
  return after != null ? (
    <Later after={after} className="w-full">
      {row}
    </Later>
  ) : (
    <Beat className="w-full">{row}</Beat>
  )
}
