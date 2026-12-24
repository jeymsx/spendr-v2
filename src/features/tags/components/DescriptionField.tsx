import { useId, useState } from 'react'

import { useTagChoices } from '@/features/tags/hooks/useTagChoices'
import { dropTyping, roomFor, takeTags, typingTag } from '@/features/tags/lib/tags'
import { IconHash, IconX } from '@/shared/components/Icons'
import { cleanTags } from '@/shared/lib/tagWords'
import { cx } from '@/shared/ui/cx'
import { fieldFrame } from '@/shared/ui/Field'
import SectionLabel from '@/shared/ui/SectionLabel'

import TagSheet from './TagSheet'

export interface DescriptionFieldProps {
  value: string
  onChange: (value: string) => void
  tags: string[]
  onTags: (tags: string[]) => void
  /** The entry's day, 'YYYY-MM-DD'. */
  day: string
}

/** As many as fit under the field without covering the next one whole. */
const SUGGESTED = 4

/**
 * An entry's description, and its tags inside the same field.
 *
 * A tag is the one thing on the form most entries go without, so it has no row
 * of its own: a # at the end of the line, which becomes the tag once there is
 * one. Typing it works too. "Taho #baguio" offers the tags you have as you
 * write, and the word leaves the description the moment it is finished.
 */
export default function DescriptionField({ value, onChange, tags, onTags, day }: DescriptionFieldProps) {
  const id = useId()
  const [sheet, setSheet] = useState(false)
  const [focused, setFocused] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [at, setAt] = useState(0)

  const typing = focused && !hidden && roomFor(tags) ? typingTag(value) : null
  const found = useTagChoices(day, typing)
    .filter(c => !tags.includes(c.tag))
    .slice(0, SUGGESTED)
    .map(c => c.tag)
  const options = typing && !found.includes(typing) && !tags.includes(typing) ? [...found, typing] : found
  const open = typing !== null && options.length > 0
  const active = Math.min(at, options.length - 1)

  const add = (more: string[]) => onTags(cleanTags([...tags, ...more]))

  function write(next: string) {
    setHidden(false)
    setAt(0)
    // A # word is a tag once a space ends it.
    if (/\s$/.test(next)) {
      const taken = takeTags(next)
      if (taken.tags.length) {
        add(taken.tags)
        onChange(taken.text ? `${taken.text} ` : '')
        return
      }
    }
    onChange(next)
  }

  function pick(tag: string) {
    add([tag])
    const left = dropTyping(value)
    onChange(left ? `${left} ` : '')
    setAt(0)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setAt((active + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length)
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      pick(options[active])
    } else if (e.key === 'Escape') {
      // Only the list: the form it is in closes on Escape too.
      e.preventDefault()
      e.stopPropagation()
      setHidden(true)
    }
  }

  function onBlur() {
    setFocused(false)
    const taken = takeTags(value)
    if (!taken.tags.length) return
    add(taken.tags)
    onChange(taken.text)
  }

  return (
    <div>
      <SectionLabel htmlFor={id}>Description</SectionLabel>
      <div className="relative">
        <div className={cx(fieldFrame(), 'pr-2')}>
          <input
            id={id}
            type="text"
            placeholder="Optional"
            value={value}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => write(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={onBlur}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-tags`}
            aria-autocomplete="list"
            aria-activedescendant={open ? `${id}-tag-${active}` : undefined}
            className="flex-1 bg-transparent text-sm text-slate-800 dark:text-white
              placeholder-slate-400 dark:placeholder-slate-500 outline-none min-w-0"
            maxLength={100}
          />
          {tags.length ? (
            <span className="shrink-0 flex items-center h-8 max-w-[55%] rounded-full bg-primary/[0.12] dark:bg-primary/[0.16] text-primary text-13 font-semibold">
              <button
                type="button"
                onClick={() => setSheet(true)}
                aria-label={`Tags: ${tags.join(', ')}`}
                className={cx(
                  'press press-fade h-8 min-w-0 flex items-center gap-1.5 pl-3',
                  tags.length === 1 ? 'pr-1' : 'pr-3',
                )}
              >
                <span className="truncate">#{tags[0]}</span>
                {tags.length > 1 && <span className="shrink-0">+{tags.length - 1}</span>}
              </button>
              {tags.length === 1 && (
                <button
                  type="button"
                  onClick={() => onTags([])}
                  aria-label={`Remove ${tags[0]}`}
                  className="press press-fade relative hit-slop [--hit-y:-8px] [--hit-x:0px] shrink-0 h-8 pl-1 pr-2.5 flex items-center"
                >
                  <IconX size={13} strokeWidth={2.2} />
                </button>
              )}
            </span>
          ) : (
            <button
              type="button"
              aria-label="Add a tag"
              onClick={() => setSheet(true)}
              className="press press-fade relative hit-slop shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400"
            >
              <IconHash size={17} />
            </button>
          )}
        </div>

        {/* Over what comes next, not above it: nothing on the form moves for it. */}
        {open && (
          <div
            id={`${id}-tags`}
            role="listbox"
            aria-label="Tags"
            className="menu-pop card-solid absolute left-0 top-full mt-2 z-20 w-60 max-w-full p-1.5 rounded-2xl"
            style={{ transformOrigin: '40px 0' }}
          >
            {/* design-ok: an option of a listbox, which the caret stays out of */}
            {options.map((t, i) => (
              <button
                key={t}
                id={`${id}-tag-${i}`}
                type="button"
                role="option"
                aria-selected={i === active}
                tabIndex={-1}
                // Before the press takes the focus out of the field, and the keyboard with it.
                onPointerDown={e => e.preventDefault()}
                onClick={() => pick(t)}
                className={cx(
                  'press press-fade w-full h-11 px-3 flex items-center gap-2 rounded-xl text-left text-15 font-medium text-slate-800 dark:text-slate-100',
                  i === active && 'bg-slate-100 dark:bg-white/[0.07]',
                )}
              >
                <span className="flex-1 min-w-0 truncate">#{t}</span>
                {!found.includes(t) && (
                  <span className="shrink-0 text-12 font-normal text-slate-500 dark:text-slate-400">New tag</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      <TagSheet open={sheet} onClose={() => setSheet(false)} tags={tags} onChange={onTags} day={day} />
    </div>
  )
}
