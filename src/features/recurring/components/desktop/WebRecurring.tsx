import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { payLoan } from '@/db/accountWrites'
import db from '@/db/db'
import { postRecurringCharge, deleteTxGroup } from '@/db/txHelpers'
import LoanPaySheet from '@/features/accounts/components/LoanPaySheet'
import { isLoan } from '@/features/accounts/lib/accountMeta'
import { creditCardBills } from '@/features/accounts/lib/creditBills'
import { loanStatus } from '@/features/accounts/lib/loans'
import OverdrawWarningSheet from '@/features/logging/components/OverdrawWarningSheet'
import BillMark from '@/features/recurring/components/BillMark'
import BillSpots from '@/features/recurring/components/BillSpots'
import BillCalendar from '@/features/recurring/components/calendar/BillCalendar'
import MonthList from '@/features/recurring/components/calendar/MonthList'
import TransferMoveSheet from '@/features/recurring/components/TransferMoveSheet'
import { useBillMonth } from '@/features/recurring/hooks/useBillMonth'
import { NEW_RECURRING } from '@/features/recurring/lib/newRecurring'
import { FREQ_LABEL, daysUntil, dueStatus, parseDateLocal, semiDaysLabel } from '@/features/recurring/lib/recurring'
import { enrichRecurring, monthlyTotal } from '@/features/recurring/lib/recurringList'
import { isBillRecurring, isIncomeRecurring, isTransferRecurring } from '@/features/recurring/lib/recurringWrite'
import { dueTransfers, transferLine } from '@/features/recurring/lib/transfers'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { dueWords } from '@/shared/lib/dayWords'
import { fmt } from '@/shared/lib/money/money'
import { toDateInput } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import Btn from '@/shared/ui/desktop/Button'
import { Tabs } from '@/shared/ui/desktop/Controls'
import DataTable from '@/shared/ui/desktop/DataTable'
import { Stat, AccountTile, Empty } from '@/shared/ui/desktop/Display'
import { IArrowDownLeft, IArrowUpRight, IPlus, ITransfer } from '@/shared/ui/desktop/Icons'
import Page from '@/shared/ui/desktop/Page'
import Panel from '@/shared/ui/desktop/Panel'
import Popover, { MenuItem } from '@/shared/ui/desktop/Popover'
import { RowsSkeleton, StatsSkeleton } from '@/shared/ui/desktop/Skeletons'
import MiddleTruncate from '@/shared/ui/MiddleTruncate'
import RollingNumber from '@/shared/ui/RollingNumber'

import type { OverdrawError } from '@/db/txHelpers'
import type { Account, Recurring } from '@/types'

/** The same marks the top bar's New menu gives a purchase, pay and a transfer. */
const NEW_ICON = { expense: <IArrowUpRight />, inflow: <IArrowDownLeft />, transfer: <ITransfer /> }

/** Its day has come, or gone: the row gets its button. */
const isDue = (r: Recurring) => !!r.active && (daysUntil(r.nextDate) ?? 99) <= 0

/**
 * Recurring on a computer: every bill and every pay that repeats, in one
 * table - what it costs, how often, when it is next, from which account -
 * with posting a due one a click in its row, and the card statements and
 * loan payments that are bills too beside it.
 *
 * The phone's figures and writes: monthly totals with bills and income kept
 * apart (features/recurring/lib/recurring toMonthlyAmount), "due now" the home badge's own
 * rule, postRecurringCharge (with Undo, and the overdraw warning when an
 * account would go below zero), creditCardBills, loanStatus and payLoan. A
 * bill's page and its form are the phone's.
 */
