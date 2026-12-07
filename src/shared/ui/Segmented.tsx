/**
 * A segmented control: one track, equal segments, the selection sliding
 * between them. The platform control for a small mutually-exclusive choice,
 * and it cannot produce an orphan the way wrapping chips do.
 *
 * Only for two or three options - past that the labels get too narrow to
 * read, which is what a tile grid is for.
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
}

export interface SegmentedProps<V extends string | number> {
  options: SegmentedOption<V>[]
  value: V
  onChange: (value: V) => void
}

export default function Segmented<V extends string | number>({ options, value, onChange }: SegmentedProps<V>) {
  const index = Math.max(
    0,
    options.findIndex(o => o.value === value),
  )
  /* A capsule, like every other field and button in the app - the track and
     the thumb both, so the thumb's curve sits concentric inside the track's
     rather than cutting across it. The track keeps its fill and hairline: the
     unchosen half has to read as part of one control, not as empty space
     beside a button. */
  return (
    <div
      className="relative flex p-1 rounded-full bg-slate-100 dark:bg-white/[0.06]
        border border-slate-200/70 dark:border-white/[0.06]"
      role="radiogroup"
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
          shadow-sm transition-transform duration-base ease-[var(--ease-out)] motion-reduce:transition-none"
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
             moment it lands, the same press SegTabs gives its options. */
          className={`relative z-10 flex-1 py-2 text-13 font-semibold rounded-full hit-slop [--hit-y:-4px] [--hit-x:0px]
            press press-fade active:opacity-60 ${
              value === o.value ? 'text-on-primary' : 'text-slate-500 dark:text-slate-400'
            }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
