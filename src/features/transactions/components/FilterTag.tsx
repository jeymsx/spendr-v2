export interface FilterTagProps {
  children: string
  onRemove: () => void
}

/**
 * One filter that is on, above the list. The whole tag takes it off: its ×
 * alone was 7px wide, and three of the four had no name to be read out.
 */
export default function FilterTag({ children, onRemove }: FilterTagProps) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove the ${children} filter`}
      className="relative hit-slop [--hit-y:-8px] [--hit-x:-4px] shrink-0 flex items-center gap-1.5 h-7 pl-3 pr-2.5 rounded-full
        text-12 font-semibold bg-primary/10 dark:bg-primary/20 press press-chip
        seg-active [--seg-color:var(--color-primary)]"
    >
      {children}
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="opacity-70"
        aria-hidden="true"
      >
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  )
}
