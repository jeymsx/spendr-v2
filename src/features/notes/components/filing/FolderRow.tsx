import ListRow from '@/shared/ui/ListRow'

interface FolderRowProps {
  label: string
  on?: boolean
  accent?: boolean
  danger?: boolean
  onPress: () => void
  children: React.ReactNode
}

export default function FolderRow({ label, on, accent = false, danger = false, onPress, children }: FolderRowProps) {
  return (
    <ListRow
      onClick={onPress}
      icon={children}
      title={label}
      tone={accent ? 'accent' : danger ? 'danger' : 'plain'}
      picked={on === undefined ? undefined : on}
    />
  )
}
