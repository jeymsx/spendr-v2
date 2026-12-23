export interface RangePill {
  key: string
  label: string
}

export interface RangePillsProps {
  value: string
  onChange: (key: string) => void
  options: readonly RangePill[]
  /** What they set, for a screen reader. */
  label?: string
}

/**
 * How far back a chart looks: 7D, 1M, 3M.
 *
 * Quieter than a <Segmented> on purpose. It sits beside a figure or under a
 * chart, and those are what the page is for, so the chosen one is a pale
 * pill and not a filled one. Nothing but a chart's range uses it.
 *
 * Each is 38px wide while there is room and shares the width when there is
 * not, so eight of them still fit a 320px phone.
 */
export default function RangePills({ value, onChange, options, label = 'Period' }: RangePillsProps) {
  const index = options.findIndex(o => o.key === value)
  return (
    <div
      className="relative flex items-center min-w-0"
      style={{ width: options.length * 38, maxWidth: '100%' }}
      role="group"
      aria-label={label}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 rounded-full bg-primary/[0.12] dark:bg-primary/[0.18]
          transition-transform duration-slow ease-[var(--ease-out)] motion-reduce:transition-none"
        style={{
          width: `${100 / options.length}%`,
          transform: `translateX(${Math.max(0, index) * 100}%)`,
          opacity: index < 0 ? 0 : 1,
        }}
      />
      {options.map(o => {
        const on = o.key === value
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            aria-pressed={on}
            className={`relative z-10 hit-slop [--hit-x:0px] [--hit-y:-8px] flex-1 min-w-0 py-1.5 text-11 leading-4
              font-semibold text-center press press-fade active:opacity-60 ${
                on ? 'seg-active [--seg-color:var(--color-primary)]' : 'text-slate-500 dark:text-slate-400'
              }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
