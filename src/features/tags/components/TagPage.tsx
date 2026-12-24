import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import BudgetMeter from '@/features/budget/components/BudgetMeter'
import CategoryTile from '@/features/categories/components/CategoryTile'
import { useTagPage } from '@/features/tags/hooks/useTagPage'
import { perDayWords, tagHeadline, tagSubline } from '@/features/tags/lib/tags'
import DayHeading from '@/features/transactions/components/DayHeading'
import { TxRow } from '@/features/transactions/components/FilterSheet'
import TxDetailSheet from '@/features/transactions/components/TxDetailSheet'
import { totalsByDay } from '@/features/transactions/lib/dayTotals'
import { editTransaction } from '@/features/transactions/lib/editTransaction'
import { groupByDate } from '@/features/transactions/lib/shared'
import SubPage from '@/shared/components/SubPage'
import { useBack } from '@/shared/hooks/useBack'
import { leaveThen } from '@/shared/lib/backGuard'
import { fmt } from '@/shared/lib/money/money'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import { ListEnd, useInfiniteList } from '@/shared/ui/InfiniteList'
import ListRow from '@/shared/ui/ListRow'
import SectionHeading from '@/shared/ui/SectionHeading'
import { SkeletonHero, SkeletonList } from '@/shared/ui/Skeleton'
import TextButton from '@/shared/ui/TextButton'

import MissedSheet from './MissedSheet'
import TripSheet from './TripSheet'

import type { Transaction } from '@/types'

/**
 * One tag: what it has cost, against its budget when it has one, where that
 * went, and the entries themselves.
 */
export default function TagPage() {
  const navigate = useNavigate()
  const { tag: param = '' } = useParams()
  const back = useBack('/budget')
  const page = useTagPage(param)
  const { tag, today, total, trip, money, rows, byCategory, missed, categories } = page
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState<Transaction | null>(null)

  const catMap = useMemo(() => Object.fromEntries(categories.map(c => [c.name, c])), [categories])
  const list = useInfiniteList(rows, { resetKey: tag })
  const days = useMemo(() => groupByDate(list.visible), [list.visible])
  const dayTotals = useMemo(() => totalsByDay(rows), [rows])
  const sub = tagSubline(total.net, money, trip, today)
  const perDay = perDayWords(money, trip, today)

  return (
    <SubPage
      title={`#${tag}`}
      onBack={back}
      action={
        page.exists && (
          <Button variant="tint" size="xs" className="shrink-0 px-4" onClick={() => setEditing(true)}>
            Edit
          </Button>
        )
      }
    >
      {page.loading ? (
        <div className="px-5">
          <SkeletonHero />
          <SkeletonList rows={5} />
        </div>
      ) : !page.exists ? (
        <EmptyState
          art="notFound"
          title={`Nothing has #${tag}`}
          body="Put a # in an expense’s description to tag it."
          action={
            <Button variant="tint" className="px-5" onClick={back}>
              Go back
            </Button>
          }
        />
      ) : (
        <>
          <section className="px-5 mt-2">
            <Card padding="md">
              <p className="text-28 font-bold tabular-nums leading-tight text-slate-900 dark:text-white truncate">
                {tagHeadline(total.net, money)}
              </p>
              {sub && <p className="mt-1 text-13 tabular-nums text-slate-500 dark:text-slate-400">{sub}</p>}
              {money && <BudgetMeter className="mt-4" pct={(total.net / money.budget) * 100} />}
              {perDay && <p className="mt-3 text-13 tabular-nums text-slate-500 dark:text-slate-400">{perDay}</p>}
              {!trip && (
                <TextButton size="sm" className="mt-3" onClick={() => setEditing(true)}>
                  Add dates or a budget
                </TextButton>
              )}
            </Card>
          </section>

          {byCategory.length > 0 && (
            <section className="px-5 mt-7">
              <SectionHeading inset="none">Where it went</SectionHeading>
              <Card clip>
                {byCategory.map((c, i) => (
                  <ListRow
                    key={c.category}
                    as={Link}
                    to={`/categories/${encodeURIComponent(c.category)}`}
                    tile={<CategoryTile cat={catMap[c.category]} />}
                    title={c.category}
                    sub={`${c.count} ${c.count === 1 ? 'expense' : 'expenses'}`}
                    value={fmt(c.spent)}
                    opens
                    line={i < byCategory.length - 1}
                  />
                ))}
              </Card>
            </section>
          )}

          <section className="mt-7">
            <div className="px-5">
              <SectionHeading
                inset="none"
                gap="none"
                action={
                  missed.length > 0 && (
                    <TextButton size="sm" onClick={() => setAdding(true)}>
                      Add past ones
                    </TextButton>
                  )
                }
              >
                Transactions
              </SectionHeading>
            </div>
            {rows.length === 0 ? (
              <EmptyState
                art="ledger"
                size="sm"
                title="Nothing yet"
                body={page.phase === 'on' ? 'What you log on its days starts with it.' : `Tag an expense with #${tag}.`}
              />
            ) : (
              <>
                {days.map(({ date, txs }) => (
                  <div key={date} className="pb-1">
                    <DayHeading date={date} totals={dayTotals.get(date)} />
                    <Card clip className="mx-5">
                      {txs.map((t, i) => (
                        <div key={t.id}>
                          <TxRow tx={t} catMap={catMap} onClick={setSelected} />
                          {i < txs.length - 1 && <Divider inset="glyph" />}
                        </div>
                      ))}
                    </Card>
                  </div>
                ))}
                <ListEnd list={list} />
              </>
            )}
          </section>
        </>
      )}

      <TripSheet
        open={editing}
        onClose={() => setEditing(false)}
        tag={tag}
        onSaved={now => {
          if (now !== tag) leaveThen(() => navigate(`/tags/${encodeURIComponent(now)}`, { replace: true }))
        }}
        onDeleted={() => leaveThen(back)}
      />
      <MissedSheet open={adding} onClose={() => setAdding(false)} tag={tag} rows={missed} />
      <TxDetailSheet
        open={!!selected}
        onClose={() => setSelected(null)}
        transaction={selected}
        accounts={page.accounts}
        categories={categories}
        onEdit={t => editTransaction(navigate, t, () => setSelected(null))}
      />
    </SubPage>
  )
}
