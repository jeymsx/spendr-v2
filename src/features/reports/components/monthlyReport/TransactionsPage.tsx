import { Page, View, Text } from '@react-pdf/renderer'

import { fmt, getWeekGroup, MONTH_NAMES, MONTH_SHORT, weekGroupLabel } from '@/features/reports/lib/pdfFormat'
import { currencyOfTx } from '@/shared/lib/money/fxContext'

import { HeaderBar, ReportFooter } from './ReportChrome'
import { GRAY_TEXT, GREEN, MUTED, RED, WHITE, styles } from './styles'

import type { PdfColors } from '@/features/reports/lib/pdfColors'
import type { MonthlyReportProps } from '@/features/reports/lib/reportTypes'
import type { Transaction } from '@/types'

// ── Page 3: Transaction List ───────────────────────────────────────────────────

type TransactionsPageProps = Pick<MonthlyReportProps, 'year' | 'month' | 'transactions'> & {
  colors: PdfColors
}

export function TransactionsPage({ year, month, transactions, colors }: TransactionsPageProps) {
  const monthName = MONTH_NAMES[month - 1]

  // Group by week
  const groups: Record<number, Transaction[]> = {}
  for (const tx of transactions) {
    const d = new Date(tx.date)
    const day = d.getDate()
    const wg = getWeekGroup(day)
    if (!groups[wg]) groups[wg] = []
    groups[wg].push(tx)
  }

  const weekKeys = Object.keys(groups)
    .map(Number)
    .sort((a, b) => a - b)

  let globalRowIdx = 0

  return (
    <Page size="A4" style={styles.page}>
      <HeaderBar subtitle="TRANSACTION LIST" colors={colors} />

      <View style={[styles.sectionHeader, { backgroundColor: colors.lightBg }]}>
        <Text style={[styles.sectionHeaderText, { color: colors.primaryDark }]}>
          Transactions · {monthName} {year}
        </Text>
      </View>

      {transactions.length === 0 ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ color: MUTED, fontSize: 9 }}>No transactions for this month.</Text>
        </View>
      ) : (
        <>
          {/* Table header */}
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={[styles.tableHeaderText, { width: 45 }]}>Date</Text>
            <Text style={[styles.tableHeaderText, { flex: 2 }]}>Description</Text>
            <Text style={[styles.tableHeaderText, { flex: 1.2 }]}>Category</Text>
            <Text style={[styles.tableHeaderText, { flex: 1 }]}>Account</Text>
            <Text style={[styles.tableHeaderText, { width: 70, textAlign: 'right' }]}>Amount</Text>
          </View>

          {weekKeys.map(wg => {
            const txs = groups[wg]
            return (
              <View key={wg}>
                {/* Week header */}
                <View style={styles.weekHeader}>
                  <Text style={styles.weekHeaderText}>
                    {weekGroupLabel(wg, year, month)} ({txs.length} {txs.length === 1 ? 'transaction' : 'transactions'})
                  </Text>
                </View>

                {txs.map((tx, i) => {
                  const rowIdx = globalRowIdx++
                  const d = new Date(tx.date)
                  const dateStr = MONTH_SHORT[d.getMonth()] + ' ' + d.getDate()
                  const desc = (tx.description || tx.category || '').slice(0, 30)
                  const catName = tx.type === 'transfer' ? 'Transfer' : (tx.category || '—').slice(0, 20)
                  const acctName = (tx.account || tx.fromAccount || '—').slice(0, 18)

                  let amountColor = GRAY_TEXT
                  let amountPrefix = ''
                  if (tx.type === 'inflow') {
                    amountColor = GREEN
                    amountPrefix = '+'
                  }
                  if (tx.type === 'expense') {
                    amountColor = RED
                    amountPrefix = '-'
                  }

                  const rowBg = rowIdx % 2 === 0 ? WHITE : '#fafafa'

                  return (
                    <View key={tx.id ?? i} style={[styles.tableRow, { backgroundColor: rowBg }]}>
                      <Text style={[styles.tableCell, { width: 45, color: GRAY_TEXT }]}>{dateStr}</Text>
                      <Text style={[styles.tableCell, { flex: 2 }]}>{desc || '—'}</Text>
                      <Text style={[styles.tableCell, { flex: 1.2, color: GRAY_TEXT }]}>{catName}</Text>
                      <Text style={[styles.tableCell, { flex: 1, color: GRAY_TEXT }]}>{acctName}</Text>
                      <Text
                        style={[
                          styles.tableCell,
                          { width: 70, textAlign: 'right', fontFamily: 'Helvetica-Bold', color: amountColor },
                        ]}
                      >
                        {amountPrefix}
                        {fmt(tx.amount ?? 0, currencyOfTx(tx))}
                      </Text>
                    </View>
                  )
                })}
              </View>
            )
          })}
        </>
      )}

      <ReportFooter monthName={monthName} year={year} />
    </Page>
  )
}
