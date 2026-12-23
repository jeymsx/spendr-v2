import { fmtShort, trackAmount } from '@/features/achievements/lib/format'
import { GlassBadge } from '@/shared/components/GlassArt'
import Card from '@/shared/ui/Card'
import ProgressBar from '@/shared/ui/ProgressBar'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'

import type { AchievementItem, TrackItem } from '@/features/achievements/lib/format'

export interface MilestonesProps {
  tracks: TrackItem[]
  achievements: AchievementItem[]
  onOpen: (track: TrackItem) => void
}

export interface LevelsSheetProps {
  /** The track whose levels are listed; none closes the sheet. */
  track: TrackItem | null
  achievements: AchievementItem[]
  onClose: () => void
  onOpen: (def: AchievementItem, track: TrackItem) => void
}

export interface BadgesProps {
  badges: AchievementItem[]
  onOpen: (def: AchievementItem) => void
}

/** The two streaks lead the page as cards of their own (Streaks.tsx). */
const ON_TOP = new Set(['logging', 'nospend'])

/** How many of the nearest levels lead the list. */
const CLOSEST = 3

const ROW =
  'w-full text-left px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] active:bg-slate-50 dark:active:bg-white/[0.04]'
const LINE = 'border-t border-slate-100 dark:border-white/[0.07]'

/** What is left to a level, in its track's own words: "₱430.00 to go", "16 entries to go", "1 win to go". */
function toGo(track: TrackItem, n: number) {
  const left = Math.max(0, n - track.view.shown)
  if (track.unit === 'won') return `${left} ${left === 1 ? 'win' : 'wins'} to go`
  return `${trackAmount(track, left)} to go`
}

/**
 * Milestones: one row per track, the ones nearest their next level first.
 *
 * Each track used to be a card that said where it stood four ways - the
 * figure, the next level, a count of levels and all of them in a rail - so
 * eight of them ran to four screens, and the level that was ₱430 away was on
 * the sixth. A row says the one thing worth knowing, what is left to the next
 * level, and opening it lists every level (LevelsSheet).
 *
 * The streaks are not here: they are the two cards at the top of the page,
 * and opening one of those lists its levels the same way.
 */
export function Milestones({ tracks, achievements, onOpen }: MilestonesProps) {
  const names = new Map(achievements.map(a => [a.key, a.name]))
  const listed = tracks.filter(t => !ON_TOP.has(t.key))
  const ahead = listed.filter(t => t.view.next).sort((a, b) => b.view.share - a.view.share)
  const closest = ahead.filter(t => t.view.share > 0).slice(0, CLOSEST)
  const rest = [...ahead.filter(t => !closest.includes(t)), ...listed.filter(t => !t.view.next)]
  const group = (label: string, rows: TrackItem[]) =>
    rows.length > 0 && (
      <section>
        <SectionLabel inset="gutter" gap="loose">
          {label}
        </SectionLabel>
        <Card clip className="mx-5">
          {rows.map((track, i) => (
            <TrackRow
              key={track.key}
              track={track}
              nextName={track.view.next ? (names.get(track.view.next.key) ?? track.view.next.label) : null}
              onOpen={() => onOpen(track)}
              className={i ? LINE : ''}
            />
          ))}
        </Card>
      </section>
    )
  return (
    <div className="flex flex-col gap-6">
      {group('Closest', closest)}
      {group(closest.length ? 'Further off' : 'Milestones', rest)}
    </div>
  )
}

interface TrackRowProps {
  track: TrackItem
  nextName: string | null
  onOpen: () => void
  className?: string
}

function TrackRow({ track, nextName, onOpen, className = '' }: TrackRowProps) {
  const { view } = track
  const top = view.prev ?? view.next ?? view.tiers[0]
  return (
    <button type="button" onClick={onOpen} className={`${ROW} ${className}`}>
      <span className="flex items-center gap-3">
        <GlassBadge
          glyph={track.glyph}
          hue={track.hue}
          shape="circle"
          locked={!top.earned}
          size={44}
          className="-ml-1 shrink-0"
        />
        {/* Two lines, each sharing its own width, so a long second line never cuts the name short. */}
        <span className="flex-1 min-w-0 tabular-nums">
          <span className="flex items-baseline justify-between gap-2 font-semibold text-slate-800 dark:text-slate-100">
            <span className="min-w-0 text-14">{track.name}</span>
            <span className="shrink-0 text-13">{view.next ? toGo(track, view.next.n) : 'Every level reached'}</span>
          </span>
          <span className="flex items-baseline justify-between gap-2 mt-0.5 text-12 text-slate-500 dark:text-slate-400">
            <span className="min-w-0">{trackAmount(track, view.shown)}</span>
            {nextName && <span className="shrink-0">Next: {nextName}</span>}
          </span>
        </span>
      </span>
      <span className="block mt-2.5">
        <ProgressBar value={view.share * 100} color={track.hue} />
      </span>
    </button>
  )
}

