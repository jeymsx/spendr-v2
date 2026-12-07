import { celebrationOf } from '@/features/achievements/components/AchievementContext'
import { fmt } from '@/shared/lib/money/money'

import type { AchievementDef, TrackDef, TrackProgress, trackView } from './achievements'
import type { ChallengeCtx, ChallengeDef, ChallengeParams, ChallengeRow, Judged } from './challenges'

/* The shapes useAchievements() hands the pages (features/achievements/components/AchievementContext),
   as far as the pages read them. */

/** An achievement as the pages list it: its definition, and whether it is yours. */
export interface AchievementItem extends AchievementDef {
  hue: string
  earned: boolean
  earnedAt: string | null
}

/** A track as the pages list it: where it stands, and its levels laid out. */
export interface TrackItem extends TrackDef {
  hue: string
  progress: TrackProgress
  view: ReturnType<typeof trackView>
}

/** A challenge taken, with how it stands and what it is. */
export interface ChallengeItem extends ChallengeRow {
  judged: Judged
  def: ChallengeDef
}

/** A challenge on offer. */
export interface CatalogueItem {
  def: ChallengeDef
  running: boolean
  availability: ReturnType<ChallengeDef['available']>
  defaults: ChallengeParams
}

/** useAchievements(), as the pages read it. */
export interface AchievementsState {
  loading: boolean
  achievements: AchievementItem[]
  badges: AchievementItem[]
  tracks: TrackItem[]
  earnedCount: number
  total: number
  challenges: {
    active: ChallengeItem[]
    finished: ChallengeItem[]
    catalogue: CatalogueItem[]
    won: number
    max: number
  }
  ctx: ChallengeCtx | null
  startChallenge: (key: string, params?: ChallengeParams) => Promise<unknown>
  quitChallenge: (id: number) => Promise<void>
}

/** What the viewer shows for one achievement (viewerFor). */
export interface Viewing {
  item: NonNullable<ReturnType<typeof celebrationOf>>
  locked: boolean
  how: string
  progress: string | null
  remaining: number
}

/** "Sat 19 Sep", or with the year outside this one. `day` is 'YYYY-MM-DD'. */
export function fmtDay(day: string) {
  const d = new Date(`${day}T00:00:00`)
  return d.toLocaleDateString('en-PH', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}),
  })
}

/** A challenge's window in words: "Sat 19 – Sun 20 Sep", "Wed 16 Sep". */
export function fmtWindow(start: string, end: string) {
  if (start === end) return fmtDay(start)
  return `${fmtDay(start)} – ${fmtDay(end)}`
}

/**
 * What a challenge with a setting is about, where its figures alone would not
 * say: a cap's category. "₱420 of ₱1,000" is only half an answer. As judged,
 * so a category renamed since the cap was set shows its name now.
 */
export function challengeSubject(row: { judged?: { subject?: string } | null }): string | null {
  return row.judged?.subject || null
}

/** "26 Sep". */
export function fmtShort(iso: string | null | undefined) {
  const d = iso ? new Date(iso) : null
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-PH', { day: 'numeric', month: 'short' }) : ''
}

/**
 * A track's number the way its sentence reads it: "12 days", "134 entries",
 * "₱86,400.00".
 */
export function trackAmount(track: { key: string; unit: string }, n: number) {
  if (track.key === 'held') return fmt(n)
  const one =
    ({ days: 'day', entries: 'entry', months: 'month', goals: 'goal', won: 'won' } as Record<string, string>)[
      track.unit
    ] ?? track.unit
  if (track.unit === 'won') return `${n.toLocaleString('en-US')} won`
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : track.unit}`
}

/**
 * What the viewer shows for one achievement: the celebration's own shape,
 * plus - while it is locked - how it is earned and how far along you are.
 *
 * `def` is an entry of useAchievements().achievements; `track` its track, for
 * a milestone.
 */
export function viewerFor(def: AchievementItem, track?: TrackItem | null): Viewing {
  const item = celebrationOf(def, def.earnedAt)
  if (def.earned || !track || def.n == null)
    return { item, locked: !def.earned, how: def.how, progress: null, remaining: 0 }
  const shown = track.streak ? (track.progress.current ?? 0) : track.progress.value
  return {
    item,
    locked: true,
    how: def.how,
    progress: `${trackAmount(track, Math.min(shown, def.n))} of ${trackAmount(track, def.n)}`,
    remaining: 0,
  }
}
