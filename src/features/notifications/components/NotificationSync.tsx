import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { recordNotifications, releaseSeenAt } from '@/db/notifications'
import { LAST_BACKUP_KEY } from '@/features/backup/lib/backupKey'
import useForecast from '@/features/insights/hooks/useForecast'
import { collectNotifications, freshBudgetToast, freshPayday } from '@/features/notifications/lib/notifications'
import useLeftToSpend from '@/features/payday/hooks/useLeftToSpend'
import { addDays } from '@/features/payday/lib/days'
import { freshPay } from '@/features/payday/lib/leftWords'
import { CURRENT_VERSION, WHATS_NEW_HEADLINE } from '@/features/settings/components/WhatsNewModal'
import { mondayOf, weekLook } from '@/features/week/lib/weekLook'
import { makeWayForPay, paySaidOn, WEEK_SUMMARY_KEY } from '@/features/week/lib/weekStore'
import { saidOn } from '@/features/week/lib/weekTime'
import { readTries, WEEK_TRIES_KEY } from '@/features/week/lib/weekTry'
import { useMeta, useTable, useRollover } from '@/shared/hooks/useTable'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import { useToast } from '@/shared/providers/ToastContext'

/** How often to look again while the app stays open, for the 9am items. */
const TICK_MS = 5 * 60 * 1000
/** A budget alert this recent is news, and gets a toast as well. */
const FRESH_MS = 2 * 60 * 1000
/** Long enough after a change for a burst of writes - an import, a sync - to finish. */
const SETTLE_MS = 800

/**
 * Keeps the notifications list current. Renders nothing.
 *
 * Mounted once, for every signed-in or signed-out session inside the app:
 * notifications are worked out on the device from the ledger, so they need
 * no account and no network. It recomputes shortly after anything they
 * depend on changes, every few minutes while the app is on screen - "due
 * today" is a 9am event, and the app may already be open at 9 - and when the
 * app comes back to the foreground. Not while it is hidden: nothing is
 * looking, and the next look catches up.
 *
 * A budget alert that has only just happened is shown as a toast too, which
 * is the moment it is useful: right after logging the expense that crossed
 * the line. Only in the tab on screen, and never over a toast with a button
 * on it - an Undo knocked off the screen by a budget alert is an Undo lost.
 * Pay that comes in is offered its plan the same way, once.
 */
export default function NotificationSync() {
  const { showToast } = useToast()
  // A ref, so a provider re-render handing out a new function is not a reason to recompute.
  const toastRef = useRef(showToast)
  useEffect(() => {
    toastRef.current = showToast
  }, [showToast])
  const navigate = useNavigate()
  const goRef = useRef(navigate)
  useEffect(() => {
    goRef.current = navigate
  }, [navigate])
  const mounted = useRef(true)
  // Set in the effect, not only cleared: React mounts twice in development.
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const accounts = useTable('accounts')
  const transactions = useTable('transactions')
  const recurring = useTable('recurring')
  const categories = useTable('categories')
  const badges = useTable('badges')
  const challenges = useTable('challenges')
  const wishes = useTable('wishes')
  const rollover = useRollover()
  // When a backup file was last saved here, for the reminder when it is old; null for never.
  const lastBackup = useMeta<string>(LAST_BACKUP_KEY)
  // The next 30 days, for the warning that money runs short or under the floor.
  const { forecast } = useForecast(30)
  // Pay that has just come in, for the once a payday the plan is offered.
  const left = useLeftToSpend()
  const payday = useMemo(() => {
    const landed = left && freshPay(left)
    return landed ? { landed, period: left.period } : null
  }, [left])
  // The week that just ended, unless it was turned off (features/week).
  const trips = useTable('trips')
  const weekSummary = useMeta<string>(WEEK_SUMMARY_KEY)
  const tries = useMeta<unknown>(WEEK_TRIES_KEY)
  const currency = useBaseCurrency()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const bump = () => {
      if (document.visibilityState === 'visible') setTick(n => n + 1)
    }
    const id = setInterval(bump, TICK_MS)
    document.addEventListener('visibilitychange', bump)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', bump)
    }
  }, [])

  useEffect(() => {
    if (
      [
        accounts,
        transactions,
        recurring,
        categories,
        badges,
        challenges,
        wishes,
        rollover,
        lastBackup,
        trips,
        weekSummary,
        tries,
      ].some(v => v === undefined)
    )
      return
    if (!forecast) return
    const t = setTimeout(async () => {
      const now = new Date()
      try {
        const seenAt = await releaseSeenAt(CURRENT_VERSION, now)
        const monday = mondayOf(now)
        // Without left to spend there is no knowing whether today is a payday.
        const look =
          weekSummary !== 'off' && left && transactions && categories
            ? weekLook({
                transactions,
                categories,
                recurring,
                trips,
                tries: readTries(tries),
                week: addDays(monday, -7),
                currency,
                now,
              })
            : null
        const candidates = collectNotifications({
          accounts,
          transactions,
          recurring,
          categories,
          badges,
          challenges,
          wishes,
          globalRollover: !!rollover,
          whatsNew: seenAt ? { version: CURRENT_VERSION, headline: WHATS_NEW_HEADLINE, at: seenAt } : null,
          forecast,
          payday,
          week: look && { look, on: saidOn(now, { period: left?.period, paidOn: await paySaidOn() }) },
          lastBackup,
          now,
        })
        /* The week goes last: one message a day from it and "Your pay is in",
           and pay is the one that cannot wait. */
        const fresh = await recordNotifications(
          candidates.filter(n => n.kind !== 'week'),
          now,
        )
        const weeks = candidates.filter(n => n.kind === 'week')
        // Neither may cost the pass its toast, so a failure here is only noted.
        const late = (e: unknown) => console.warn('[notifications] the week was not settled:', e)
        if (fresh.some(n => n.kind === 'payday')) await makeWayForPay(now).catch(late)
        else if (weeks.length) await recordNotifications(weeks, now).catch(late)
        /* Recorded is recorded: a newer pass will not offer these again, so
           a change that landed meanwhile must not swallow the toast. */
        if (!mounted.current || document.visibilityState !== 'visible') return
        /* One toast for the pass, not one per alert: the phone shows a single
           toast at a time, so several in a loop left only the last on screen. */
        const message = freshBudgetToast(fresh, now, FRESH_MS)
        if (message) toastRef.current(message, 'warning', { ifIdle: true })
        const pay = message ? null : freshPayday(fresh, now)
        if (pay?.url) {
          const { url } = pay
          toastRef.current(pay.title, 'success', {
            actionLabel: 'Plan it',
            onAction: () => goRef.current(url),
            ifIdle: true,
          })
        }
      } catch (e) {
        console.warn('[notifications] could not record:', (e as Error | undefined)?.message ?? e)
      }
    }, SETTLE_MS)
    return () => clearTimeout(t)
  }, [
    accounts,
    transactions,
    recurring,
    categories,
    badges,
    challenges,
    wishes,
    rollover,
    lastBackup,
    forecast,
    payday,
    left,
    trips,
    weekSummary,
    tries,
    currency,
    tick,
  ])

  return null
}
