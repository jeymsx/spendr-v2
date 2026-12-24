import db from '@/db/db'
import { NUDGE_KEY, parseNudge } from '@/features/notifications/lib/nudge'
import { useMeta } from '@/shared/hooks/useTable'

/**
 * The daily check-in's setting, read and written. The rules are features/notifications/lib/nudge.ts.
 *
 * The stored value: 'HH:MM', 'off', null when never set, or undefined while
 * the database is still being read.
 */
export function useNudge(): string | null | undefined {
  return useMeta<string>(NUDGE_KEY)
}

/**
 * Turn the check-in on at a time, or off with null. Stamped, so the newer
 * choice wins when two devices disagree (sync.ts, pullPreferences).
 */
export async function setNudge(value: string | null) {
  const next = value && parseNudge(value) ? value : 'off'
  await db.meta.put({ key: NUDGE_KEY, value: next, updatedAt: new Date().toISOString() })
}
