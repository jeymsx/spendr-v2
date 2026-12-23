import { useState, useEffect } from 'react'
import { Fragment } from 'react'
import { Link } from 'react-router-dom'

import { AccountChip } from '@/features/accounts/components/AccountPickerSheet'
import { fmt } from '@/shared/lib/money/money'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import ProgressBar from '@/shared/ui/ProgressBar'

import type { AccountShare } from '@/features/insights/hooks/useInsightsData'

// ── Account Breakdown ──────────────────────────────────────────────────────────

export interface AccountBreakdownProps {
  data: AccountShare[]
  total: number
  animKey: string
}

/**
 * Each account's share of the period's spending, as bars - and each a way
 * to its own page, where the balance and the history are.
 */
export function AccountBreakdown({ data, total, animKey }: AccountBreakdownProps) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    // A deliberate two-pass paint: the bars mount at zero, then a
    // frame later transition to their real width. Deriving `ready`
    // during render would skip the frame the animation needs.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(false)
    let t = 0
    const raf = requestAnimationFrame(() => {
      t = window.setTimeout(() => setReady(true), 60)
    })
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(t)
    }
  }, [animKey])

  if (!data.length) return null
  const max = Math.max(...data.map(d => d.value), 1)

  return (
    <Card padding="none" className="mx-5 overflow-hidden">
      {data.map((d, i) => {
        const share = total > 0 ? Math.round((d.value / total) * 100) : 0
        const body = (
          <div className="flex items-center gap-3">
            {/* The account as its card, the way the picker and every
                transaction sheet draw it. */}
            {d.acct ? (
              <AccountChip acct={d.acct} size="sm" />
            ) : (
              /* An account that has since been deleted still has spending
                   against it, and no card to draw. */
              <span
                className="w-[40px] h-[28px] rounded-lg shrink-0 border border-dashed border-slate-300 dark:border-white/20"
                aria-hidden="true"
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-13 font-semibold text-slate-800 dark:text-white truncate">{d.name}</span>
                <span className="text-13 font-semibold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                  {fmt(d.value)}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2.5">
                <ProgressBar className="flex-1" value={ready ? (d.value / max) * 100 : 0} color={d.color} />
                <span className="w-9 text-right text-11 font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {share}%
                </span>
              </div>
            </div>
          </div>
        )
        return (
          <Fragment key={i}>
            {i > 0 && <Divider inset="row" />}
            {d.acct?.id != null ? (
              <Link to={`/accounts/${d.acct.id}`} className="row-press block px-4 py-3">
                {body}
              </Link>
            ) : (
              <div className="px-4 py-3">{body}</div>
            )}
          </Fragment>
        )
      })}
    </Card>
  )
}
