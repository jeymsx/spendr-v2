import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import db from '@/db/db'
import { GETTING_STARTED_KEY, progressOf, stepsFrom } from '@/features/onboarding/lib/gettingStarted'
import { isBillRecurring } from '@/features/recurring/lib/recurring'
import { isIncome, isSpend } from '@/features/transactions/lib/flows'
import { useMeta, useTables } from '@/shared/hooks/useTable'

import type { Facts } from '@/features/onboarding/lib/gettingStarted'
import type { GettingStartedState } from '@/features/onboarding/lib/gettingStarted'
import type { Account, Category, MetaRow, Recurring, Transaction } from '@/types'

/**
 * What the ledger shows, for the Getting started list (features/onboarding/lib/gettingStarted.ts).
 */
export function factsFrom(
  accounts: readonly Account[],
  txs: readonly Transaction[],
  categories: readonly Category[],
  recurring: readonly Recurring[],
): Facts {
  return {
    accounts: accounts.length,
    spent: txs.some(t => t.type === 'expense' && isSpend(t)),
    earned: txs.some(t => t.type === 'inflow' && isIncome(t)),
    moved: txs.some(t => t.type === 'transfer'),
    budgeted: categories.some(c => (c.budget ?? 0) > 0 && c.type !== 'inflow' && c.type !== 'transfer'),
    bills: recurring.some(isBillRecurring),
  }
}

async function patchState(patch: Partial<GettingStartedState>) {
  const prev: Partial<GettingStartedState> =
    ((await db.meta.get(GETTING_STARTED_KEY)) as MetaRow<GettingStartedState> | undefined)?.value ?? {}
  const now = new Date().toISOString()
  await db.meta.put({
    key: GETTING_STARTED_KEY,
    value: { since: prev.since ?? now, ...prev, ...patch, updatedAt: now },
  })
}

/** Start the list on this device: the last step of setup calls this (features/onboarding/components/Onboarding.tsx). */
export const startGettingStarted = () => patchState({ since: new Date().toISOString(), hidden: false })

/** Bring it back - from the help centre, or for someone who never had one. */
export const showGettingStarted = () => patchState({ hidden: false })

/** Off Home and out of the notifications, until it is brought back. */
export const hideGettingStarted = () => patchState({ hidden: true })

/**
 * The Getting started list, as it stands.
 *
 * `ready` is false until both where the list stands and what the ledger shows
 * are known, so a page that waits for it never draws the list and then moves
 * everything under it, or draws "0 of 6" for a frame before the real count.
 */
export default function useGettingStarted() {
  const state = useMeta<GettingStartedState>(GETTING_STARTED_KEY)
  const on = !!state?.since && !state.hidden
  // Nothing is asked of the ledger for a list that is not there.
  const facts = useTables(
    ['accounts', 'transactions', 'categories', 'recurring'],
    (accounts, txs, categories, recurring) => (on ? factsFrom(accounts, txs, categories, recurring) : null),
    [on],
  )
  const steps = on && facts ? stepsFrom(facts) : null
  return {
    ready: state !== undefined && (!on || !!facts),
    ...progressOf(state, steps),
    steps: steps ?? [],
    hide: hideGettingStarted,
  }
}

/**
 * `?checklist=show` on the Notifications page: bring the list back, and take
 * the word off the address so a reload does not do it again. The help
 * centre's "Show the Getting started list" links here, on the phone and on a
 * computer alike.
 */
export function useShowChecklistParam() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const q = new URLSearchParams(search)
    if (q.get('checklist') !== 'show') return
    showGettingStarted()
    q.delete('checklist')
    const rest = q.toString()
    navigate({ pathname, search: rest ? `?${rest}` : '' }, { replace: true })
  }, [pathname, search, navigate])
}
