import db from '@/db/db'
import { markRead } from '@/db/notifications'

/** The last year whose Wrapped this device has announced, or opened. */
export const YEAR_SEEN_KEY = 'yearWrappedSeen'

/**
 * This device knows the year's Wrapped is ready: the pop-up was answered, or
 * the story was opened some other way first. Kept per device, as What's New
 * is. The bell's own line is read with it: the same news, not twice.
 */
export async function markYearSeen(year: number) {
  try {
    await db.meta.put({ key: YEAR_SEEN_KEY, value: year })
    await markRead([`recap:${year}-12`])
  } catch (e) {
    console.warn('[wrapped] could not record', e)
  }
}
