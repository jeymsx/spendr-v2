import { Page, View, Text, Svg, Rect } from '@react-pdf/renderer'

import { fmt, MONTH_NAMES } from '@/features/reports/lib/pdfFormat'

import { HeaderBar, ReportFooter } from './ReportChrome'
import { BORDER, DARK_TEXT, GRAY_TEXT, MUTED, RED, WHITE, styles } from './styles'

import type { PdfColors } from '@/features/reports/lib/pdfColors'
import type { MonthlyReportProps } from '@/features/reports/lib/reportTypes'

// ── Page 2: Spending Breakdown ─────────────────────────────────────────────────

type SpendingPageProps = Pick<MonthlyReportProps, 'year' | 'month' | 'summary' | 'categoryBreakdown'> & {
  colors: PdfColors
}

export function SpendingPage({ year, month, summary, categoryBreakdown, colors }: SpendingPageProps) {
  const monthName = MONTH_NAMES[month - 1]
  const { totalExpenses } = summary
  const BAR_MAX_WIDTH = 400

  return (
    <Page size="A4" style={styles.page}>
      <HeaderBar subtitle="SPENDING BREAKDOWN" colors={colors} />

      <View style={[styles.sectionHeader, { backgroundColor: colors.lightBg }]}>
        <Text style={[styles.sectionHeaderText, { color: colors.primaryDark }]}>
          Spending by category · {monthName} {year}
        </Text>
      </View>

      {categoryBreakdown.length === 0 ? (
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ color: MUTED, fontSize: 9 }}>No expense data for this month.</Text>
        </View>
      ) : (
        <>
          {/* Table header */}
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={[styles.tableHeaderText, { flex: 2 }]}>Category</Text>
            <Text style={[styles.tableHeaderText, { width: 40, textAlign: 'right' }]}>Txns</Text>
            <Text style={[styles.tableHeaderText, { flex: 1.5, textAlign: 'right' }]}>Amount</Text>
            <Text style={[styles.tableHeaderText, { width: 40, textAlign: 'right' }]}>%</Text>
            <Text style={[styles.tableHeaderText, { flex: 1, textAlign: 'right' }]}>Budget</Text>
          </View>

          {categoryBreakdown.map((cat, i) => {
            const overBudget = cat.budget != null && cat.inLimit > cat.budget
            const barWidth = Math.max((cat.pct / 100) * BAR_MAX_WIDTH, 0)

            return (
              <View key={i} style={{ backgroundColor: i % 2 === 0 ? WHITE : '#fafafa' }}>
                <View style={[styles.tableRow, { borderBottomWidth: 0 }]}>
                  <Text style={[styles.tableCell, { flex: 2, fontFamily: 'Helvetica-Bold' }]}>
                    {cat.name.slice(0, 28)}
                  </Text>
                  <Text style={[styles.tableCell, { width: 40, textAlign: 'right', color: GRAY_TEXT }]}>
                    {cat.count}
                  </Text>
                  <Text style={[styles.tableCell, { flex: 1.5, textAlign: 'right', fontFamily: 'Helvetica-Bold' }]}>
                    {fmt(cat.total)}
                  </Text>
                  <Text style={[styles.tableCell, { width: 40, textAlign: 'right', color: GRAY_TEXT }]}>
                    {cat.pct.toFixed(1)}%
                  </Text>
                  <Text
                    style={[styles.tableCell, { flex: 1, textAlign: 'right', color: overBudget ? RED : GRAY_TEXT }]}
                  >
                    {cat.budget != null ? fmt(cat.budget) : '—'}
                  </Text>
                </View>

                {/* Progress bar */}
                <View style={{ paddingHorizontal: 6, paddingBottom: 4 }}>
                  <View style={[styles.barBg, { width: BAR_MAX_WIDTH }]}>
                    <Svg width={BAR_MAX_WIDTH} height={5}>
                      <Rect x={0} y={0} width={BAR_MAX_WIDTH} height={5} fill="#e2e8f0" rx={2} />
                      <Rect x={0} y={0} width={barWidth} height={5} fill={cat.color} rx={2} />
                    </Svg>
                  </View>
                </View>

                <View style={{ height: 1, backgroundColor: BORDER, marginHorizontal: 6 }} />
              </View>
            )
          })}

          {/* Total row */}
          <View style={[styles.tableRow, { backgroundColor: '#f8fafc', borderTopWidth: 1, borderTopColor: BORDER }]}>
            <Text style={[styles.tableCell, { flex: 2, fontFamily: 'Helvetica-Bold', color: DARK_TEXT }]}>Total</Text>
            <Text style={[styles.tableCell, { width: 40, textAlign: 'right', color: GRAY_TEXT }]}>
              {categoryBreakdown.reduce((s, c) => s + c.count, 0)}
            </Text>
            <Text
              style={[styles.tableCell, { flex: 1.5, textAlign: 'right', fontFamily: 'Helvetica-Bold', color: RED }]}
            >
              {fmt(totalExpenses)}
            </Text>
            <Text
              style={[
                styles.tableCell,
                { width: 40, textAlign: 'right', color: DARK_TEXT, fontFamily: 'Helvetica-Bold' },
              ]}
            >
              100%
            </Text>
            <Text style={[styles.tableCell, { flex: 1, textAlign: 'right', color: GRAY_TEXT }]}>—</Text>
          </View>
        </>
      )}

      <ReportFooter monthName={monthName} year={year} />
    </Page>
  )
}
