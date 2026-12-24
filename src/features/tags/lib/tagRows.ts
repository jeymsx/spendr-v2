import { changeTags, restoreTags } from '@/db/tags'

import { canTag } from './tags'

import type { ToastValue } from '@/shared/providers/ToastContext'
import type { Transaction } from '@/types'

/** The tags every one of these entries has: what a menu for several of them shows as chosen. */
export function sharedTags(rows: readonly Transaction[]): string[] {
  const [first, ...rest] = rows.filter(canTag)
  return (first?.tags ?? []).filter(t => rest.every(r => r.tags?.includes(t)))
}

/** What several entries are called: "3 expenses", "2 transactions". */
export function entryWords(rows: readonly Transaction[]) {
  const word = rows.every(t => t.type === 'expense') ? 'expense' : 'transaction'
  return `${rows.length} ${word}${rows.length === 1 ? '' : 's'}`
}

/** What was done, as the toast says it. */
export function taggedWords(count: number, add: string[], remove: string[]) {
  if (add.length === 1 && !remove.length) return count > 1 ? `${count} tagged #${add[0]}` : `Tagged #${add[0]}`
  if (remove.length === 1 && !add.length) return `#${remove[0]} taken off${count > 1 ? ` ${count}` : ''}`
  return count > 1 ? `Tags changed on ${count}` : 'Tags changed'
}

/** Put tags on entries or take them off, and say so, with Undo. */
export async function tagRows(
  showToast: ToastValue['showToast'],
  rows: Transaction[],
  { add = [], remove = [] }: { add?: string[]; remove?: string[] },
) {
  try {
    const before = await changeTags(rows, { add, remove })
    if (!before.length) return
    showToast(taggedWords(rows.filter(canTag).length, add, remove), 'success', {
      actionLabel: 'Undo',
      onAction: async () => {
        try {
          await restoreTags(before)
          showToast('Put back')
        } catch (e) {
          console.error('[tags] undo failed:', e)
          showToast('Could not undo that. Try again.', 'error')
        }
      },
    })
  } catch (e) {
    console.error('[tags] change failed:', e)
    showToast('Could not change the tags. Try again.', 'error')
  }
}
