import db from '@/db/db'
import { recategorize, refile } from '@/db/txHelpers'

import type { Filed } from '@/db/tx/edits'
import type { Transaction } from '@/types'

/** The toast's options, as the toast takes them (shared/providers/ToastContext). */
export interface RefileToastOptions {
  actionLabel?: string
  onAction?: () => void
  duration?: number
}

/** showToast, as far as a refile uses it. */
export type RefileShowToast = (message: string, type?: string, options?: RefileToastOptions) => void

export interface AnnounceRefileArgs {
  /** what the move itself says ("Filed under Food") */
  message: string
  /** what recategorize returned */
  before: Filed[]
  /** where they went */
  category: string
  /** where they came from */
  from: string | null | undefined
  /** rows like it, still under `from` */
  others?: Transaction[]
  /** for the console */
  tag: string
}

/**
 * What a list says after a row is filed under another category: Undo, or -
 * when more rows like it are still under the old one (othersLike.ts) -
 * an offer to move them too. Taking it says how many moved, with an Undo
 * that puts every one of them back.
 *
 * The offer is a toast, not a question in the way: most refiles are one-offs,
 * and a sheet after each would be one tap too many. Its Undo is the one after
 * moving the others; a single refile can be undone from the tile again.
 *
 * The rows are read again when the offer is taken, so one edited or deleted
 * in the seconds between is left alone.
 *
 */
export function announceRefile(
  showToast: RefileShowToast,
  { message, before, category, from, others = [], tag }: AnnounceRefileArgs,
) {
  const undo = (rows: Filed[]) => () => {
    refile(rows).catch(e => console.error(`[${tag}] refile undo failed:`, e))
  }
  if (!others.length) {
    showToast(message, 'success', { actionLabel: 'Undo', onAction: undo(before) })
    return
  }
  // The count on the button, so the message stays one line on a phone.
  showToast(message, 'success', {
    actionLabel: `Move ${others.length} more`,
    onAction: async () => {
      try {
        const now = await db.transactions.bulkGet(others.map(o => o.id!))
        const still = now.filter((r): r is Transaction => !!r && r.category === from)
        const more = await recategorize(still, category)
        showToast(`${before.length + more.length} filed under ${category}`, 'success', {
          actionLabel: 'Undo',
          onAction: undo([...before, ...more]),
        })
      } catch (e) {
        console.error(`[${tag}] moving the others failed:`, e)
        showToast('Could not move the others. Try again.', 'error')
      }
    },
  })
}
