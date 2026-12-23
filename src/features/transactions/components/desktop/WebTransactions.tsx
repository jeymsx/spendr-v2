import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import db from '@/db/db'
import { postRefund } from '@/db/txHelpers'
import RefundSheet from '@/features/transactions/components/RefundSheet'
import TxDetailSheet from '@/features/transactions/components/TxDetailSheet'
import { useOpenTxRow } from '@/features/transactions/hooks/useOpenTxRow'
import { useTxFilterState } from '@/features/transactions/hooks/useTxFilterState'
import { useTxRowActions } from '@/features/transactions/hooks/useTxRowActions'
import { useTxTableColumns } from '@/features/transactions/hooks/useTxTableColumns'
import { useTxTableRows } from '@/features/transactions/hooks/useTxTableRows'
import { editTransaction } from '@/features/transactions/lib/editTransaction'
import { exportCsv } from '@/features/transactions/lib/exportTxCsv'
import { NO_FILTERS, avgPerDay, canRefundTx } from '@/features/transactions/lib/webTxTable'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { currencyOfTx } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { useToast } from '@/shared/providers/ToastContext'
import Btn from '@/shared/ui/desktop/Button'
import DataTable, { nextSort } from '@/shared/ui/desktop/DataTable'
import Dialog from '@/shared/ui/desktop/Dialog'
import { Empty, Stat } from '@/shared/ui/desktop/Display'
import { IDownload, IUpload, ITrash } from '@/shared/ui/desktop/Icons'
import Page from '@/shared/ui/desktop/Page'
import Panel from '@/shared/ui/desktop/Panel'
import { RowsSkeleton, StatsSkeleton } from '@/shared/ui/desktop/Skeletons'

import { TxBulkBar } from './TxBulkBar'
import { TxDrawer } from './TxDrawer'
import { TxFilterBar } from './TxFilterBar'

import type { Row } from '@/features/transactions/lib/webTxTable'
import type { RowKey } from '@/shared/ui/desktop/DataTable'

/**
 * Transactions on a computer: the ledger as a table.
 *
 * Every row the phone lists, with the phone's own rules (features/transactions/lib/search.ts for
 * the search, features/transactions/lib/shared.ts for the date ranges and what may
 * be refiled, features/accounts/lib/loans.ts to show a loan payment as the one row it was,
 * db/trash.ts to delete with Undo). What the desktop adds is what a table
 * is for: columns to sort by, filters in a bar, totals of whatever the
 * filters leave, many rows at once (refile, delete), a row's details in a
 * drawer beside the list, the keyboard, and the filtered rows as a CSV.
 *
 * `?q=` searches (the command palette sends it); `?tx=` opens a row.
 */

