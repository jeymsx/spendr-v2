import { Page, View, Text } from '@react-pdf/renderer'

import { fmt, MONTH_NAMES } from '@/features/reports/lib/pdfFormat'
import { QUIET } from '@/shared/lib/tones'

import { CreditAccountCard } from './CreditAccountCard'
import { HeaderBar, ReportFooter } from './ReportChrome'
import { DARK_TEXT, GRAY_TEXT, GREEN, MUTED, RED, WHITE, styles } from './styles'

import type { PdfColors } from '@/features/reports/lib/pdfColors'
import type { MonthlyReportProps } from '@/features/reports/lib/reportTypes'

// ── Page 1: Cover & Summary ────────────────────────────────────────────────────

type CoverPageProps = Pick<
  MonthlyReportProps,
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
  | 'totalOwed'
  | 'netWorth'
> & {
  totalLoans?: number
  generatedAt: string
  asOfLabel: string
  colors: PdfColors
}

export function CoverPage({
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
  totalLoans = 0,
  totalOwed,
  netWorth,
  generatedAt,
  asOfLabel,
  colors,
}: CoverPageProps) {
  /* Cards were the only thing you could owe on, so this card said "Credit
     Used". With a loan or a debt to a person in the picture, the figure that
     balances Total Assets is everything owed, and it is labelled so. */
  const owed = totalOwed ?? totalCreditUsed
  const owesMore = owed - totalCreditUsed > 0.005
  const monthName = MONTH_NAMES[month - 1]
  const { totalIncome, totalExpenses, netSavings, savingsRate } = summary

  const savingsPositive = netSavings >= 0

  const creditAccounts = accounts.filter(a => a.type === 'credit')
  const nonCreditAccounts = accounts.filter(a => a.type !== 'credit')

  return (
    <Page size="A4" style={styles.page}>
      <HeaderBar subtitle="MONTHLY REPORT" colors={colors} />
      {generatedAt ? (
        <Text style={{ fontSize: 7, color: QUIET, marginTop: -10, marginBottom: 14, textAlign: 'right' }}>
          Generated on {generatedAt}
        </Text>
      ) : null}

      {/* Month + username */}
      <Text style={styles.pageTitle}>
        {monthName} {year}
      </Text>
      <Text style={styles.pageTitleSub}>{userName}</Text>

      {/* 4 Summary cards */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { borderColor: '#bbf7d0', backgroundColor: '#f0fdf4' }]}>
          <Text style={styles.summaryLabel}>Total Income</Text>
          <Text style={[styles.summaryValue, { color: GREEN }]}>{fmt(totalIncome)}</Text>
        </View>
        <View style={[styles.summaryCard, { borderColor: '#fecaca', backgroundColor: '#fef2f2' }]}>
          <Text style={styles.summaryLabel}>Total Expenses</Text>
          <Text style={[styles.summaryValue, { color: RED }]}>{fmt(totalExpenses)}</Text>
        </View>
        <View
          style={[
            styles.summaryCard,
            {
              borderColor: savingsPositive ? '#bbf7d0' : '#fecaca',
              backgroundColor: savingsPositive ? '#f0fdf4' : '#fef2f2',
            },
          ]}
        >
          <Text style={styles.summaryLabel}>Net Savings</Text>
          <Text style={[styles.summaryValue, { color: savingsPositive ? GREEN : RED }]}>{fmt(netSavings)}</Text>
        </View>
        <View
          style={[
            styles.summaryCard,
            styles.summaryCardLast,
            { borderColor: colors.borderTint, backgroundColor: colors.bgTint },
          ]}
        >
          <Text style={styles.summaryLabel}>Savings Rate</Text>
          <Text style={[styles.summaryValue, { color: colors.primary }]}>{savingsRate.toFixed(1)}%</Text>
        </View>
      </View>

      {/* Account Balances */}
      <View style={[styles.sectionHeader, { backgroundColor: colors.lightBg }]}>
        <Text style={[styles.sectionHeaderText, { color: colors.primaryDark }]}>
          Account Balances{asOfLabel ? `  ·  as of ${asOfLabel}` : ''}
        </Text>
      </View>

      {/* Table header */}
      <View style={[styles.tableRow, styles.tableHeader]}>
        <Text style={[styles.tableHeaderText, { flex: 2 }]}>Account</Text>
        <Text style={[styles.tableHeaderText, { flex: 1 }]}>Type</Text>
        <Text style={[styles.tableHeaderText, { flex: 1.5, textAlign: 'right' }]}>Balance</Text>
      </View>

      {/* Non-credit accounts */}
      {nonCreditAccounts.map((acct, i) => (
        <View key={acct.id ?? i} style={[styles.tableRow, { backgroundColor: i % 2 === 0 ? WHITE : '#fafafa' }]}>
          <Text style={[styles.tableCell, { flex: 2, fontFamily: 'Helvetica-Bold' }]}>{acct.name}</Text>
          <Text style={[styles.tableCell, { flex: 1, color: GRAY_TEXT, textTransform: 'capitalize' }]}>
            {acct.type}
          </Text>
          <Text
            style={[
              styles.tableCell,
              {
                flex: 1.5,
                textAlign: 'right',
                color: (endingBalances?.[acct.name] ?? acct.balance ?? 0) >= 0 ? DARK_TEXT : RED,
              },
            ]}
          >
            {fmt(endingBalances?.[acct.name] ?? acct.balance ?? 0, acct.currency)}
          </Text>
        </View>
      ))}

      {/* Credit accounts — detailed cards */}
      {creditAccounts.map((acct, i) => (
        <CreditAccountCard key={acct.id ?? i} acct={acct} creditDetailMap={creditDetailMap} colors={colors} />
      ))}

      {accounts.length === 0 && (
        <View style={[styles.tableRow]}>
          <Text style={[styles.tableCell, { color: MUTED, flex: 1 }]}>No accounts found</Text>
        </View>
      )}

      {/* Net Worth section header */}
      <View style={[styles.sectionHeader, { marginTop: 14, backgroundColor: colors.lightBg }]}>
        <Text style={[styles.sectionHeaderText, { color: colors.primaryDark }]}>
          Overall Financial Position{asOfLabel ? `  ·  as of ${asOfLabel}` : ''}
        </Text>
      </View>

      {/* Net Worth row */}
      <View style={styles.netWorthRow}>
        <View style={[styles.netWorthCard, { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0' }]}>
          <Text style={[styles.netWorthLabel, { color: GREEN }]}>Total Assets</Text>
          <Text style={[styles.netWorthValue, { color: GREEN }]}>{fmt(totalAssets)}</Text>
        </View>
        <View style={[styles.netWorthCard, { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca' }]}>
          <Text style={[styles.netWorthLabel, { color: RED }]}>{owesMore ? 'Owed' : 'Credit Used'}</Text>
          <Text style={[styles.netWorthValue, { color: RED }]}>{fmt(owesMore ? owed : totalCreditUsed)}</Text>
          {owesMore ? (
            <Text style={[{ fontSize: 7, color: MUTED, marginTop: 2 }]}>
              Cards {fmt(totalCreditUsed)}
              {totalLoans > 0.005 ? `  ·  Loans ${fmt(totalLoans)}` : ''}
            </Text>
          ) : (
            totalCreditLimit > 0 && (
              <Text style={[{ fontSize: 7, color: MUTED, marginTop: 2 }]}>of {fmt(totalCreditLimit)} limit</Text>
            )
          )}
        </View>
        <View
          style={[
            styles.netWorthCard,
            styles.netWorthCardLast,
            { backgroundColor: colors.bgTint, borderWidth: 1, borderColor: colors.borderTint },
          ]}
        >
          <Text style={[styles.netWorthLabel, { color: colors.primary }]}>Net Worth</Text>
          <Text style={[styles.netWorthValue, { color: netWorth >= 0 ? colors.primary : RED }]}>{fmt(netWorth)}</Text>
        </View>
      </View>

      <ReportFooter monthName={monthName} year={year} />
    </Page>
  )
}
