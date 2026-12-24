import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import MissedSheet from '@/features/tags/components/MissedSheet'
import TripSheet from '@/features/tags/components/TripSheet'
import { useTagPage } from '@/features/tags/hooks/useTagPage'
import { perDayWords } from '@/features/tags/lib/tags'
import { shortDate, TxAccount, TxAmount, TxDescription } from '@/features/transactions/components/desktop/TxParts'
import TxDetailSheet from '@/features/transactions/components/TxDetailSheet'
import { editTransaction } from '@/features/transactions/lib/editTransaction'
import { leaveThen } from '@/shared/lib/backGuard'
import { fmt } from '@/shared/lib/money/money'
import { rangeWords } from '@/shared/lib/months'
import Btn from '@/shared/ui/desktop/Button'
import DataTable from '@/shared/ui/desktop/DataTable'
import { CategoryTile, Empty, Progress, Stat } from '@/shared/ui/desktop/Display'
import { IChevronLeft, IEdit } from '@/shared/ui/desktop/Icons'
import Page from '@/shared/ui/desktop/Page'
import Panel from '@/shared/ui/desktop/Panel'
import { RowsSkeleton, StatsSkeleton } from '@/shared/ui/desktop/Skeletons'

import type { Transaction } from '@/types'

/** One tag on a computer: the phone's page (../TagPage.tsx) as figures, categories and a table. */
export default function WebTag() {
  const navigate = useNavigate()
  const { tag: param = '' } = useParams()
  const page = useTagPage(param)
  const { tag, today, loading, total, trip, money, rows, byCategory, missed, categories, accounts } = page
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState<Transaction | null>(null)
  const catMap = useMemo(() => Object.fromEntries(categories.map(c => [c.name, c])), [categories])
  const acctMap = useMemo(() => Object.fromEntries(accounts.map(a => [a.name, a])), [accounts])
  const days = trip ? rangeWords({ from: trip.start ?? '', to: trip.end ?? '' }, today) : null
  const phase = { ahead: 'Coming up', on: 'On now', over: 'Ended', open: ' ' }[page.phase]

  const back = (
    <Link to="/budget" className="inline-flex items-center gap-1 hover:text-[var(--d-text)]">
      <IChevronLeft size={13} />
      Budget
    </Link>
  )

  if (!loading && !page.exists) {
    return (
      <Page eyebrow={back} title={`#${tag}`}>
        <Panel>
          <Empty
            art="notFound"
            title={`Nothing has #${tag}`}
            body="Put a # in an expense’s description to tag it."
            action={<Btn onClick={() => navigate('/transactions')}>See transactions</Btn>}
          />
        </Panel>
      </Page>
    )
  }

  return (
    <Page
      eyebrow={back}
      title={`#${tag}`}
      actions={
        <>
          {missed.length > 0 && (
            <Btn variant="secondary" onClick={() => setAdding(true)}>
              Add past ones
            </Btn>
          )}
          <Btn variant="secondary" icon={<IEdit size={14} />} onClick={() => setEditing(true)}>
            {trip ? 'Edit' : 'Add dates or a budget'}
          </Btn>
        </>
      }
    >
      {loading ? (
        <StatsSkeleton />
      ) : (
        <div className="d-stats grid grid-cols-4 gap-5 mb-8">
          <Stat
            label="Spent"
            value={fmt(total.net)}
            note={
              money
                ? `${Math.round((total.net / money.budget) * 100)}% of its budget`
                : total.received > 0
                  ? `After ${fmt(total.received)} came in`
                  : ' '
            }
          >
            {money && (
              <Progress
                className="mt-3"
                value={money.pct}
                color={money.over ? 'var(--d-neg)' : money.pct >= 80 ? 'var(--d-warn)' : undefined}
              />
            )}
          </Stat>
          <Stat
            label={money ? (money.over ? 'Over' : 'Left') : 'Budget'}
            value={money ? fmt(Math.abs(money.left)) : '—'}
            tone={money?.over ? 'neg' : null}
            note={money ? (perDayWords(money, trip, today) ?? `Of ${fmt(money.budget)}`) : 'None set'}
          />
          <Stat label="Dates" value={days ?? '—'} note={days ? phase : 'None set'} />
          <Stat
            label="Transactions"
            value={rows.length.toLocaleString('en-PH')}
            note={rows[0]?.date ? `Last on ${shortDate(rows[0].date)}` : 'None yet'}
          />
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-5 items-start">
        <Panel title="Where it went" flush>
          {loading ? (
            <RowsSkeleton />
          ) : byCategory.length === 0 ? (
            <Empty art="ledger" size="sm" title="Nothing spent yet" />
          ) : (
            <ul className="pb-2">
              {byCategory.map(c => (
                <li key={c.category}>
                  <Link
                    to={`/categories/${encodeURIComponent(c.category)}`}
                    className="flex items-center gap-3 px-6 py-2.5 hover:bg-[var(--d-hover)]"
                  >
                    <CategoryTile cat={catMap[c.category] ?? { name: c.category }} size="sm" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-13 font-medium text-[var(--d-text)] truncate">{c.category}</span>
                      <span className="block text-12 d-cell-faint">
                        {c.count} {c.count === 1 ? 'expense' : 'expenses'}
                      </span>
                    </span>
                    <span className="text-13 font-semibold d-num text-[var(--d-text)]">{fmt(c.spent)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Transactions"
          meta={loading ? null : `${rows.length.toLocaleString('en-PH')} ${rows.length === 1 ? 'row' : 'rows'}`}
          flush
        >
          <DataTable
            label={`Transactions tagged ${tag}`}
            rows={rows}
            rowKey={t => t.id!}
            onRowClick={t => setSelected(t)}
            empty={
              loading ? (
                <RowsSkeleton />
              ) : (
                <Empty
                  art="ledger"
                  size="sm"
                  title="Nothing yet"
                  body={
                    page.phase === 'on' ? 'What you log on its days starts with it.' : `Tag an expense with #${tag}.`
                  }
                />
              )
            }
            columns={[
              {
                key: 'date',
                header: 'Date',
                width: 90,
                render: t => <span className="d-cell-muted d-num">{shortDate(t.date)}</span>,
              },
              { key: 'desc', header: 'Description', render: t => <TxDescription tx={t} catMap={catMap} /> },
              {
                key: 'acct',
                header: 'Account',
                width: 170,
                optional: true,
                render: t => <TxAccount tx={t} acctMap={acctMap} />,
              },
              { key: 'amt', header: 'Amount', width: 130, align: 'right', render: t => <TxAmount tx={t} /> },
            ]}
          />
        </Panel>
      </div>

      <TripSheet
        open={editing}
        onClose={() => setEditing(false)}
        tag={tag}
        onSaved={now => {
          if (now !== tag) leaveThen(() => navigate(`/tags/${encodeURIComponent(now)}`, { replace: true }))
        }}
        onDeleted={() => leaveThen(() => navigate('/budget', { replace: true }))}
      />
      <MissedSheet open={adding} onClose={() => setAdding(false)} tag={tag} rows={missed} />
      <TxDetailSheet
        open={!!selected}
        onClose={() => setSelected(null)}
        transaction={selected}
        accounts={accounts}
        categories={categories}
        onEdit={t => editTransaction(navigate, t, () => setSelected(null))}
      />
    </Page>
  )
}