export default function WebRecurring() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const allRec = useLiveQuery(() => db.recurring.toArray(), [], undefined)
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], [])
  const [tab, setTab] = useState('bills')
  const [posting, setPosting] = useState<number | null | undefined>(null)
  const [overdraw, setOverdraw] = useState<{
    rec: Recurring
    accountName: string
    balance: number
    amount: number
  } | null>(null)
  const [loanId, setLoanId] = useState<number | null | undefined>(null)
  const [loanOpen, setLoanOpen] = useState(false)
  const [loanSaving, setLoanSaving] = useState(false)

  const catMap = useMemo(() => Object.fromEntries((categories ?? []).map(c => [c.name, c])), [categories])
  const acctMap = useMemo(() => Object.fromEntries((accounts ?? []).map(a => [a.name, a])), [accounts])
  const all = useMemo(() => allRec ?? [], [allRec])
  const active = all.filter(r => r.active)
  const bills = active.filter(isBillRecurring)
  /* Transfers whose day has come, for the side panel and the check sheet.
     A reminder opens /recurring?move=1, which opens the sheet at once. */
  const toMove = useMemo(() => dueTransfers(all, toDateInput()), [all])
  const [params, setParams] = useSearchParams()
  const [moveOpen, setMoveOpen] = useState(false)
  const moving = moveOpen || (params.get('move') === '1' && toMove.length > 0)
  const closeMove = useCallback(() => {
    setMoveOpen(false)
    if (params.has('move')) setParams({}, { replace: true })
  }, [params, setParams])

  /* Everything moved or skipped while the link's sheet was up: the sheet
     closes because nothing is due, and the link goes with it, so Back or a
     reload does not reopen it the next time one falls due. */
  useEffect(() => {
    if (allRec !== undefined && toMove.length === 0 && params.has('move')) setParams({}, { replace: true })
  }, [allRec, toMove.length, params, setParams])
  const monthlyBills = monthlyTotal(bills)
  const monthlyIncome = monthlyTotal(active.filter(isIncomeRecurring))
  const dueNow = bills.filter(r => (daysUntil(r.nextDate) ?? 99) <= 0)
  const thisWeek = bills.filter(r => {
    const n = daysUntil(r.nextDate)
    return n != null && n > 0 && n <= 7
  })

  const cardBills = useMemo(
    () => creditCardBills({ accounts: accounts ?? [], transactions: transactions ?? [] }),
    [accounts, transactions],
  )
  const loanDues = useMemo(
    () =>
      (accounts ?? [])
        .filter(isLoan)
        .map(a => ({ account: a, status: loanStatus(a, transactions ?? []) }))
        .filter(l => l.status.owed > 0.005 && l.status.next && l.status.nextDue)
        .sort((x, y) => x.status.nextDue!.getTime() - y.status.nextDue!.getTime()),
    [accounts, transactions],
  )
  const enriched = useMemo(() => enrichRecurring(allRec, categories), [allRec, categories])
  const cal = useBillMonth({ recurring: enriched, transactions: transactions ?? [], cardBills, loanDues })
  const payingLoan = loanDues.find(l => l.account.id === loanId) ?? null

  const rows = useMemo(() => {
    const list =
      tab === 'bills'
        ? all.filter(isBillRecurring)
        : tab === 'income'
          ? all.filter(isIncomeRecurring)
          : tab === 'transfers'
            ? all.filter(isTransferRecurring)
            : tab === 'paused'
              ? all.filter(r => !r.active)
              : all
    return [...list].sort(
      (a, b) => Number(b.active) - Number(a.active) || String(a.nextDate ?? '').localeCompare(String(b.nextDate ?? '')),
    )
  }, [all, tab])

  const post = useCallback(
    async (rec: Recurring, force = false) => {
      setPosting(rec.id)
      try {
        const { tx, alreadyPaid } = await postRecurringCharge(rec, { allowOverdraw: force })
        // Paid already, here or on another device (db/bills.ts): the bill moved on, nothing was charged.
        if (alreadyPaid) {
          setOverdraw(null)
          showToast(`${rec.name} is already paid for that date`)
          return
        }
        setOverdraw(null)
        showToast(
          `${rec.name} ${isIncomeRecurring(rec) ? 'received' : 'posted'}`,
          'success',
          tx
            ? {
                actionLabel: 'Undo',
                onAction: async () => {
                  try {
                    await deleteTxGroup([tx])
                    showToast('Undone')
                  } catch (err) {
                    console.error('[WebRecurring] undo failed:', err)
                    showToast('Could not undo that. Try again.', 'error')
                  }
                },
              }
            : {},
        )
      } catch (e) {
        const err = e as OverdrawError | null
        if (err?.name === 'OverdrawError') {
          setOverdraw({ rec, accountName: err.account, balance: err.balance, amount: err.amount })
          return
        }
        console.error('[WebRecurring] post failed:', e)
        showToast('Could not post it. Try again.', 'error')
      } finally {
        setPosting(null)
      }
    },
    [showToast],
  )

  const payLoanNow = useCallback(
    async ({ amount, from }: { amount: number; from: Account | null }) => {
      const loan = payingLoan?.account
      if (!loan || !from || !(amount > 0)) return
      setLoanSaving(true)
      try {
        const { interest } = await payLoan({ loan, from: from.name, amount, dateIso: new Date().toISOString() })
        setLoanOpen(false)
        showToast(
          interest > 0.005
            ? `Paid ${fmt(amount, loan.currency)}, ${fmt(interest, loan.currency)} of it interest`
            : `Paid ${fmt(amount, loan.currency)} to ${loan.name}`,
        )
      } catch (e) {
        console.error('[WebRecurring] loan payment failed:', e)
        showToast('Could not record the payment. Try again.', 'error')
      } finally {
        setLoanSaving(false)
      }
    },
    [payingLoan, showToast],
  )

  const loading = allRec === undefined

  return (
    <Page
      title="Recurring"
      subtitle={loading ? ' ' : `${active.length} active · ${all.length - active.length} paused`}
      actions={
        <Popover
          align="end"
          width={180}
          label="New recurring"
          trigger={
            <Btn variant="primary" icon={<IPlus size={15} />} aria-label="New recurring">
              New
            </Btn>
          }
        >
          {NEW_RECURRING.map(({ type, label, path }) => (
            <MenuItem key={type} icon={NEW_ICON[type]} onSelect={() => navigate(path)}>
              {label}
            </MenuItem>
          ))}
        </Popover>
      }
    >
      {loading ? (
        <StatsSkeleton />
      ) : (
        <div className="d-stats grid grid-cols-4 gap-5 mb-8">
          <Stat
            label="Bills a month"
            value={fmt(monthlyBills)}
            note={`${bills.length} active ${bills.length === 1 ? 'bill' : 'bills'} · ${fmt(monthlyBills * 12)} a year`}
          />
          <Stat
            label="Income a month"
            value={fmt(monthlyIncome)}
            tone={monthlyIncome ? 'pos' : null}
            note={monthlyIncome ? null : 'No recurring income yet'}
          />
          <Stat
            label="Due now"
            value={String(dueNow.length)}
            tone={dueNow.length ? 'neg' : null}
            note={dueNow.length ? 'Date arrived, not yet posted' : 'Nothing waiting'}
          />
          <Stat
            label="This week"
            value={String(thisWeek.length)}
            tone={thisWeek.length ? 'warn' : null}
            note={
              thisWeek.length
                ? `${fmt(thisWeek.reduce((s, r) => s + (r.amount ?? 0), 0))} in the next 7 days`
                : 'Nothing in the next 7 days'
            }
          />
        </div>
      )}

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-8 d-stack min-w-0">
          <Tabs
            className="mb-4"
            label="Show"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'bills', label: 'Bills', count: all.filter(isBillRecurring).length },
              { value: 'income', label: 'Income', count: all.filter(isIncomeRecurring).length },
              { value: 'transfers', label: 'Transfers', count: all.filter(isTransferRecurring).length },
              { value: 'paused', label: 'Paused', count: all.length - active.length },
              { value: 'all', label: 'All', count: all.length },
            ]}
          />
          <Panel flush className="d-recurring">
            <DataTable
              label="Recurring"
              rows={loading ? [] : rows}
              rowKey={r => r.id!}
              onRowClick={r => navigate(`/recurring/${r.id}`)}
              rowClassName={r => (r.active ? '' : 'opacity-60')}
              empty={
                loading ? (
                  <RowsSkeleton />
                ) : (
                  <Empty
                    art="repeat"
                    title={
                      tab === 'income'
                        ? 'No recurring income'
                        : tab === 'transfers'
                          ? 'No recurring transfers'
                          : tab === 'paused'
                            ? 'Nothing paused'
                            : 'No recurring bills'
                    }
                    body={
                      tab === 'transfers'
                        ? 'Money you move on a schedule, like savings on payday.'
                        : 'Add the bills and pay that come round every month or week.'
                    }
                    action={
                      <Btn
                        variant="primary"
                        onClick={() =>
                          navigate(
                            tab === 'transfers'
                              ? '/recurring/new?type=transfer'
                              : tab === 'income'
                                ? '/recurring/new?type=income'
                                : '/recurring/new',
                          )
                        }
                      >
                        Add one
                      </Btn>
                    }
                  />
                )
              }
              columns={[
                {
                  key: 'name',
                  header: 'Name',
                  render: r => (
                    <span className="flex items-center gap-3 min-w-0">
                      <BillMark
                        name={r.name}
                        cat={catMap[r.category as string] ?? null}
                        transfer={isTransferRecurring(r)}
                        size={18}
                        boxClass="w-[30px] h-[30px] rounded-xl"
                      />
                      {isTransferRecurring(r) ? (
                        /* Under the name, not in Account: that column steps out
                           when room is short, and a transfer is its two ends. */
                        <span className="min-w-0">
                          <MiddleTruncate text={r.name} className="font-medium" />
                          <MiddleTruncate
                            text={`${r.account} to ${r.toAccount ?? '?'}`}
                            className="text-12 d-cell-muted"
                          />
                        </span>
                      ) : (
                        <MiddleTruncate text={r.name} className="font-medium" />
                      )}
                      {!r.active && <span className="d-badge">Paused</span>}
                      {r.split && <span className="d-badge">Split</span>}
                    </span>
                  ),
                },
                {
                  key: 'freq',
                  header: 'Repeats',
                  width: 140,
                  optional: true,
                  render: r => (
                    <span className="d-cell-muted">
                      {r.frequency === 'semimonthly'
                        ? semiDaysLabel(r.semiDays)
                        : (FREQ_LABEL[r.frequency] ?? r.frequency)}
                    </span>
                  ),
                },
                {
                  key: 'next',
                  header: 'Next',
                  width: 200,
                  render: r => {
                    const d = parseDateLocal(r.nextDate)
                    const st = r.active ? dueStatus(r.nextDate) : null
                    return (
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <span className="d-num">
                          {d ? d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) : '—'}
                        </span>
                        {st && st.tone !== 'calm' && (
                          /* A late transfer is money still to move, not a debt: amber, not red. */
                          <span
                            className={`d-badge ${st.tone === 'late' && !isTransferRecurring(r) ? 'd-badge-neg' : 'd-badge-warn'}`}
                          >
                            {isTransferRecurring(r) && st.days < 0 ? 'Not moved yet' : st.label}
                          </span>
                        )}
                      </span>
                    )
                  },
                },
                {
                  key: 'acct',
                  header: 'Account',
                  width: 150,
                  optional: true,
                  render: r => (
                    <span className="flex items-center gap-2 min-w-0">
                      <AccountTile
                        account={acctMap[r.account as string] ?? ({ name: r.account } as Partial<Account>)}
                        size="sm"
                      />
                      <span className="truncate d-cell-muted">{r.account}</span>
                    </span>
                  ),
                },
                {
                  key: 'amt',
                  header: 'Amount',
                  width: 130,
                  align: 'right',
                  render: r => (
                    <span className={`d-num font-semibold ${isIncomeRecurring(r) ? 'd-pos' : ''}`}>
                      {isIncomeRecurring(r) ? '+' : ''}
                      {fmt(r.amount ?? 0)}
                    </span>
                  ),
                },
                /* Only while something is due: with nothing to press, its room
                   goes to the names. */
                ...(rows.some(isDue)
                  ? [
                      {
                        key: 'act',
                        header: '',
                        width: 128,
                        align: 'right' as const,
                        render: (r: Recurring) =>
                          isDue(r) ? (
                            <Btn
                              size="sm"
                              variant="tint"
                              disabled={posting === r.id}
                              onClick={e => {
                                e.stopPropagation()
                                if (isTransferRecurring(r)) setMoveOpen(true)
                                else post(r)
                              }}
                            >
                              {isIncomeRecurring(r) ? 'Received' : isTransferRecurring(r) ? 'Move' : 'Post now'}
                            </Btn>
                          ) : null,
                      },
                    ]
                  : []),
              ]}
            />
          </Panel>
          {/* The phone's own card, its gutters taken off: the column is the gutter here. */}
          {!loading && (tab === 'bills' || tab === 'all') && (
            <BillSpots
              className="-mx-5 mt-6"
              transactions={transactions ?? []}
              recurring={allRec ?? []}
              categories={categories ?? []}
            />
          )}
        </div>

        {!loading && (
          <div className="col-span-4 d-stack-side flex flex-col gap-5 min-w-0">
            {/* The month's bills on a calendar (BillCalendar), its figure on the
                line of the tabs beside it. Picking a day lists what is on it:
                the table already has everything. */}
            <section className="min-w-0">
              <p className="h-[38px] mb-4 flex items-center justify-between gap-3 text-14">
                <span className="truncate text-[var(--d-text-2)]">{cal.figure.label}</span>
                <RollingNumber
                  id="recurring:month"
                  value={cal.figure.amount}
                  format={fmt}
                  className="shrink-0 text-17 font-semibold d-num"
                />
              </p>
              <BillCalendar
                month={cal.month}
                first={cal.first}
                last={cal.last}
                onMonth={cal.showMonth}
                days={cal.days}
                today={cal.today}
                day={cal.day}
                onDay={cal.pickDay}
              />
              {cal.day && cal.list.length > 0 && (
                <div className="mt-4">
                  <MonthList
                    marks={cal.list}
                    onOpen={m => navigate(m.rec ? `/recurring/${m.rec.id}` : `/accounts/${m.account?.id}`)}
                  />
                </div>
              )}
            </section>
            {toMove.length > 0 && (
              <Panel title="To move" flush>
                <div className="pb-2" data-to-move>
                  {toMove.map(r => (
                    <div key={r.id} className="flex items-center gap-3 px-6 py-3">
                      <BillMark transfer size={16} boxClass="w-[30px] h-[30px] rounded-xl" />
                      <span className="flex-1 min-w-0">
                        <span className="block truncate text-14 font-medium">{transferLine(r)}</span>
                        <span className="block text-12 text-[var(--d-text-3)] truncate">from {r.account}</span>
                      </span>
                    </div>
                  ))}
                  <div className="px-6 pt-1 pb-2">
                    <Btn variant="primary" className="w-full justify-center" onClick={() => setMoveOpen(true)}>
                      Review and move
                    </Btn>
                  </div>
                </div>
              </Panel>
            )}
            {cardBills.length > 0 && (
              <Panel title="Card statements" flush>
                <div className="pb-2">
                  {cardBills.map(b => (
                    <div key={b.name} className="flex items-center gap-3 px-6 py-3">
                      <AccountTile account={acctMap[b.name] ?? { name: b.name }} size="sm" />
                      <span className="flex-1 min-w-0">
                        <span className="block truncate text-14 font-medium">{b.name}</span>
                        <span className={`block text-12 ${b.overdue ? 'd-neg' : 'text-[var(--d-text-3)]'}`}>
                          {b.dueDate ? dueWords(new Date(b.dueDate)).text : 'Statement'}
                        </span>
                      </span>
                      <span className="text-14 font-semibold d-num">{fmt(b.amount ?? 0)}</span>
                      <Btn
                        size="sm"
                        variant="tint"
                        onClick={() =>
                          navigate('/transfer', { state: { prefill: { amount: b.amount, toAccount: b.name } } })
                        }
                      >
                        Pay
                      </Btn>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
            {loanDues.length > 0 && (
              <Panel title="Loan payments" flush>
                <div className="pb-2">
                  {loanDues.map(({ account, status }) => (
                    <div key={account.id} className="flex items-center gap-3 px-6 py-3">
                      <AccountTile account={account} size="sm" />
                      <span className="flex-1 min-w-0">
                        <span className="block truncate text-14 font-medium">{account.name}</span>
                        <span className={`block text-12 ${status.overdue ? 'd-neg' : 'text-[var(--d-text-3)]'}`}>
                          {dueWords(status.nextDue!).text}
                        </span>
                      </span>
                      <span className="text-14 font-semibold d-num">
                        {fmt(status.next?.amount ?? 0, account.currency)}
                      </span>
                      <Btn
                        size="sm"
                        variant="tint"
                        onClick={() => {
                          setLoanId(account.id)
                          setLoanOpen(true)
                        }}
                      >
                        Pay
                      </Btn>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
          </div>
        )}
      </div>

      <OverdrawWarningSheet
        open={!!overdraw}
        onClose={() => setOverdraw(null)}
        onSaveAnyway={() => {
          const o = overdraw
          setOverdraw(null)
          if (o) post(o.rec, true)
        }}
        accountName={overdraw?.accountName}
        balance={overdraw?.balance}
        amount={overdraw?.amount}
      />
      <TransferMoveSheet open={moving} onClose={closeMove} due={toMove} />
      {payingLoan && (
        <LoanPaySheet
          open={loanOpen}
          onClose={() => setLoanOpen(false)}
          loan={payingLoan.account}
          accounts={accounts ?? []}
          status={payingLoan.status}
          saving={loanSaving}
          onPay={payLoanNow}
        />
      )}
    </Page>
  )
}
