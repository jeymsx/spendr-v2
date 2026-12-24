import { useState } from 'react'

import { useRowTags } from '@/features/tags/hooks/useRowTags'
import { entryWords } from '@/features/tags/lib/tagRows'
import { isoToDateInput, toDateInput } from '@/shared/lib/txDate'

import TagSheet from './TagSheet'

import type { Transaction } from '@/types'

export interface TagRowsSheetProps {
  open: boolean
  onClose: () => void
  rows: Transaction[]
  /** Called once the tags are saved. */
  onDone?: () => void
}

/**
 * Tags for several entries at once. What is filled in is on all of them, so
 * tapping one that only some have puts it on the rest.
 */
export default function TagRowsSheet({ open, onClose, rows, onDone }: TagRowsSheetProps) {
  const [wasOpen, setWasOpen] = useState(false)
  const { taggable, tags, setTags, changed, save, begin } = useRowTags(rows)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) begin()
  }
  const left = rows.length - taggable.length
  return (
    <TagSheet
      open={open}
      onClose={onClose}
      title={rows.length > 1 ? `Tag ${entryWords(taggable)}` : 'Tags'}
      note={
        left > 0
          ? `${left === 1 ? 'One transfer is' : `${left} transfers are`} left out. Transfers have no tags.`
          : null
      }
      tags={tags}
      onChange={setTags}
      day={isoToDateInput(taggable[0]?.date) || toDateInput(new Date())}
      action={{
        label: 'Save',
        disabled: !changed,
        onClick: () => {
          onClose()
          save()
          onDone?.()
        },
      }}
    />
  )
}
