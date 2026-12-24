import { isLoanPayment, unfoldLoanPayment } from '@/features/accounts/lib/loans'
import { csvCell } from '@/features/import/lib/export'
import { fmtTime } from '@/features/transactions/lib/shared'
import { amountDisplay } from '@/features/transactions/lib/txMoney'
import { txRowWords } from '@/features/transactions/lib/txRow'
import { txBase } from '@/shared/lib/money/fxContext'
import { isoToDateInput } from '@/shared/lib/txDate'

import type { GlyphCategory } from '@/features/transactions/lib/txRow'
import type { Row } from '@/features/transactions/lib/webTxTable'

/**
 * The rows on screen, as a CSV file: what a spreadsheet wants, in the
 * rows' own currencies, with the ledger's figure beside each.
 */
export function exportCsv(rows: Row[], catMap: Record<string, GlyphCategory>) {
  const head = [
    'Date',
    'Time',
    'Type',
    'Description',
    'Category',
    'Account',
    'From',
    'To',
    'Amount',
    'Currency',
    'Amount (base)',
    'Tags',
  ]
  // csvCell quotes every text cell and defuses a leading = + - @ (a description
  // of =HYPERLINK(...) would otherwise run in Excel); the amounts below are
  // numbers, so a negative one stays a number.
  const lines = [head.join(',')]
  for (const t of rows.flatMap(r => (isLoanPayment(r) ? [unfoldLoanPayment(r)] : [r]))) {
    const { sign, magnitude, currency } = amountDisplay(t)
    const signed = (sign === '−' ? -1 : 1) * magnitude
    lines.push(
      [
        isoToDateInput(t.date),
        fmtTime(t.date),
        t.type === 'inflow' ? 'income' : t.type,
        txRowWords(t, catMap[t.category as string]).title,
        t.type === 'transfer' ? '' : t.category,
        t.account ?? '',
        t.fromAccount ?? '',
        t.toAccount ?? '',
        Number(signed.toFixed(2)),
        currency,
        Number(((sign === '−' ? -1 : 1) * Math.abs(txBase(t))).toFixed(2)),
        (t.tags ?? []).join(' '),
      ]
        .map(csvCell)
        .join(','),
    )
  }
  // A byte-order mark first, so Excel reads the peso sign and accents as UTF-8.
  const blob = new Blob([String.fromCharCode(0xfeff) + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `spendr-transactions-${isoToDateInput(new Date().toISOString())}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
