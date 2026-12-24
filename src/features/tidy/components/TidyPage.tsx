import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

import CategoryTile from '@/features/categories/components/CategoryTile'
import { useTidy } from '@/features/tidy/hooks/useTidy'
import { alsoSpelled, categoryWord, entries, listOf } from '@/features/tidy/lib/tidyWords'
import { DedupeSheet } from '@/features/transactions/components/Dedupe'
import { TickMark } from '@/features/transactions/components/PickTick'
import { surveyDuplicates } from '@/features/transactions/lib/dedupeWrite'
import { IconWarning } from '@/shared/components/Icons'
import SubPage from '@/shared/components/SubPage'
import { useBack } from '@/shared/hooks/useBack'
import { useTable } from '@/shared/hooks/useTable'
import { rangeWords } from '@/shared/lib/months'
import { CAVEAT } from '@/shared/lib/tones'
import { isoToDateInput, toDateInput } from '@/shared/lib/txDate'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import { cx } from '@/shared/ui/cx'
import EmptyState from '@/shared/ui/EmptyState'
import ListRow from '@/shared/ui/ListRow'
import SectionLabel from '@/shared/ui/SectionLabel'
import TextButton from '@/shared/ui/TextButton'

import FixSheet from './FixSheet'

import type { Fix } from '@/features/tidy/lib/fixes'

const KINDS = [
  { kind: 'category', label: 'Category' },
  { kind: 'name', label: 'Name' },
] as const

const dayOf = (iso: string, today: string) => {
  const day = isoToDateInput(iso)
  return rangeWords({ from: day, to: day }, today)
}

export interface TidyPageProps {
  /** In Settings' right half on a computer: its button sits under the list, not where the phone's tabs are. */
  inPane?: boolean
}

/**
 * Tidy entries: old entries whose category or name does not match the rest of
 * the ledger (lib/fixes.ts), each with a tick, put right together with one
 * Undo. Sure ones come ticked. A row opens to the entries it stands for,
 * which is also where a suggestion is turned down for good.
 */
export default function TidyPage({ inPane = false }: TidyPageProps) {
  const back = useBack('/settings')
  const t = useTidy()
  const categories = useTable('categories', [])
  const count = useTable('transactions')?.length ?? 0
  const [openId, setOpenId] = useState<string | null>(null)
  const [today] = useState(() => toDateInput(new Date()))
  const open = t.fixes.find(f => f.id === openId) ?? null

  // Rows stored twice are Merge duplicates' to deal with, so they are only pointed to.
  const [copies, setCopies] = useState(0)
  const [merging, setMerging] = useState(false)
  useEffect(() => {
    if (merging) return
    let alive = true
    surveyDuplicates()
      .then(p => alive && setCopies(p.total))
      .catch(() => {
        /* Settings says so too */
      })
    return () => {
      alive = false
    }
  }, [merging])

  const catOf = useMemo(() => {
    const byName = new Map((categories ?? []).map(c => [`${c.type}|${c.name}`, c]))
    return (f: Fix) => {
      const name = f.kind === 'category' ? f.to : (f.rows[0].category ?? '')
      return byName.get(`${f.type}|${name}`) ?? (name ? { name } : null)
    }
  }, [categories])

  const act = (
    <Button
      block={!inPane}
      size={inPane ? 'md' : 'lg'}
      className={inPane ? 'min-w-44 px-6' : ''}
      disabled={!t.count}
      loading={t.busy}
      onClick={t.apply}
    >
      {t.count ? `Fix ${entries(t.count)}` : 'Pick at least one'}
    </Button>
  )

  return (
    <SubPage title="Tidy entries" onBack={back}>
      {!t.ready ? null : (
        <div className="px-5 flex flex-col gap-6">
          {!t.fixes.length ? (
            <EmptyState
              art="allClear"
              tone="good"
              title={count ? 'All tidy' : 'Nothing to tidy yet'}
              body={
                count
                  ? 'Every name and category matches the rest of your entries.'
                  : 'Once you have some entries, the ones that don’t match the rest show up here.'
              }
            />
          ) : (
            <p className={cx(!inPane && 'px-1', 'text-13 leading-snug text-slate-500 dark:text-slate-400 text-pretty')}>
              These don’t match the rest of your entries. Open one to look closer.
            </p>
          )}

          {KINDS.map(({ kind, label }) => {
            const list = t.fixes.filter(f => f.kind === kind)
            if (!list.length) return null
            const all = list.every(f => t.state(f) === true)
            return (
              <section key={kind} aria-label={label}>
                <SectionLabel
                  gap="loose"
                  action={
                    <TextButton size="sm" onClick={() => t.tick(list, !all)}>
                      {all ? 'Untick all' : 'Tick all'}
                    </TextButton>
                  }
                >
                  {label}
                </SectionLabel>
                <Card clip>
                  {list.map((f, i) => {
                    const state = t.state(f)
                    return (
                      <ListRow
                        key={f.id}
                        line={i < list.length - 1}
                        tile={<CategoryTile cat={catOf(f)} />}
                        title={f.name}
                        sub={
                          kind === 'category' ? (
                            <>
                              {listOf(f.from.map(categoryWord))} →{' '}
                              <span className="font-semibold text-slate-700 dark:text-slate-200">{f.to}</span>
                            </>
                          ) : (
                            alsoSpelled(f)
                          )
                        }
                        note={f.rows.length > 1 ? entries(f.rows.length) : dayOf(f.rows[0].date, today)}
                        onClick={() => setOpenId(f.id)}
                        action={
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={state === 'some' ? 'mixed' : state}
                            aria-label={`Fix ${f.name}`}
                            onClick={() => t.tick([f], state !== true)}
                            className="press press-icon tap-44 [--tap-gap:10px] rounded-full"
                          >
                            <TickMark on={state} />
                          </button>
                        }
                      />
                    )
                  })}
                </Card>
              </section>
            )
          })}

          {t.more > 0 && (
            <p className="px-1 text-center text-12 text-slate-500 dark:text-slate-400">
              {t.more} more will come up after these.
            </p>
          )}

          {copies > 0 && (
            <Card clip>
              <ListRow
                tile={
                  <CategoryTile color={CAVEAT}>
                    <span className="cat-glyph">
                      <IconWarning size={19} />
                    </span>
                  </CategoryTile>
                }
                title="Merge duplicates"
                sub={`${copies} row${copies === 1 ? '' : 's'} stored more than once`}
                opens
                onClick={() => setMerging(true)}
              />
            </Card>
          )}

          {/* Stays in view, or on a long list it would be a screen and a half down. */}
          {inPane && t.fixes.length > 0 && (
            <Card className="sticky bottom-5 z-10 flex items-center justify-between gap-4 py-3 pl-5 pr-3">
              <span className="text-13 text-slate-500 dark:text-slate-400 tabular-nums">
                {t.count} of {entries(t.found)} ticked
              </span>
              {act}
            </Card>
          )}
        </div>
      )}

      {!inPane &&
        t.fixes.length > 0 &&
        createPortal(
          <div className="pick-bar fixed bottom-0 inset-x-0 z-[55] px-5 pt-3 pb-4 border-t bg-white/90 border-slate-200/70 dark:bg-navy/90 dark:border-white/[0.06] backdrop-filter backdrop-blur-xl">
            {act}
          </div>,
          document.body,
        )}

      <FixSheet
        open={!!open}
        onClose={() => setOpenId(null)}
        fix={open}
        isOn={t.isOn}
        onToggle={t.toggle}
        onLeave={t.leave}
      />
      <DedupeSheet open={merging} onClose={() => setMerging(false)} />
    </SubPage>
  )
}
