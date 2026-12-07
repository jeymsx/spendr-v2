import { View, Text } from '@react-pdf/renderer'

import { styles } from './styles'

import type { PdfColors } from '@/features/reports/lib/pdfColors'

// ── Footer component ───────────────────────────────────────────────────────────

interface ReportFooterProps {
  monthName: string
  year: number
}

export function ReportFooter({ monthName, year }: ReportFooterProps) {
  return (
    <View style={styles.footer} fixed>
      <Text style={styles.footerText}>
        Spendr Monthly Report · {monthName} {year}
      </Text>
      <Text style={styles.footerText} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  )
}

// ── Header bar component ───────────────────────────────────────────────────────

interface HeaderBarProps {
  subtitle: string
  colors: PdfColors
}

export function HeaderBar({ subtitle, colors }: HeaderBarProps) {
  return (
    <View style={[styles.headerBar, { backgroundColor: colors.primary }]}>
      <Text style={styles.headerBarTitle}>Spendr</Text>
      <Text style={styles.headerBarSub}>{subtitle}</Text>
    </View>
  )
}
