import { KIND } from '@/shared/lib/tones'
import Tag from '@/shared/ui/Tag'

import { IconWarning } from './Shared'

// ── Small helpers ──────────────────────────────────────────────────────────────

export interface WarnBannerProps {
  title: React.ReactNode
  body: React.ReactNode
}

export function WarnBanner({ title, body }: WarnBannerProps) {
  return (
    <div
      className="flex items-start gap-3 px-4 py-3.5 rounded-2xl
      bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20"
    >
      <span className="text-amber-500 dark:text-amber-400 shrink-0 mt-0.5">
        <IconWarning />
      </span>
      <div>
        <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">{title}</p>
        <p className="text-xs text-amber-600/80 dark:text-amber-500 mt-0.5">{body}</p>
      </div>
    </div>
  )
}

export interface TypeBadgeProps {
  type: string | null | undefined
}

export function TypeBadge({ type }: TypeBadgeProps) {
  const kind = KIND[type as keyof typeof KIND]
  return <Tag tone={kind?.tag ?? 'neutral'}>{kind?.label ?? (type || '?')}</Tag>
}
