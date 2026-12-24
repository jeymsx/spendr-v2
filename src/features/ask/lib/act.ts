import db, { UNSYNCED } from '@/db/db'
import { restoreTrip, saveTrip } from '@/db/tags'
import { addWish, deleteWish, updateWish } from '@/db/wishes'
import { monthKey, planLimitSave } from '@/features/budget/lib/rollover'
import { nextRank } from '@/features/goals/lib/goals'
import { countAsSpending } from '@/features/payday/lib/countAsSpending'
import { deleteGoalRemote } from '@/sync/deletes'

import type { Action } from './answer'
import type { Category } from '@/types'

/**
 * Doing what an answer offered, once somebody has pressed it.
 *
 * Each writes the way its own page does, and gives back the way to undo it. No
 * money moves here: an expense is logged through its own list
 * (components/LogCard.tsx) or its own form.
 */

export type Undo = () => Promise<void>

/** The ones that write something. Opening a page, a form or a question is the caller's. */
export type Writes = Exclude<Action, { do: 'open' } | { do: 'form' } | { do: 'smart' } | { do: 'advice' }>

export const writes = (a: Action): a is Writes => !['open', 'form', 'smart', 'advice'].includes(a.do)

export async function act(action: Writes, { now, carryAll }: { now: Date; carryAll: boolean }): Promise<Undo> {
  switch (action.do) {
    case 'wish': {
      const id = await addWish({ name: action.name, price: action.price, coolDays: action.days }, now)
      return async () => void (await deleteWish(id))
    }
    case 'move-wish': {
      const was = (await db.wishes.get(action.id))?.coolUntil
      await updateWish(action.id, { coolUntil: action.until })
      return () => updateWish(action.id, { coolUntil: was })
    }
    case 'goal': {
      const at = now.toISOString()
      const id = (await db.goals.add({
        name: action.name,
        icon: '🎯',
        target: action.target,
        accounts: [],
        targetDate: action.by,
        priority: nextRank(await db.goals.toArray()),
        createdAt: at,
        updatedAt: at,
        archivedAt: null,
        synced: UNSYNCED,
      })) as number
      return async () => {
        const row = await db.goals.get(id)
        if (!row) return
        // Queued first: a sync that finds the goal gone has to find out why, or it puts it back.
        await deleteGoalRemote(row.name, row.syncId ?? null)
        await db.goals.delete(id)
      }
    }
    case 'limits': {
      const wanted = new Map(action.limits.map(l => [l.category, l.to]))
      const before = await db.transaction('rw', db.categories, async () => {
        const cats = (await db.categories.toArray()).filter(c => wanted.has(c.name) && c.type !== 'inflow')
        // The same write the Budget page makes, so what carries over and its first month stay right.
        const plan = planLimitSave({
          categories: cats,
          budgets: Object.fromEntries(cats.map(c => [String(c.id), wanted.get(c.name)!])),
          carry: {},
          globalDefault: carryAll,
          month: monthKey(now),
        })
        const was: Array<{ id: number; patch: Partial<Category> }> = []
        for (const { id, patch } of plan) {
          const cat = cats.find(c => c.id === id)
          if (id == null || !cat) continue
          // Only what is about to change, so an Undo leaves the rest of the row as it finds it.
          was.push({
            id,
            patch: Object.fromEntries(Object.keys(patch).map(k => [k, cat[k as keyof Category]])),
          })
          await db.categories.update(id, patch)
        }
        return was
      })
      return async () => {
        const stamp = new Date().toISOString()
        await db.transaction('rw', db.categories, async () => {
          for (const { id, patch } of before)
            await db.categories.update(id, { ...patch, updatedAt: stamp, synced: UNSYNCED })
        })
      }
    }
    case 'count': {
      const account = await db.accounts.get(action.id)
      if (!account) return async () => {}
      await countAsSpending(account)
      return async () =>
        void (await db.accounts.update(action.id, { role: account.role, updatedAt: new Date().toISOString() }))
    }
    case 'trip': {
      const was = await saveTrip(action.tag, { start: action.start, end: action.end, budget: action.budget })
      return () => restoreTrip(action.tag, was)
    }
  }
}