export default function WebTransactions() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [params, setParams] = useSearchParams()

  const txAll = useLiveQuery(() => db.transactions.orderBy('date').reverse().toArray(), [], undefined)
  const categories = useLiveQuery(() => db.categories.toArray(), [], undefined)
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])
  const trashCount = useLiveQuery(() => db.trash.count(), [], 0)

  const { search, setSearch, setSeenQ, q, filters, setFilters } = useTxFilterState(params)
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' })
  const [selected, setSelected] = useState<Set<string | number>>(new Set())
  const [confirmDelete, setConfirmDelete] = useState<Row[] | null>(null)
  const [sheet, setSheet] = useState<{ tx: Row; startWith: 'detail' | 'delete' } | null>(null)
  const [refundTx, setRefundTx] = useState<Row | null>(null)
  const [refunding, setRefunding] = useState(false)

  const { catMap, acctMap, folded, filtered, shown, totals, rows } = useTxTableRows({
    txAll,
    categories,
    accounts,
    q,
    filters,
    sort,
  })

  const narrowed =
    q !== '' || filters.type !== 'all' || filters.range !== 'all' || filters.accounts.length > 0 || !!filters.category
  const scope = narrowed ? 'Filtered' : 'All time'
  const filterKey = JSON.stringify([q, filters, sort])

  // The selection counts only rows still listed: a filter that hides a selected row unselects it.
  const liveSelected = useMemo(() => {
    const ids = new Set<RowKey | undefined>(shown.map(t => t.id))
    return new Set([...selected].filter(id => ids.has(id)))
  }, [shown, selected])
  const selectedRows = useMemo(() => shown.filter(t => liveSelected.has(t.id!)), [shown, liveSelected])

  // ?tx= opens that row beside the list.
  const { openId, openTx, openRow, closeRow } = useOpenTxRow(params, setParams, folded, txAll)

  const { trash, askDelete, refileRows } = useTxRowActions({
    txAll,
    showToast,
    setSelected,
    setSheet,
    setConfirmDelete,
  })

  const columns = useTxTableColumns(sort.key, catMap, acctMap, categories, refileRows)

  const loading = txAll === undefined || categories === undefined

  return (
    <Page
      title="Transactions"
      subtitle={
        loading
          ? ' '
          : `${filtered.length.toLocaleString('en-PH')} ${filtered.length === 1 ? 'transaction' : 'transactions'}${narrowed ? ' match' : ''}`
      }
      actions={
        <>
          {(trashCount ?? 0) > 0 && (
            <Btn variant="ghost" icon={<ITrash size={15} />} onClick={() => navigate('/transactions/deleted')}>
              Recently deleted <span className="d-cell-faint d-num">{trashCount}</span>
            </Btn>
          )}
          <Btn variant="secondary" icon={<IUpload size={15} />} onClick={() => navigate('/import')}>
            Import
          </Btn>
          <Btn
            variant="secondary"
            icon={<IDownload size={15} />}
            disabled={!filtered.length}
            onClick={() => exportCsv(shown, catMap)}
          >
            Export CSV
          </Btn>
        </>
      }
    >
      {loading ? (
        <StatsSkeleton />
      ) : (
        <div className="d-stats grid grid-cols-4 gap-5 mb-8">
          <Stat label="Spent" value={fmt(totals.spent)} note={scope} />
          <Stat label="Came in" value={fmt(totals.earned)} note={scope} />
          <Stat
            label="Net"
            value={`${totals.net < 0 ? '−' : totals.net > 0 ? '+' : ''}${fmt(Math.abs(totals.net))}`}
            tone={totals.net < 0 ? 'neg' : totals.net > 0 ? 'pos' : null}
            note={scope}
          />
          <Stat label="Daily average" value={fmt(avgPerDay(filtered, totals.spent))} note={scope} />
        </div>
      )}

      <Panel flush className="d-tx-table overflow-visible">
        {selectedRows.length > 0 ? (
          <TxBulkBar
            rows={selectedRows}
            categories={categories ?? []}
            onClear={() => setSelected(new Set())}
            onRefile={c => refileRows(selectedRows, c)}
            onDelete={() => askDelete(selectedRows)}
          />
        ) : (
          <TxFilterBar
            search={search}
            onSearch={v => {
              setSearch(v)
              if (params.get('q')) {
                const next = new URLSearchParams(params)
                next.delete('q')
                setParams(next, { replace: true })
                setSeenQ(null)
              }
            }}
            filters={filters}
            setFilters={setFilters}
            accounts={accounts ?? []}
            categories={categories ?? []}
            narrowed={narrowed}
            onClear={() => {
              setSearch('')
              setFilters(NO_FILTERS)
            }}
          />
        )}
        <div
          onKeyDown={e => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedRows.length) {
              e.preventDefault()
              askDelete(selectedRows)
            }
          }}
        >
          <DataTable
            label="Transactions"
            columns={columns}
            rows={loading ? [] : rows}
            rowKey={t => t.id!}
            sort={sort}
            onSort={key =>
              setSort(s =>
                nextSort(s, key, key === 'description' || key === 'category' || key === 'account' ? 'asc' : 'desc'),
              )
            }
            selected={liveSelected}
            onSelectedChange={setSelected}
            onRowClick={openRow}
            activeKey={openId}
            resetKey={filterKey}
            empty={
              loading ? (
                <RowsSkeleton />
              ) : narrowed ? (
                <Empty
                  art="notFound"
                  title="Nothing matches"
                  body="Try another search, or clear the filters."
                  action={
                    <Btn
                      size="sm"
                      onClick={() => {
                        setSearch('')
                        setFilters(NO_FILTERS)
                      }}
                    >
                      Clear filters
                    </Btn>
                  }
                />
              ) : (
                <Empty art="ledger" title="No transactions yet" body="Add one, or import a CSV." />
              )
            }
            footer={
              !loading && shown.length > 0
                ? showing => (
                    <tr>
                      {/* Every column but Amount, and the checkbox's. */}
                      <td colSpan={showing.length}>
                        <span className="d-cell-muted font-medium">
                          {shown.length.toLocaleString('en-PH')} {shown.length === 1 ? 'row' : 'rows'} ·{' '}
                          <span className="d-neg">{fmt(totals.spent)}</span>
                          {' spent · '}
                          <span className="d-pos">{fmt(totals.earned)}</span> in
                        </span>
                      </td>
                      <td className="is-num">
                        <span className={totals.net < 0 ? 'd-neg' : totals.net > 0 ? 'd-pos' : ''}>
                          {totals.net < 0 ? '−' : totals.net > 0 ? '+' : ''}
                          {fmt(Math.abs(totals.net))}
                        </span>
                      </td>
                    </tr>
                  )
                : null
            }
          />
        </div>
      </Panel>

      <TxDrawer
        tx={openTx}
        catMap={catMap}
        acctMap={acctMap}
        categories={categories ?? []}
        onClose={closeRow}
        onEdit={t => editTransaction(navigate, t, closeRow)}
        onDelete={t => askDelete([t])}
        onRefile={(t, c) => refileRows([t], c)}
        onRefund={t => setRefundTx(t)}
        refundable={!!openTx && canRefundTx(openTx, txAll ?? [])}
      />

      <Dialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title={
          confirmDelete && confirmDelete.length > 1
            ? `Delete ${confirmDelete.length} transactions?`
            : 'Delete this transaction?'
        }
        actions={
          <>
            <Btn onClick={() => setConfirmDelete(null)}>Cancel</Btn>
            <Btn
              variant="danger-solid"
              data-autofocus
              onClick={() => {
                const list = confirmDelete ?? []
                setConfirmDelete(null)
                closeRow()
                trash(list)
              }}
            >
              Delete
            </Btn>
          </>
        }
      >
        Kept in Recently deleted for 30 days. Linked refunds and fees go too.
      </Dialog>

      <RefundSheet
        open={!!refundTx}
        onClose={() => setRefundTx(null)}
        tx={refundTx}
        allTxs={txAll ?? []}
        accounts={accounts ?? []}
        saving={refunding}
        onRefund={async ({ amount, toAccount }) => {
          if (!refundTx) return
          setRefunding(true)
          try {
            await postRefund({ originalTxId: refundTx.txId!, amount, toAccount })
            showToast(`Refund of ${fmt(amount, currencyOfTx(refundTx))} logged`)
            setRefundTx(null)
          } catch (e) {
            console.error('[WebTransactions] refund failed:', e)
            showToast('Could not log the refund. Try again.', 'error')
          } finally {
            setRefunding(false)
          }
        }}
      />

      <TxDetailSheet
        open={!!sheet}
        onClose={() => setSheet(null)}
        transaction={sheet?.tx ?? null}
        accounts={accounts ?? []}
        categories={categories ?? []}
        startWith={sheet?.startWith ?? 'detail'}
        onEdit={t => editTransaction(navigate, t, () => setSheet(null))}
      />
    </Page>
  )
}
