import { useState } from 'react'

import { useTagChoices } from '@/features/tags/hooks/useTagChoices'
import { entryWords, sharedTags, tagRows } from '@/features/tags/lib/tagRows'
import { canTag } from '@/features/tags/lib/tags'
import { normalizeTag, TAG_MAX } from '@/shared/lib/tagWords'
import { isoToDateInput, toDateInput } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import Popover, { MenuItem, MenuLabel, MenuSep, usePopover } from '@/shared/ui/desktop/Popover'

import type { PopoverProps } from '@/shared/ui/desktop/Popover'
import type { Transaction } from '@/types'

export interface TagMenuProps extends Pick<PopoverProps, 'trigger' | 'align'> {
  rows: Transaction[]
}

/**
 * The computer's menu of tags for one entry or several: a click puts a tag on
 * all of them, or takes it off when they all have it. Said in a toast, with
 * Undo, like every other change made from a menu.
 */
export default function TagMenu({ rows, trigger, align }: TagMenuProps) {
  return (
    <Popover role="menu" label="Tags" align={align} width={240} trigger={trigger}>
      <TagMenuItems rows={rows} />
    </Popover>
  )
}

function TagMenuItems({ rows }: { rows: Transaction[] }) {
  const { showToast } = useToast()
  const taggable = rows.filter(canTag)
  const choices = useTagChoices(isoToDateInput(taggable[0]?.date) || toDateInput(new Date()))
  const has = sharedTags(rows)
  const [adding, setAdding] = useState(!choices.length)
  const apply = (tag: string) => tagRows(showToast, taggable, has.includes(tag) ? { remove: [tag] } : { add: [tag] })

  return (
    <>
      <MenuLabel>{rows.length > 1 ? `Tag ${entryWords(taggable)}` : 'Tags'}</MenuLabel>
      {choices.length > 0 && (
        <div className="max-h-[300px] overflow-y-auto">
          {choices.map(c => (
            <MenuItem
              key={c.tag}
              checked={has.includes(c.tag)}
              hint={c.on ? 'On now' : undefined}
              onSelect={() => apply(c.tag)}
            >
              #{c.tag}
            </MenuItem>
          ))}
        </div>
      )}
      {choices.length > 0 && <MenuSep />}
      {adding ? (
        <NewTag onAdd={tag => !has.includes(tag) && apply(tag)} />
      ) : (
        <MenuItem keepOpen onSelect={() => setAdding(true)}>
          New tag
        </MenuItem>
      )}
    </>
  )
}

/** Where a new one is typed, in the place of the row that asked for it. */
function NewTag({ onAdd }: { onAdd: (tag: string) => void }) {
  const { close } = usePopover()
  const [draft, setDraft] = useState('')
  const tag = normalizeTag(draft)
  return (
    <form
      className="p-1"
      onSubmit={e => {
        e.preventDefault()
        if (!tag) return
        close()
        onAdd(tag)
      }}
    >
      <input
        className="d-input w-full"
        value={draft}
        autoFocus
        aria-label="New tag"
        placeholder="New tag"
        maxLength={TAG_MAX + 8}
        onChange={e => setDraft(e.target.value)}
        // The menu reads letters as a search through its rows; these are for the field.
        onKeyDown={e => {
          if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation()
        }}
      />
    </form>
  )
}
