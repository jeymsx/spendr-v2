import { forwardRef } from 'react'

import { ISearch, IX } from './Icons'

/**
 * The desktop's small controls: a segmented switch, underline tabs, a
 * search field, a key cap.
 */

/**
 * Two to five choices side by side, one on.
 */
export interface SegmentedProps<V extends string> {
  options: Array<{ value: V; label: React.ReactNode }>
  value: V
  onChange: (v: V) => void
  label?: string
  className?: string
}

export function Segmented<V extends string>({ options, value, onChange, label, className = '' }: SegmentedProps<V>) {
  return (
    <div className={`d-seg ${className}`} role="group" aria-label={label}>
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          className="d-seg-item"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/**
 * The same control where any number of its options can be on at once, each
 * pressed on its own - a set of switches that read as one. The last one on
 * cannot be turned off, unless `none` says an empty set is fine.
 */
export interface MultiSegmentedProps<V extends string> {
  options: Array<{ value: V; label: React.ReactNode }>
  value: V[]
  onChange: (v: V[]) => void
  label?: string
  className?: string
  none?: boolean
}

export function MultiSegmented<V extends string>({
  options,
  value,
  onChange,
  label,
  className = '',
  none = false,
}: MultiSegmentedProps<V>) {
  const toggle = (v: V) => {
    const on = value.includes(v)
    if (on && value.length === 1 && !none) return
    // In the options' own order, whatever order they were switched on in.
    onChange(options.map(o => o.value).filter(x => (x === v ? !on : value.includes(x))))
  }
  return (
    <div className={`d-seg ${className}`} role="group" aria-label={label}>
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          className="d-seg-item"
          aria-pressed={value.includes(o.value)}
          onClick={() => toggle(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Tabs under a page's header: the sections of one thing.
 */
export interface TabsProps<V extends string> {
  tabs: Array<{ value: V; label: React.ReactNode; count?: number }>
  value: V
  onChange: (v: V) => void
  label?: string
  className?: string
}

export function Tabs<V extends string>({ tabs, value, onChange, label, className = '' }: TabsProps<V>) {
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const at = tabs.findIndex(t => t.value === value)
    const next = tabs[(at + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
    onChange(next.value)
    const el = e.currentTarget.querySelector<HTMLElement>(`[data-tab="${next.value}"]`)
    el?.focus()
  }
  return (
    <div className={`d-tabs ${className}`} role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map(t => (
        <button
          key={t.value}
          type="button"
          role="tab"
          data-tab={t.value}
          aria-selected={t.value === value}
          tabIndex={t.value === value ? 0 : -1}
          className="d-tab"
          onClick={() => onChange(t.value)}
        >
          {t.label}
          {t.count != null && <span className="ml-1.5 d-cell-faint d-num">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

/**
 * A search field with its icon and a clear button.
 */
export interface SearchInputProps {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
  autoFocus?: boolean
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  label?: string
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { value, onChange, placeholder = 'Search', className = '', autoFocus, onKeyDown, label },
  ref,
) {
  return (
    <div className={`d-input-wrap ${className}`}>
      <ISearch size={15} />
      <input
        ref={ref}
        type="search"
        className="d-input"
        style={{ paddingRight: value ? 30 : undefined }}
        value={value}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        autoFocus={autoFocus}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Escape' && value) {
            e.stopPropagation()
            onChange('')
          }
          onKeyDown?.(e)
        }}
      />
      {value && (
        <button
          type="button"
          className="d-search-clear absolute right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[var(--d-text-3)] hover:bg-[var(--d-hover)] hover:text-[var(--d-text)]"
          aria-label="Clear search"
          onClick={() => onChange('')}
        >
          <IX size={13} />
        </button>
      )}
    </div>
  )
})

/** Ctrl on Windows and Linux, ⌘ on a Mac. */
export const MOD =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'
