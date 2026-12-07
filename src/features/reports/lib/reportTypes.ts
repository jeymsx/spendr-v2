import type { fetchReportData } from './reportData'

/** What features/reports/lib/reportData.ts fetchReportData gathers for the report. */
export type ReportData = Awaited<ReturnType<typeof fetchReportData>>

/**
 * Everything the report is handed: what fetchReportData gathered, the accent
 * it is drawn in and when it was made. The pages take the parts they draw.
 */
export type MonthlyReportProps = Pick<
  ReportData,
  | 'year'
  | 'month'
  | 'userName'
  | 'summary'
  | 'accounts'
  | 'endingBalances'
  | 'creditDetailMap'
  | 'totalAssets'
  | 'totalCreditUsed'
  | 'totalCreditLimit'
  | 'totalLoans'
  | 'totalOwed'
  | 'netWorth'
  | 'categoryBreakdown'
  | 'transactions'
> & {
  accentColor?: string
  generatedAt?: string
  asOf?: Date | string | null
}
