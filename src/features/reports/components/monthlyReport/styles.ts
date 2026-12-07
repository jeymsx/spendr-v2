import { StyleSheet } from '@react-pdf/renderer'

// ── Design tokens ──────────────────────────────────────────────────────────────

export const BORDER         = '#e2e8f0'
export const RED            = '#ef4444'
export const GREEN          = '#22c55e'
export const GRAY_TEXT      = '#64748b'
export const MUTED          = '#94a3b8'
export const WHITE          = '#ffffff'
export const DARK_TEXT      = '#1e293b'

// ── Styles ─────────────────────────────────────────────────────────────────────

export const styles = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: DARK_TEXT,
    padding: 40,
    backgroundColor: WHITE,
  },

  // Header bar (backgroundColor overridden inline with accent)
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2D9DFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 6,
    marginBottom: 16,
  },
  headerBarTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 14,
    color: WHITE,
  },
  headerBarSub: {
    fontSize: 8,
    color: 'rgba(255,255,255,0.7)',
  },

  // Page titles
  pageTitle: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 18,
    color: DARK_TEXT,
    marginBottom: 2,
  },
  pageTitleSub: {
    fontSize: 9,
    color: GRAY_TEXT,
    marginBottom: 16,
  },

  // Summary cards row
  summaryRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: BORDER,
    marginRight: 6,
  },
  summaryCardLast: {
    marginRight: 0,
  },
  summaryLabel: {
    fontSize: 7,
    color: GRAY_TEXT,
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  summaryValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 11,
  },

  // Section header (backgroundColor + text color overridden inline with accent)
  sectionHeader: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    marginBottom: 6,
  },
  sectionHeaderText: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 8,
    color: '#1a7fd4',
    textTransform: 'uppercase',
  },

  // Table
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  tableHeader: {
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  tableHeaderText: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7,
    color: GRAY_TEXT,
    textTransform: 'uppercase',
  },
  tableCell: {
    fontSize: 8,
    color: DARK_TEXT,
  },

  // Net worth bottom row
  netWorthRow: {
    flexDirection: 'row',
    marginTop: 12,
  },
  netWorthCard: {
    flex: 1,
    padding: 10,
    borderRadius: 6,
    marginRight: 6,
  },
  netWorthCardLast: {
    marginRight: 0,
  },
  netWorthLabel: {
    fontSize: 7,
    marginBottom: 3,
  },
  netWorthValue: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 11,
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 40,
    right: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 6,
  },
  footerText: {
    fontSize: 7,
    color: MUTED,
  },

  // Category bar
  barBg: {
    height: 5,
    backgroundColor: '#e2e8f0',
    borderRadius: 2,
    marginTop: 2,
  },

  // Week group header
  weekHeader: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  weekHeaderText: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 7,
    color: GRAY_TEXT,
  },
})
