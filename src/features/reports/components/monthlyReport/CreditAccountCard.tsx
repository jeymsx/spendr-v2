import { View, Text, Svg, Rect } from '@react-pdf/renderer'

import { fmt } from '@/features/reports/lib/pdfFormat'
import { CAVEAT } from '@/shared/lib/tones'

import { BORDER, DARK_TEXT, GRAY_TEXT, GREEN, RED } from './styles'

import type { PdfColors } from '@/features/reports/lib/pdfColors'
import type { ReportData } from '@/features/reports/lib/reportTypes'

interface CreditAccountCardProps {
  acct: ReportData['accounts'][number]
  creditDetailMap: ReportData['creditDetailMap']
  colors: PdfColors
}

/** One credit card's detailed card on the cover page. */
export function CreditAccountCard({ acct, creditDetailMap, colors }: CreditAccountCardProps) {
  const det: Partial<ReportData['creditDetailMap'][string]> = creditDetailMap[acct.name] ?? {}
  const {
    stmtTotal = 0,
    stmtRange = '',
    nextStatementTotal = 0,
    nextRange = '',
    balanceUsed = 0,
    available = 0,
    usedPct = 0,
    limit = 0,
    dueDate = '—',
    minimumDue = 0,
  } = det
  const barFill = Math.max((usedPct / 100) * 450, 0)
  const usedColor = usedPct >= 90 ? RED : usedPct >= 70 ? CAVEAT : colors.primary

  return (
    <View style={{ marginTop: 6, borderWidth: 1, borderColor: BORDER, borderRadius: 6, overflow: 'hidden' }}>
      {/* Card header */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#f8fafc',
          paddingHorizontal: 10,
          paddingVertical: 6,
          borderBottomWidth: 1,
          borderBottomColor: BORDER,
        }}
      >
        <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 9, color: DARK_TEXT }}>{acct.name}</Text>
        <Text style={{ fontSize: 7, color: GRAY_TEXT }}>Credit Card</Text>
      </View>

      <View style={{ padding: 10 }}>
        {/* Balance used row */}
        <Text style={{ fontSize: 7, color: GRAY_TEXT, marginBottom: 2 }}>BALANCE USED</Text>
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 4 }}
        >
          <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 12, color: usedColor }}>
            {fmt(balanceUsed, acct.currency)}
          </Text>
          <Text style={{ fontSize: 7, color: GRAY_TEXT }}>
            {usedPct.toFixed(0)}% of {fmt(limit, acct.currency)} limit
          </Text>
        </View>
        {/* Progress bar */}
        <View style={{ marginBottom: 8 }}>
          <Svg width={450} height={6}>
            <Rect x={0} y={0} width={450} height={6} fill="#e2e8f0" rx={3} />
            <Rect x={0} y={0} width={barFill} height={6} fill={usedColor} rx={3} />
          </Svg>
        </View>

        {/* Detail rows */}
        <View style={{ flexDirection: 'row', marginBottom: 3 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 7, color: GRAY_TEXT }}>STATEMENT BALANCE</Text>
            <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 9, color: RED, marginTop: 1 }}>
              {fmt(stmtTotal, acct.currency)}
            </Text>
            <Text style={{ fontSize: 7, color: GRAY_TEXT, marginTop: 1 }}>{stmtRange}</Text>
            {dueDate !== '—' && <Text style={{ fontSize: 7, color: RED, marginTop: 1 }}>Due {dueDate}</Text>}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 7, color: GRAY_TEXT }}>NEXT STATEMENT</Text>
            <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 9, color: DARK_TEXT, marginTop: 1 }}>
              {fmt(nextStatementTotal, acct.currency)}
            </Text>
            <Text style={{ fontSize: 7, color: GRAY_TEXT, marginTop: 1 }}>{nextRange}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 7, color: GRAY_TEXT }}>AVAILABLE CREDIT</Text>
            <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 9, color: GREEN, marginTop: 1 }}>
              {fmt(available, acct.currency)}
            </Text>
          </View>
          {minimumDue > 0 && (
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 7, color: GRAY_TEXT }}>MIN. DUE</Text>
              <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 9, color: DARK_TEXT, marginTop: 1 }}>
                {fmt(minimumDue, acct.currency)}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  )
}
