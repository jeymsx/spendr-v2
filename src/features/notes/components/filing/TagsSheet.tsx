import { useMemo, useState } from 'react'

import { IconAdd, IconClose } from '@/features/notes/components/Icons'
import { MAX_TAGS, TAG_MAX, normalizeTag, tagCounts } from '@/features/notes/lib/noteFiling'
import { setNoteTags } from '@/features/notes/lib/notes'
import Button from '@/shared/ui/Button'
import Field from '@/shared/ui/Field'
import Sheet from '@/shared/ui/Sheet'

import type { NoteRow } from '@/types'

export interface TagsSheetProps {
  open: boolean
  onClose: () => void
  note: NoteRow
  /** Every note, for the tags in use. */
  all: NoteRow[]
}

/**
 * One note's tags: the ones it has, with a way to take each off; a field to
 * add one; and the tags the other notes use, to add with a tap. Every change
 * is saved as it is made.
 */
export function TagsSheet({ open, onClose, note, all }: TagsSheetProps) {
  const id = note.id as number
  const tags = useMemo(() => note.tags ?? [], [note.tags])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setDraft('')
      setError(null)
    }
  }
  const suggestions = useMemo(
    () =>
      tagCounts(all)
        .filter(t => !tags.includes(t.tag))
        .slice(0, 12),
    [all, tags],
  )

  /** raw: one tag, or several with commas. */
  async function add(raw: string) {
    const made = raw.split(/[,\n]/).map(normalizeTag).filter(Boolean)
    if (!made.length) {
      setError(raw.trim() ? 'Use letters and numbers' : null)
      return
    }
    const next = [...tags]
    for (const t of made) if (!next.includes(t)) next.push(t)
    if (next.length > MAX_TAGS) {
      setError(`A note holds ${MAX_TAGS} tags at most`)
      return
    }
    await setNoteTags(id, next)
    setDraft('')
    setError(null)
  }
  const remove = (tag: string) =>
    setNoteTags(
      id,
      tags.filter(t => t !== tag),
    )

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Tags"
      footer={
        <Button block onClick={onClose}>
          Done
        </Button>
      }
    >
      <Field
        label="Add a tag"
        value={draft}
        maxLength={TAG_MAX + 8}
        placeholder="payday, ideas, to-buy"
        error={error}
        hint={error ? null : `${tags.length} of ${MAX_TAGS}`}
        right={
          draft.trim() ? (
            <button type="button" className="text-13 font-semibold text-primary" onClick={() => add(draft)}>
              Add
            </button>
          ) : null
        }
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          setDraft(e.target.value)
          setError(null)
        }}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add(draft)
          }
        }}
      />
      {tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="On this note">
          {tags.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => remove(t)}
              aria-label={`Remove ${t}`}
              className="press press-fade inline-flex items-center gap-1.5 h-8 pl-3 pr-2.5 rounded-full text-13 font-semibold bg-primary text-on-primary"
            >
              #{t} <IconClose size={13} />
            </button>
          ))}
        </div>
      )}
      {suggestions.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-12 font-semibold text-slate-500 dark:text-slate-400">Your tags</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map(s => (
              <button
                key={s.tag}
                type="button"
                onClick={() => add(s.tag)}
                aria-label={`Add ${s.tag}`}
                className="press press-fade inline-flex items-center gap-1.5 h-8 pl-3 pr-2.5 rounded-full text-13 font-semibold bg-slate-100 text-slate-600 dark:bg-white/[0.07] dark:text-slate-300"
              >
                #{s.tag} <IconAdd size={13} />
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  )
}
