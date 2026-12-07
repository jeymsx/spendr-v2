import { Document } from '@react-pdf/renderer'

import { computePdfColors } from '@/features/reports/lib/pdfColors'
import { MONTH_NAMES } from '@/features/reports/lib/pdfFormat'

import { CoverPage } from './monthlyReport/CoverPage'
import { SpendingPage } from './monthlyReport/SpendingPage'
import { TransactionsPage } from './monthlyReport/TransactionsPage'

import type { MonthlyReportProps } from '@/features/reports/lib/reportTypes'

export type { MonthlyReportProps } from '@/features/reports/lib/reportTypes'

// ── Main Document ──────────────────────────────────────────────────────────────

export default function MonthlyReport(props: MonthlyReportProps) {
  const {
    year,
    month,
    userName,
    summary,
    accounts,
    endingBalances,
    creditDetailMap,
    totalAssets,
    totalCreditUsed,
    totalCreditLimit,
    totalLoans,
    totalOwed,
    netWorth,
    categoryBreakdown,
    transactions,
    accentColor = '#2D9DFF',
    generatedAt = '',
    asOf,
  } = props

  const colors = computePdfColors(accentColor)

  return (
    <Document
      title={`Spendr Report · ${MONTH_NAMES[month - 1]} ${year}`}
      author="Spendr"
      subject="Monthly Financial Report"
    >
      <CoverPage
        year={year}
        month={month}
        userName={userName}
        summary={summary}
        accounts={accounts}
        endingBalances={endingBalances}
        creditDetailMap={creditDetailMap}
        totalAssets={totalAssets}
        totalCreditUsed={totalCreditUsed}
        totalCreditLimit={totalCreditLimit}
        totalLoans={totalLoans}
        totalOwed={totalOwed}
        netWorth={netWorth}
        generatedAt={generatedAt}
        asOfLabel={asOf
          ? new Date(asOf).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
          : ''}
        colors={colors}
      />
      <SpendingPage
        year={year}
        month={month}
        summary={summary}
        categoryBreakdown={categoryBreakdown}
        colors={colors}
      />
      <TransactionsPage
        year={year}
        month={month}
        transactions={transactions}
        colors={colors}
      />
    </Document>
  )
}
