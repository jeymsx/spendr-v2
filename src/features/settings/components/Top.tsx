import { toneHue } from '@/features/achievements/lib/achievements'
import { GlassBadge } from '@/shared/components/GlassArt'
import { IconTrophy } from '@/shared/components/Icons'
import { useTheme } from '@/shared/providers/ThemeContext'
import RowChevron from '@/shared/ui/RowChevron'

import { ProfileAvatar, RowIcon } from './Shared'

export interface ProfileRowProps {
  name: string
  email?: string | null
  currency: string
  onOpen: () => void
}

/**
 * The top of Settings: who you are, and the one thing on the page that is
 * not a setting.
 *
 * ── The profile, one row ──
 *
 * It was a large disc with your name in 28px under it, and with Achievements
 * it filled half the screen before the first setting. It is still the first
 * thing on the page and a little larger than a row, so it reads as whose page
 * this is; the settings start sooner.
 */
export function ProfileRow({ name, email, currency, onOpen }: ProfileRowProps) {
  const letter = (name || 'S').trim().charAt(0).toUpperCase() || 'S'
  return (
    <div className="px-5 pt-2 mb-3">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Edit profile, ${name}`}
        className="card w-full flex items-center gap-4 rounded-2xl px-4 py-3.5 text-left press"
      >
        <ProfileAvatar letter={letter} size={48} />
        <span className="flex-1 min-w-0">
          <span className="block truncate text-base font-bold text-slate-900 dark:text-white">{name}</span>
          <span className="mt-0.5 flex items-center gap-2 min-w-0">
            {email && <span className="min-w-0 truncate text-xs text-slate-500 dark:text-slate-400">{email}</span>}
            <span className="shrink-0 text-11 font-semibold px-2 py-0.5 rounded-full bg-primary/10 dark:bg-primary/20 accent-ink">
              {currency}
            </span>
          </span>
        </span>
        <span className="shrink-0 text-slate-400 dark:text-slate-500">
          <RowChevron />
        </span>
      </button>
    </div>
  )
}

/** What the card reads of the achievement state (features/achievements/components/AchievementContext). */
export interface AchievementsCardState {
  loading?: boolean
  earnedCount?: number
  total?: number
  tracks?: Array<{ key: string; view?: { prev?: { label?: string } | null } | null }>
  badges?: Array<{ earned?: boolean; glyph?: string; hue?: string }>
}

export interface AchievementsCardProps {
  state: AchievementsCardState | null | undefined
  onOpen: () => void
}

/**
 * Achievements, as the page's featured card rather than a row in Manage: it
 * is somewhere to go, not a setting, and the one place on this page with
 * something to look forward to. Two of your own medallions lean in from the
 * right over a wash of your accent - your top logging level, and your latest
 * badge - and the line under the name says where you stand.
 */
export function AchievementsCard({ state, onOpen }: AchievementsCardProps) {
  const { accentColor } = useTheme()
  const logging = (state?.tracks ?? []).find(t => t.key === 'logging')
  const level = logging?.view?.prev ?? null
  const badge = (state?.badges ?? []).find(b => b.earned) ?? null
  const counted = state && !state.loading
  const sub = counted ? `${state.earnedCount} of ${state.total} earned` : 'Challenges, milestones and badges'
  return (
    <div className="px-5 mb-8">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Achievements. ${sub}`}
        className="card relative w-full overflow-hidden rounded-2xl text-left press"
      >
        <span
          className="absolute inset-y-0 right-0 w-3/4 pointer-events-none"
          aria-hidden="true"
          style={{
            background: `linear-gradient(90deg, transparent, color-mix(in srgb, ${accentColor} 16%, transparent) 50%, color-mix(in srgb, ${accentColor} 32%, transparent))`,
          }}
        />
        <span
          className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center pointer-events-none"
          aria-hidden="true"
        >
          <span className="-mr-3 mt-6 -rotate-12">
            <GlassBadge
              glyph={badge?.glyph ?? 'target'}
              hue={badge?.hue ?? toneHue('indigo')}
              shape="hex"
              locked={!badge}
              size={56}
            />
          </span>
          <GlassBadge
            glyph="flame"
            hue={toneHue('orange')}
            shape="circle"
            level={level?.label ?? '3'}
            locked={!level}
            size={80}
            animate
            float
          />
        </span>
        <span className="relative flex items-center gap-4 px-4 py-6 pr-36">
          <RowIcon color="violet">
            <IconTrophy />
          </RowIcon>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-800 dark:text-white">Achievements</span>
            <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{sub}</span>
          </span>
        </span>
      </button>
    </div>
  )
}
