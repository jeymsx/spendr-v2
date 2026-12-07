import { IconTick } from '@/features/notes/components/Icons'

interface FolderRowProps {
  label: string
  on?: boolean
  accent?: boolean
  danger?: boolean
  onPress: () => void
  children: React.ReactNode
}

export default function FolderRow({
  label,
  on = false,
  accent = false,
  danger = false,
  onPress,
  children,
}: FolderRowProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={`press press-fade w-full flex items-center gap-3 px-4 py-3.5 text-left text-14 font-medium active:bg-slate-50 dark:active:bg-white/[0.04]
        ${accent ? 'text-primary' : danger ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-100'}`}
    >
      <span className={accent || danger ? '' : 'text-slate-500 dark:text-slate-400'}>{children}</span>
      <span className="flex-1 min-w-0 truncate">{label}</span>
      {on && (
        <span className="text-primary">
          <IconTick size={18} />
        </span>
      )}
    </button>
  )
}
