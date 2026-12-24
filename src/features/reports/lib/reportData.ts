import { createElement, type ReactElement } from 'react'

import db from '@/db/db'
import { bucketOf } from '@/features/accounts/lib/accountMeta'
import { statementDueDate } from '@/features/accounts/lib/creditBills'
import { getCreditStatus, getNextCycleRange, cutoffDayOf } from '@/features/accounts/lib/creditCycle'
import { isBudgeted } from '@/features/budget/lib/budgetLevels'
import { debtsCountFrom } from '@/features/insights/lib/netWorth'
import { debtsNetAt } from '@/features/insights/lib/trend'
import { isIncome, isLimitSpend, isSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { receivedAmount } from '@/features/transactions/lib/transferLegs'
import { DEFAULT_CURRENCY } from '@/shared/lib/money/currency'
import { RATES_META_KEY, sumInBase } from '@/shared/lib/money/fx'
import { txBase } from '@/shared/lib/money/fxContext'
import { saveFile } from '@/shared/lib/share'

import type { RateTable } from '@/shared/lib/money/fx'
import type { MetaRow } from '@/types'
import type { DocumentProps } from '@react-pdf/renderer'

// ── Formatter ──────────────────────────────────────────────────────────────────

// ── fetchReportData ────────────────────────────────────────────────────────────

/** One credit card's lines in the report. */
export interface CreditDetail {
  stmtTotal: number
  stmtRange: string
  nextTotal: number
  nextStatementTotal: number
  laterTotal: number
  nextRange: string
  balanceUsed: number
  available: number
  usedPct: number
  limit: number
  dueDate: string
  minimumDue: number
}

/**
 * Returns structured data for the PDF from Dexie.
 * @param month  1-indexed (1 = January)
 * @param base  the ledger's currency. Omitted, the roll-ups add
 *   every account's figure as it stands - which is right for the
 *   single-currency ledger and is what every caller before rates existed did.
 */
export async function fetchReportData(year: number, month: number, base = '', rates: RateTable | null = null) {
  const start = new Date(year, month - 1, 1)
  const end = new Date(year, month, 1)

  const allTxs = await db.transactions.toArray()

  // A charge dated after today is committed, not spent - the rule in
  // features/transactions/lib/scheduled, which names budgets among the surfaces that must hide it.
  // This report carries a Budget column per category and a spend total, and
  // the current month is the default selection, so an installment dated later
  // this month was being reported as money already gone and could flag a
  // category over budget.
  const cutoff = scheduledCutoff()
  // An installment plan is spent in full the month it was bought (features/transactions/lib/installments).
  const monthTxs = spendingRows(allTxs).filter(tx => {
    if ((tx.date ?? '') > cutoff) return false
    const d = new Date(tx.date)
    return d >= start && d < end
  })

  // The instant this report describes. A report for a finished month is a
  // snapshot of that month's last moment; a report for the month in progress
  // can only be a snapshot of now, which is also where the spend figures above
  // stop. Everything time-dependent below derives from this one value, so the
  // balances, the credit cycles and the totals all describe the same moment.
  const asOf = new Date(Math.min(end.getTime() - 1, new Date(cutoff).getTime()))

  // Credit math must not see anything that had not happened yet. Passing only
  // a reference date is not enough: getCreditStatus treats every charge after
  // the closed cycle as unbilled and every payment after it as settling the
  // statement, both unbounded forward, so a July report would otherwise absorb
  // August's charges and payments.
  const txsAsOf = allTxs.filter(tx => new Date(tx.date) <= asOf)

  const accounts = await db.accounts.toArray()
  const categories = await db.categories.toArray()
  const nameMeta = (await db.meta.get('displayName')) as MetaRow<string> | undefined
  const userName = nameMeta?.value ?? 'Spendr User'
  const debts = await db.debts.toArray()
  const includeDebts = debtsCountFrom(await db.meta.get('netWorthDebts'))

  const catMap = Object.fromEntries(categories.map(c => [c.name, c]))

  // Income and spending as features/transactions/lib/flows.ts defines them - a balance correction
  // or an investment's value moving is neither.
  const expenses = monthTxs.filter(isSpend)
  const inflows = monthTxs.filter(isIncome)

  const r2 = (v: number) => Math.round(v * 100) / 100

  /* In the ledger's currency. The per-transaction rows further down keep
     each amount as it was recorded, because a row in a statement should
     say what actually left the account. */
  const totalIncome = r2(inflows.reduce((s, t) => s + txBase(t), 0))
  const totalExpenses = r2(expenses.reduce((s, t) => s + txBase(t), 0))
  const netSavings = r2(totalIncome - totalExpenses)
  const savingsRate = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0

  // Category breakdown
  const catTotals: Record<string, { total: number; inLimit: number; count: number }> = {}
  for (const tx of expenses) {
    // A row with no category is keyed as JavaScript always keyed it: 'null' or 'undefined'.
    const category = tx.category as string
    if (!catTotals[category]) {
      catTotals[category] = { total: 0, inLimit: 0, count: 0 }
    }
    catTotals[category].total += txBase(tx)
    if (isLimitSpend(tx)) catTotals[category].inLimit += txBase(tx)
    catTotals[category].count += 1
  }

  const categoryBreakdown = Object.entries(catTotals)
    .map(([name, { total, inLimit, count }]) => {
      const cat = catMap[name]
      return {
        name,
        total,
        // What its limit is measured against: a trip's part is not.
        inLimit,
        count,
        pct: totalExpenses > 0 ? (total / totalExpenses) * 100 : 0,
        color: cat?.color ?? '#6366f1',
        // Only an expense category has a limit: an inflow of the same name must not lend its stray one.
        budget: isBudgeted(cat) ? cat!.budget : null,
      }
    })
    .sort((a, b) => b.total - a.total)

  // Account totals. Loans are owed, not owned: their balance is stored
  // negative, and they are counted with what you owe rather than netted
  // silently out of "Total Assets".
  const creditAccounts = accounts.filter(a => bucketOf(a) === 'credit')
  const loanAccounts = accounts.filter(a => bucketOf(a) === 'loan')
  const assetAccounts = accounts.filter(a => !['credit', 'loan'].includes(bucketOf(a)))

  // Credit detail: uses current billing cycle (same logic as Dashboard / account modal)
  const fmtDate = (d?: Date | null) =>
    d ? d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'

  const creditDetailMap: Record<string, CreditDetail> = {}
  for (const acct of creditAccounts) {
    const {
      cycleStart,
      cycleEnd,
      thisTotal: stmtTotal,
      nextTotal,
      nextStatementTotal,
      laterTotal,
      nextCycleEnd,
      currentBalance: balanceUsed,
      minimumDue,
    } = getCreditStatus(acct, txsAsOf, asOf)
    // From the account, so a card with only a Statement day gets the same open cycle getCreditStatus used above.
    const { cycleStart: nextStart } = getNextCycleRange(cutoffDayOf(acct), asOf)

    const limit = acct.creditLimit ?? 0
    const available = Math.max(limit - balanceUsed, 0)
    const usedPct = limit > 0 ? Math.min((balanceUsed / limit) * 100, 100) : 0

    /* The same rule the app uses, not a copy of it. This had its own: always
       the month after the close, and no clamping - so a due day of 31 in a
       30-day month rolled over to the 1st of the month after. See
       statementDueDate for the case that put the PDF a month late. */
    // features/accounts/lib/creditBills types the day as a number; a card without one has always been passed as it is.
    const dueDateObj = statementDueDate(cycleEnd, acct.dueDate as number | undefined)

    creditDetailMap[acct.name] = {
      stmtTotal,
      stmtRange: `${fmtDate(cycleStart)} – ${fmtDate(cycleEnd)}`,
      // nextTotal is every future plan month and is what balanceUsed and the
      // limit are built from; nextStatementTotal is what the next bill asks
      // for. The report shows the latter and names the remainder separately.
      nextTotal,
      nextStatementTotal,
      laterTotal,
      nextRange: `${fmtDate(nextStart)} – ${fmtDate(nextCycleEnd)}`,
      balanceUsed,
      available,
      usedPct,
      limit,
      dueDate: fmtDate(dueDateObj),
      // What is still owed on the closed statement, capped at the account's
      // minimum - not the stored minimum printed against any balance at all.
      minimumDue,
    }
  }

  // Reconstruct each account's balance as of the same instant, by reversing
  // everything that happened after it. For a finished month this is identical
  // to reversing everything from the next month on; for the month in progress
  // it also backs out charges dated later this month, which the stored balance
  // already includes because an installment plan writes every row up front.
  const afterMonthTxs = allTxs.filter(tx => new Date(tx.date) > asOf)
  const endingBalances: Record<string, number> = {}
  for (const acct of accounts) {
    let bal = acct.balance ?? 0
    for (const tx of afterMonthTxs) {
      const a = tx.amount ?? 0
      if (tx.type === 'expense') {
        if (tx.account === acct.name) bal += a // reverse: expense reduced balance
      } else if (tx.type === 'inflow') {
        if (tx.account === acct.name) bal -= a // reverse: inflow increased balance
      } else if (tx.type === 'transfer') {
        const from = tx.fromAccount || tx.account
        if (from === acct.name) bal += a // reverse: transfer out reduced balance
        /* -a for every destination, credit included. applyBalanceEffect used
           to special-case a transfer landing on a card as -a, and this line
           was written to undo that. The special case is gone: it had the sign
           backwards, so every card payment deepened the debt it was paying
           off. A card is not an exception to "a transfer adds to where it
           lands", which makes reversing one an ordinary subtraction. */
        // What arrived - the received leg when the two ends differ in currency.
        if (tx.toAccount === acct.name) bal -= receivedAmount(tx)
      }
    }
    endingBalances[acct.name] = bal
  }

  /* The three roll-ups are in the LEDGER's currency; the per-account figures
     above stay in each account's own, because that is what the account's row
     in the report says. An account whose rate is unavailable is left out of
     the totals and named in `unconverted`, rather than being added at face
     value - a dollar counted as a peso is a wrong net worth, where an
     acknowledged omission is only an incomplete one. */
  const assets = sumInBase(assetAccounts, base, rates, a => endingBalances[a.name] ?? 0)
  const creditUsed = sumInBase(creditAccounts, base, rates, a => creditDetailMap[a.name]?.balanceUsed ?? 0)
  const creditLimit = sumInBase(creditAccounts, base, rates, a => a.creditLimit ?? 0)
  const loansOwed = sumInBase(loanAccounts, base, rates, a => -(endingBalances[a.name] ?? 0))

  /* People, as of the same instant - Preferences › Count debts. Worked back
     from the ledger rather than read off today's rows, since a July report
     must not know what was repaid in August. */
  const people = includeDebts ? debtsNetAt({ debts, txs: allTxs, at: asOf.getTime() }) : 0

  const totalAssets = assets.total + Math.max(0, people)
  const totalCreditUsed = creditUsed.total
  const totalCreditLimit = creditLimit.total
  const totalLoans = loansOwed.total
  const totalOwed = totalCreditUsed + totalLoans + Math.max(0, -people)
  const netWorth = totalAssets - totalOwed
  const unconverted = [
    ...new Set([...assets.missing, ...creditUsed.missing, ...creditLimit.missing, ...loansOwed.missing]),
  ].sort()

  // Transactions sorted ascending by date
  const transactions = [...monthTxs].sort((a, b) => {
    if (a.date < b.date) return -1
    if (a.date > b.date) return 1
    return 0
  })

  return {
    year,
    month,
    userName,
    asOf,
    summary: { totalIncome, totalExpenses, netSavings, savingsRate },
    accounts,
    endingBalances,
    creditDetailMap,
    totalAssets,
    totalCreditUsed,
    totalCreditLimit,
    totalLoans,
    totalOwed,
    people,
    netWorth,
    unconverted,
    categoryBreakdown,
    transactions,
  }
}

// ── downloadMonthlyReport ──────────────────────────────────────────────────────

/**
 * Fetches data, renders the PDF, and hands it over.
 *
 * Returns how it went, and `again` - the same file handed over once more.
 * Rendering takes long enough on a phone to use up the tap that asked for
 * it, and an iPhone then refuses the share sheet ('blocked'); `again`, run
 * from a fresh tap, opens it without rendering anything twice.
 *
 * @param month  1-indexed
 */
export async function downloadMonthlyReport(
  year: number,
  month: number,
  accentColor = '#2D9DFF',
): Promise<{ how: Awaited<ReturnType<typeof saveFile>>; again: () => ReturnType<typeof saveFile> }> {
  /* Read here rather than passed in, because this is called from a menu item
     that has no business knowing about exchange rates. Both are ordinary meta
     rows: the ledger's currency syncs, the rate table is a device-local cache
     that deliberately does not. */
  const [currencyMeta, ratesMeta] = await Promise.all([
    db.meta.get('currency') as Promise<MetaRow<string> | undefined>,
    db.meta.get(RATES_META_KEY) as Promise<MetaRow<RateTable> | undefined>,
  ])
  const data = await fetchReportData(year, month, currencyMeta?.value ?? DEFAULT_CURRENCY, ratesMeta?.value ?? null)

  const { default: MonthlyReport } = await import('@/features/reports/components/MonthlyReport')
  const { pdf } = await import('@react-pdf/renderer')

  const generatedAt = new Date().toLocaleString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

  /* pdf() is typed for a <Document> element, and MonthlyReport is a
     component that renders one: the element is what pdf() reads. */
  const report = createElement(MonthlyReport, { ...data, accentColor, generatedAt })
  const blob = await pdf(report as unknown as ReactElement<DocumentProps>).toBlob()

  const mm = String(month).padStart(2, '0')
  const name = `spendr-report-${year}-${mm}.pdf`
  // The share sheet on an iPhone, a download elsewhere - see saveFile.
  const again = () => saveFile(blob, name)
  return { how: await again(), again }
}
