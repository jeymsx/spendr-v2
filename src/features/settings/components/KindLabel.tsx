import { KIND_LABEL, type ReleaseKind } from '@/features/settings/lib/release'

export interface KindLabelProps {
  kind: ReleaseKind
}

/**
 * New, Improved or Fixed, beside a release note's title. Only New wears the
 * accent, so a long list shows at a glance where something was added.
 */
export default function KindLabel({ kind }: KindLabelProps) {
  const tone =
    kind === 'new'
      ? 'bg-primary/10 dark:bg-primary/20 accent-ink'
      : 'bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
  return (
    <span className={`shrink-0 text-11 font-semibold leading-4 px-2 py-0.5 rounded-full ${tone}`}>
      {KIND_LABEL[kind]}
    </span>
  )
}
