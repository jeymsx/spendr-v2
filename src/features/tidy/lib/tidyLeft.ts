import db from '@/db/db'

import type { MetaRow } from '@/types'

/**
 * What the person said to leave as it is, so it is not offered again: the
 * marks in Fix.leave (./fixes.ts). Kept on this device and nowhere else. A
 * suggestion turned down on the phone and seen once more on the computer is a
 * small thing, and not worth a column.
 */
export const TIDY_LEFT_KEY = 'tidyLeft'

/** Far more than anyone turns down by hand; the oldest go first. */
const MOST = 1000

async function change(work: (marks: string[]) => string[]) {
  await db.transaction('rw', db.meta, async () => {
    const row = (await db.meta.get(TIDY_LEFT_KEY)) as MetaRow<string[]> | undefined
    await db.meta.put({ key: TIDY_LEFT_KEY, value: work(row?.value ?? []).slice(-MOST) })
  })
}

export const leaveThese = (marks: string[]) => change(was => [...was.filter(m => !marks.includes(m)), ...marks])
export const offerAgain = (marks: string[]) => change(was => was.filter(m => !marks.includes(m)))
