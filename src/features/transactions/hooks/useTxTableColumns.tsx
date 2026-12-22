import { useMemo } from 'react'

import { TxCategoryCell } from '@/features/transactions/components/desktop/TxCategoryCell'
import { shortDate, TxDescription, TxAccount, TxAmount } from '@/features/transactions/components/desktop/TxParts'
import { fmtTime } from '@/features/transactions/lib/shared'

import type { Row } from '@/features/transactions/lib/webTxTable'
import type { Column } from '@/shared/ui/desktop/DataTable'
import type { Account, Category } from '@/types'

/** The desktop table's columns: what each shows of a row, and which sort. */
export function useTxTableColumns(
  sortKey: string,
  catMap: Record<string, Category>,
  acctMap: Record<string, Account>,
  categories: Category[] | undefined,
  refileRows: (list: Row[], cat: Category) => Promise<void>,
) {
  return useMemo(
    (): Array<Column<Row>> => [
      {
        key: 'date',
        header: 'Date',
        width: 112,
        sortable: true,
        render: t => (
          <span className="d-cell-muted d-num whitespace-nowrap">
            {sortKey === 'date' ? fmtTime(t.date) : shortDate(t.date)}
          </span>
        ),
      },
      {
        key: 'description',
        header: 'Description',
        sortable: true,
        render: t => <TxDescription tx={t} catMap={catMap} />,
      },
      {
        key: 'category',
        header: 'Category',
        width: 190,
        optional: true,
        sortable: true,
        render: t => (
          <TxCategoryCell tx={t} categories={categories ?? []} catMap={catMap} onPick={c => refileRows([t], c)} />
        ),
      },
      {
        key: 'account',
        header: 'Account',
        width: 220,
        optional: true,
        sortable: true,
        render: t => <TxAccount tx={t} acctMap={acctMap} />,
      },
      {
        key: 'amount',
        header: 'Amount',
        width: 160,
        align: 'right',
        sortable: true,
        render: t => <TxAmount tx={t} />,
      },
    ],
    [sortKey, catMap, acctMap, categories, refileRows],
  )
}
