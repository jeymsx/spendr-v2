import { useState } from 'react'

import { useTagChoices } from '@/features/tags/hooks/useTagChoices'
import { roomFor } from '@/features/tags/lib/tags'
import { MAX_TAGS, normalizeTag, TAG_MAX } from '@/shared/lib/tagWords'
import Button from '@/shared/ui/Button'
import Chip from '@/shared/ui/Chip'
import Field from '@/shared/ui/Field'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'

export interface TagSheetProps {
  open: boolean
  onClose: () => void
  tags: string[]
  onChange: (tags: string[]) => void
  /** The entry's day, 'YYYY-MM-DD': what is on then comes first. */
  day: string
  title?: string
  /** A line under the title, for what the choice does not reach. */
  note?: string | null
  /** What the button at the end does, when it does more than close. */
  action?: { label: string; onClick: () => void; disabled?: boolean }
  /** Over another sheet, which has its own. */
  z?: number
}

/**
 * Choosing tags: find one or type a new one, then tap. What is chosen is
 * filled in, and stays where it is, so a second tap to undo a slip lands on
 * the same spot.
 */
export default function TagSheet({
  open,
  onClose,
  tags,
  onChange,
  day,
  title = 'Tags',
  note,
  action,
  z,
}: TagSheetProps) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  // Ones made here, which nothing carries yet, so they are not among the choices.
  const [made, setMade] = useState<string[]>([])
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setDraft('')
      setError(null)
      setMade([])
    }
  }

  const choices = useTagChoices(day, open ? draft : null)
  const typed = normalizeTag(draft)
  const on = choices.filter(c => c.on).map(c => c.tag)
  const used = choices.filter(c => !c.on).map(c => c.tag)
  const known = new Set([...on, ...used])
  const extra = [...new Set([...made, ...tags])].filter(t => !known.has(t) && t.includes(typed))
  const rest = [...extra, ...used]
  const isNew = !!typed && !known.has(typed) && !extra.includes(typed)

  function toggle(tag: string) {
    setError(null)
    if (tags.includes(tag)) {
      onChange(tags.filter(t => t !== tag))
      return
    }
    if (!roomFor(tags)) {
      setError(`${MAX_TAGS} tags at most`)
      return
    }
    onChange([...tags, tag])
  }

  function add() {
    if (!typed) {
      if (draft.trim()) setError('Use letters and numbers')
      return
    }
    if (!known.has(typed)) setMade(m => [typed, ...m])
    if (!tags.includes(typed)) toggle(typed)
    setDraft('')
  }

  const chips = (list: string[]) => (
    <div className="flex flex-wrap gap-2">
      {list.map(t => (
        <Chip key={t} on={tags.includes(t)} onClick={() => toggle(t)} className="max-w-full">
          <span className="truncate">#{t}</span>
        </Chip>
      ))}
    </div>
  )

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      z={z}
      footer={
        <Button block onClick={action ? action.onClick : onClose} disabled={action?.disabled}>
          {action?.label ?? 'Done'}
        </Button>
      }
    >
      <div className="flex flex-col gap-5 pb-2">
        {note && <p className="-mt-1 text-13 leading-snug text-slate-500 dark:text-slate-400 text-pretty">{note}</p>}
        <Field
          label="Find or add a tag"
          value={draft}
          maxLength={TAG_MAX + 8}
          placeholder="gifts"
          error={error}
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="done"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            setDraft(e.target.value)
            setError(null)
          }}
          onKeyDown={(e: React.KeyboardEvent) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            add()
          }}
        />
        {isNew && (
          <div>
            <SectionLabel>New</SectionLabel>
            <Chip onClick={add} className="max-w-full">
              <span className="truncate">Add #{typed}</span>
            </Chip>
          </div>
        )}
        {on.length > 0 && (
          <div>
            <SectionLabel>On now</SectionLabel>
            {chips(on)}
          </div>
        )}
        {rest.length > 0 && (
          <div>
            <SectionLabel>Your tags</SectionLabel>
            {chips(rest)}
          </div>
        )}
        {!typed && !on.length && !rest.length && (
          <p className="text-13 leading-snug text-slate-500 dark:text-slate-400 text-pretty">
            A tag groups spending across categories, like a trip or a birthday.
          </p>
        )}
      </div>
    </Sheet>
  )
}