/**
 * Every level of one track: the ones reached with the day they were, and what
 * is left to each of the others.
 *
 * A level opens the full view over this, where a reached one can be shared;
 * closing that comes back to the list.
 */
export function LevelsSheet({ track, achievements, onClose, onOpen }: LevelsSheetProps) {
  const byKey = new Map(achievements.map(a => [a.key, a]))
  return (
    <Sheet open={!!track} onClose={onClose} title={track?.name ?? ''}>
      {track && (
        <div className="pb-1">
          <p className="text-13 text-slate-500 dark:text-slate-400">
            {track.about}. {track.view.earnedCount} of {track.view.tiers.length} levels reached.
          </p>
          <div className="mt-3 -mx-2">
            {track.view.tiers.map(tier => {
              const def = byKey.get(tier.key)
              if (!def) return null
              const day = fmtShort(def.earnedAt)
              return (
                <button
                  key={tier.key}
                  type="button"
                  onClick={() => onOpen(def, track)}
                  className="w-full flex items-center gap-3 px-2 py-2 rounded-xl text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] active:bg-slate-50 dark:active:bg-white/[0.04]"
                >
                  <GlassBadge
                    glyph={track.glyph}
                    hue={track.hue}
                    shape="circle"
                    locked={!tier.earned}
                    size={44}
                    className="shrink-0"
                  />
                  <span
                    className={`flex-1 min-w-0 truncate text-14 font-semibold ${
                      tier.earned ? 'text-slate-800 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {def.name}
                  </span>
                  <span className="shrink-0 text-12 text-slate-500 dark:text-slate-400 tabular-nums">
                    {tier.earned ? `Reached${day ? ` ${day}` : ''}` : toGo(track, tier.n)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </Sheet>
  )
}

/**
 * Badges: the ones you have, three across, then the ones still to earn with
 * how each is earned.
 *
 * The locked ones were grey medallions in the same grid, and what they asked
 * for was a tap away on every one of them. Something to work toward has to say
 * what the work is, so they are rows now, and nothing here is a secret.
 */
export function Badges({ badges, onOpen }: BadgesProps) {
  const earned = badges.filter(b => b.earned)
  const locked = badges.filter(b => !b.earned)
  return (
    <div className="flex flex-col gap-6">
      {earned.length > 0 && (
        <section>
          <SectionLabel inset="gutter" gap="loose">
            Earned
          </SectionLabel>
          <div className="ach-earned px-5 grid grid-cols-3 gap-2 items-stretch">
            {earned.map(b => (
              <Card
                key={b.key}
                as="button"
                interactive
                onClick={() => onOpen(b)}
                className="flex flex-col items-center gap-1.5 px-1.5 pt-3 pb-3"
              >
                <GlassBadge glyph={b.glyph} hue={b.hue} shape="hex" size={76} />
                <span className="text-11 font-semibold leading-[1.25] text-center text-slate-700 dark:text-slate-200">
                  {b.name}
                </span>
              </Card>
            ))}
          </div>
        </section>
      )}
      {locked.length > 0 && (
        <section>
          <SectionLabel inset="gutter" gap="loose">
            Still to earn
          </SectionLabel>
          <Card clip className="ach-locked mx-5">
            {locked.map((b, i) => (
              <button
                key={b.key}
                type="button"
                onClick={() => onOpen(b)}
                className={`${ROW} flex items-center gap-3 ${i ? LINE : ''}`}
              >
                <GlassBadge glyph={b.glyph} hue={b.hue} shape="hex" locked size={44} className="-ml-1 shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-14 font-semibold text-slate-800 dark:text-slate-100">{b.name}</span>
                  <span className="block mt-0.5 text-12 leading-snug text-slate-500 dark:text-slate-400 text-pretty">
                    {b.how}
                  </span>
                </span>
              </button>
            ))}
          </Card>
        </section>
      )}
    </div>
  )
}
