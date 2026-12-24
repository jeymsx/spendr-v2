/**
 * A segmented control: one track, equal segments, the selection sliding
 * between them. The platform control for a small mutually-exclusive choice,
 * and it cannot produce an orphan the way wrapping chips do.
 *
 * Two to four options that share the width. Past that the labels get too
 * narrow to read: use <Chip>s, in a row that scrolls.
 *
 * ── Why it is here rather than in the create flow ──
 *
 * It was defined in features/accounts/components/NewFields.tsx, next to its only caller.
 * Then the edit form turned out to ask the same question - "Counts as",
 * spending or savings - and answered it with a pair of filled blue buttons
 * instead. One question, two controls, two shapes, depending on whether you
 * had just made the account or come back to it.
 *
 * A control used by two screens is a ui/ component. Nothing about it knows
 * what an account is.
 *
 * There was a second one until December 2026, SegTabs: no track, and a pale
 * outlined pill that Debts turned red and green. Two controls for one job, on
 * pages a tap apart. This is the only one now, and what it had that this did
 * not, a count beside the name, is here as `count`.
 *
 * ── The chosen segment is the accent ──
 *
 * It was a white thumb on grey, the iOS way, and in a dark app that reads
 * as grey on grey: which one is on took a second look. The accent is what
 * this app uses to say "chosen" everywhere else - a primary button, a
 * selected chip - so the thumb is the accent, with white on it as a primary
 * button has.
 */
export interface SegmentedOption<V extends string | number> {
  value: V
  label: React.ReactNode
  /** How many are behind it. Zero is not shown. */
  count?: number
}

export interface SegmentedProps<V extends string | number> {
  options: SegmentedOption<V>[]
  value: V
  onChange: (value: V) => void
  /** What is being chosen, for a screen reader. */
  label?: string
}

export default function Segmented<V extends string | number>({ options, value, onChange, label }: SegmentedProps<V>) {
  const index = Math.max(
    0,
    options.findIndex(o => o.value === value),
  )
  /* A capsule, like every other field and button in the app - the track and
     the thumb both, so the thumb's curve sits concentric inside the track's
     rather than cutting across it. The track keeps its fill and hairline: the
     unchosen half has to read as part of one control, not as empty space
     beside a button.

     48px, which is a field's height: in a form it stands between them. */
  return (
    <div
      className="relative flex h-12 p-1 rounded-full bg-slate-100 dark:bg-white/[0.06]
        border border-edge dark:border-white/[0.06]"
      role="radiogroup"
      aria-label={label}
      /* Left and right move the choice, the way a radio group does with a
         keyboard; Tab lands on the chosen one only. */
      onKeyDown={e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
        e.preventDefault()
        const step = e.key === 'ArrowRight' ? 1 : -1
        const next = options[(index + step + options.length) % options.length]
        onChange(next.value)
        e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[options.indexOf(next)]?.focus()
      }}
    >
      {/* The moving thumb, sized as a fraction of the track so it lands on
          each segment exactly however many there are. */}
      <span
        aria-hidden="true"
        className="absolute top-1 bottom-1 rounded-full bg-primary
          transition-transform duration-base ease-[var(--ease-out)] motion-reduce:transition-none"
        style={{
          width: `calc((100% - 8px) / ${options.length})`,
          left: 4,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={i === index ? 0 : -1}
          onClick={() => onChange(o.value)}
          /* The thumb answers once the finger lifts; the dim answers the
             moment it lands. */
          className={`relative z-10 flex-1 min-w-0 px-1 text-13 font-semibold rounded-full hit-slop [--hit-y:-4px] [--hit-x:0px]
            press press-fade active:opacity-60 ${
              value === o.value ? 'text-on-primary' : 'text-slate-500 dark:text-slate-400'
            }`}
        >
          {o.label}
          {!!o.count && (
            <span className={`ml-1 tabular-nums ${value === o.value ? 'font-medium' : 'opacity-70'}`}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  )
}
