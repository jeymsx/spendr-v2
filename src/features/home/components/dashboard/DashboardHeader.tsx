import { ContextHint, getGreeting } from '@/features/home/components/Shared'
import { IconSettings } from '@/features/home/components/Tiles'
import BellButton from '@/features/notifications/components/BellButton'
import IconButton from '@/shared/ui/IconButton'

import type { ContextHintValue } from '@/features/home/components/Shared'

export interface DashboardHeaderProps {
  userMetaLoaded: boolean
  userName: string
  hint: ContextHintValue
  onGreeting: () => void
  onSettings: () => void
}

/** Home's greeting, its hint, and the bell and Settings discs. */
export default function DashboardHeader({
  userMetaLoaded,
  userName,
  hint,
  onGreeting,
  onSettings,
}: DashboardHeaderProps) {
  return (
    <>
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      {/* items-start, not items-center: this is the one header whose left
          side is two lines, and centring the Settings chip against both of
          them dropped it ~8px below where the same chip sits on every other
          page. Aligned to the top, it lands on the same line as the back
          button on Budget, Goals and the rest. */}
      <header className="flex items-start justify-between gap-3 px-5 pt-safe-header pb-2">
        {/* A long name wraps; it used to push Settings off the screen. */}
        <div className="min-w-0 wrap-anywhere">
          <h1 className="text-xl tracking-tight text-slate-500 dark:text-slate-400">
            {/* Nothing says it is a button, on purpose: it is a thing to find. */}
            <button
              type="button"
              onClick={onGreeting}
              className="text-left cursor-default select-none"
              style={{ cursor: 'default' }}
            >
              {getGreeting()},{' '}
              <span
                className={`font-semibold text-slate-900 dark:text-white transition-opacity duration-quick ${userMetaLoaded ? 'opacity-100' : 'opacity-0'}`}
              >
                {userName}
              </span>
              !
            </button>
          </h1>
          <ContextHint hint={hint} />
        </div>
        {/* Two discs of the same paint and size, so the pair reads as one
            row. The bell took the badges trophy's place - see BellButton. */}
        {/* No way into Notes here, on purpose: for now it is found by a swipe
            in from the right edge, in the installed iPhone app
            (app/phone/useNotesEdge.ts). */}
        <div className="flex items-center gap-1.5 shrink-0">
          <BellButton />
          <IconButton label="Settings" onClick={onSettings}>
            <IconSettings />
          </IconButton>
        </div>
      </header>
    </>
  )
}
