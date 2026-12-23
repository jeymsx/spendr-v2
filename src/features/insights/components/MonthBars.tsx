import Divider from '@/shared/ui/Divider'

const BARS_PX = 64

export interface MonthBarsProps {
  /** Newest first, as the list under it has them. */
  months: Array<{ key: string; label: string; change: number | null }>
  /** The key of the one still running, drawn paler. */
  current: string
  /** Spending past what came in is amber across the app; net worth going down is red. */
  loss?: 'red' | 'amber'
}

/**
 * The change in each month as a bar, oldest on the left, over the list that
 * gives the figures - the shape of the months before the numbers.
 * Gains rise from the zero line and losses hang from it, on one scale, and
 * the line sits where the largest of each just fits: in the middle always, a
 * small loss left half the chart empty. This month is paler: it is not over.
 */
export default function MonthBars({ months, current, loss = 'red' }: MonthBarsProps) {
  const cols = [...months].reverse()
  const changes = cols.map(m => m.change ?? 0)
  const up = Math.max(0, ...changes)
  const down = Math.max(0, ...changes.map(c => -c))
  if (cols.length < 2 || !(up + down > 0.005)) return null
  // A sliver of room at least, for the 3px the smallest bar is drawn at.
  const share = (up / (up + down)) * BARS_PX
  const zero = Math.round(up <= 0.005 ? 0 : down <= 0.005 ? BARS_PX : Math.min(BARS_PX - 3, Math.max(3, share)))
  const fall = loss === 'amber' ? 'bg-amber-500 dark:bg-amber-400' : 'bg-red-500 dark:bg-red-400'
  return (
    <>
      <div className="px-4 pt-4 pb-3" aria-hidden="true">
        <div className="relative flex gap-2" style={{ height: BARS_PX }}>
          {/* design-ok: a chart's zero line, not a divider between rows */}
          <span className="absolute inset-x-0 h-px bg-slate-200 dark:bg-white/10" style={{ top: zero }} />
          {cols.map((m, i) => {
            const c = changes[i]
            const room = c > 0 ? zero : BARS_PX - zero
            const h = Math.abs(c) < 0.005 ? 0 : Math.max(3, (Math.abs(c) / (c > 0 ? up : down)) * room)
            return (
              <span key={m.key} className="relative flex-1">
                {h > 0 && (
                  <span
                    className={`grow-y absolute inset-x-0 mx-auto max-w-[28px] ${
                      c > 0 ? 'rounded-t-md bg-emerald-500 dark:bg-emerald-400' : `rounded-b-md ${fall}`
                    }${m.key === current ? ' opacity-50' : ''}`}
                    style={{
                      height: h,
                      top: c > 0 ? zero - h : zero,
                      transformOrigin: c > 0 ? 'bottom' : 'top',
                      animationDelay: `${i * 45}ms`,
                    }}
                  />
                )}
              </span>
            )
          })}
        </div>
        <div className="mt-2 flex gap-2">
          {cols.map(m => (
            <span
              key={m.key}
              className={`flex-1 text-center text-10 tabular-nums ${
                m.key === current
                  ? 'font-semibold text-slate-600 dark:text-slate-300'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {m.label}
            </span>
          ))}
        </div>
      </div>
      <Divider />
    </>
  )
}
