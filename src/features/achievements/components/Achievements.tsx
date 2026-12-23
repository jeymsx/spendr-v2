import { lazy, Suspense, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { viewerFor } from '@/features/achievements/lib/format'
import SubPage from '@/shared/components/SubPage'
import InfoButton from '@/shared/ui/InfoButton'
import Segmented from '@/shared/ui/Segmented'
import { SkeletonBadge } from '@/shared/ui/Skeleton'

import { useAchievements, challengeCelebration } from './AchievementContext'
import Challenges from './Challenges'
import { Badges, LevelsSheet, Milestones } from './Collection'
import Guide from './Guide'
import Streaks from './Streaks'

import type {
  AchievementItem,
  AchievementsState,
  ChallengeItem,
  TrackItem,
  Viewing,
} from '@/features/achievements/lib/format'

const Celebration = lazy(() => import('./Celebration'))

const TABS = [
  { value: 'challenges', label: 'Challenges' },
  { value: 'milestones', label: 'Milestones' },
  { value: 'badges', label: 'Badges' },
]

const tabOf = (v: string | null) => (TABS.some(t => t.value === v) ? (v as string) : 'challenges')

/**
 * Achievements: challenges, milestones and badges, under one roof.
 *
 * ── Why one page ──
 *
 * Badges ran out: twenty of them, and once you had the ones within reach
 * there was nothing ahead. Milestones keep going - every track has a next
 * level - and challenges are the part you choose. They are three views of one
 * idea (you did something with your money, and the app noticed), so they
 * share a page and a celebration, and the streaks that feed two of them lead
 * it, because a streak is the one number you can move today.
 *
 * ── What it is not ──
 *
 * The badges page said it, and it still holds: no ranking, no points, no one
 * to compare with, and nothing here nags. Missing a challenge costs nothing
 * but the challenge.
 *
 * The tab is in the URL (`?tab=badges`), so a link from a notification or
 * the old /badges route lands on the right one.
 */
export default function Achievements() {
  const state: AchievementsState = useAchievements()
  const [params] = useSearchParams()
  const urlTab = params.get('tab')
  const [tab, setTabState] = useState(() => tabOf(urlTab))
  /* A link that lands here while the page is already open - a notification
     tapped from the bell - moves the tab, as adjusting state in render: the
     one-render way, with nothing to clean up. */
  const [seenTab, setSeenTab] = useState(urlTab)
  if (urlTab !== seenTab) {
    setSeenTab(urlTab)
    setTabState(tabOf(urlTab))
  }
  const [viewing, setViewing] = useState<Viewing | null>(null)
  const [guide, setGuide] = useState(false)
  // The track whose levels are open, by key: the track itself changes with the ledger.
  const [levelsOf, setLevelsOf] = useState<string | null>(null)

  /* Written to the address with replaceState rather than through the router.
     A router navigation gives the location a new key, and both layouts put
     the scroll back to the top on a new key - so every tap on a tab jumped
     the page up by the height of the streaks. The router's own state object
     is kept, so Back still works. */
  const setTab = (v: string) => {
    setTabState(v)
    try {
      const url = new URL(window.location.href)
      url.searchParams.set('tab', v)
      window.history.replaceState(window.history.state, '', url)
    } catch {
      /* the tab still changes; the address just does not follow */
    }
  }

  const openDef = (def: AchievementItem, track?: TrackItem) => setViewing(viewerFor(def, track))
  const openTrack = (track: TrackItem) => setLevelsOf(track.key)
  const openWon = (row: ChallengeItem) => {
    const item = challengeCelebration(row)
    if (item) setViewing({ item, locked: false, how: '', progress: null, remaining: 0 })
  }

  return (
    <SubPage title="Achievements" action={<InfoButton title="How achievements work" onOpen={() => setGuide(true)} />}>
      {state.loading ? (
        <div className="px-5 pt-2 grid grid-cols-3 gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonBadge key={i} />
          ))}
        </div>
      ) : (
        <>
          <p className="px-5 -mt-1 mb-3 text-13 text-slate-500 dark:text-slate-400 text-center tabular-nums">
            {state.earnedCount} of {state.total} earned
            {state.challenges.won > 0
              ? ` · ${state.challenges.won} ${state.challenges.won === 1 ? 'challenge' : 'challenges'} won`
              : ''}
          </p>

          <Streaks tracks={state.tracks} onOpen={openTrack} />

          <div className="px-5 mt-5 mb-5">
            <Segmented options={TABS} value={tab} onChange={setTab} />
          </div>

          {tab === 'challenges' && (
            <Challenges state={state} categories={state.ctx?.categories ?? []} onViewWon={openWon} />
          )}
          {tab === 'milestones' && (
            <Milestones tracks={state.tracks} achievements={state.achievements} onOpen={openTrack} />
          )}
          {tab === 'badges' && <Badges badges={state.badges} onOpen={b => openDef(b)} />}
          <div className="h-6" />
        </>
      )}

      <Guide open={guide} onClose={() => setGuide(false)} state={state} />
      <LevelsSheet
        track={state.tracks.find(t => t.key === levelsOf) ?? null}
        achievements={state.achievements}
        onClose={() => setLevelsOf(null)}
        onOpen={openDef}
      />

      {viewing && (
        <Suspense fallback={null}>
          <Celebration
            key={viewing.item.id}
            item={viewing.item}
            mode="view"
            locked={viewing.locked}
            how={viewing.how}
            progress={viewing.progress}
            remaining={viewing.remaining}
            onClose={() => setViewing(null)}
          />
        </Suspense>
      )}
    </SubPage>
  )
}
