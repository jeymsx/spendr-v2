import { IconFolder } from '@/features/notes/components/Icons'

export interface FilingPillsProps {
  folderName: string | null
  tags: string[]
  onFolder: () => void
  onTags: () => void
}

/**
 * Where an open note is filed, under its date: its folder and its tags, each
 * opening the sheet that changes it. Nothing at all for a note with neither.
 */
export function FilingPills({ folderName, tags, onFolder, onTags }: FilingPillsProps) {
  if (!folderName && !tags.length) return null
  const pill = 'press press-fade inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-12 font-semibold'
  return (
    <div className="px-5 mb-3 flex flex-wrap justify-center gap-1.5">
      {folderName && (
        <button
          type="button"
          onClick={onFolder}
          className={`${pill} bg-primary/[0.08] text-primary dark:bg-primary/[0.14]`}
        >
          <IconFolder size={13} /> {folderName}
        </button>
      )}
      {tags.map(t => (
        <button
          key={t}
          type="button"
          onClick={onTags}
          className={`${pill} bg-slate-100 text-slate-600 dark:bg-white/[0.07] dark:text-slate-300`}
        >
          #{t}
        </button>
      ))}
    </div>
  )
}
