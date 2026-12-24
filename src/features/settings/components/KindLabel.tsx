import { KIND_LABEL, type ReleaseKind } from '@/features/settings/lib/release'
import Tag from '@/shared/ui/Tag'

export interface KindLabelProps {
  kind: ReleaseKind
}

/**
 * New, Improved or Fixed, beside a release note's title. Only New wears the
 * accent, so a long list shows at a glance where something was added.
 */
export default function KindLabel({ kind }: KindLabelProps) {
  return <Tag tone={kind === 'new' ? 'accent' : 'neutral'}>{KIND_LABEL[kind]}</Tag>
}
