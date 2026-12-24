import { useState } from 'react'

import { sharedTags, tagRows } from '@/features/tags/lib/tagRows'
import { canTag, sameTags } from '@/features/tags/lib/tags'
import { useToast } from '@/shared/providers/ToastContext'

import type { Transaction } from '@/types'

/**
 * Tags being chosen for some entries: what they all have now, what has been
 * chosen instead, and saving the difference. A tag only some of them have is
 * left alone unless it is chosen, so nothing is taken off by accident.
 */
export function useRowTags(rows: Transaction[]) {
  const { showToast } = useToast()
  const taggable = rows.filter(canTag)
  const [now, setNow] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  const changed = !sameTags(now, tags)

  /** Start from what they have. */
  const begin = () => {
    const has = sharedTags(rows)
    setNow(has)
    setTags(has)
  }
  const save = () =>
    tagRows(showToast, taggable, {
      add: tags.filter(t => !now.includes(t)),
      remove: now.filter(t => !tags.includes(t)),
    })

  return { taggable, tags, setTags, changed, save, begin }
}
