import { TYPE_LABEL, fmt } from '@/features/accounts/components/Accounts'
import BrandMark from '@/features/accounts/components/BrandMark'
import CreditSections from '@/features/accounts/components/CreditSections'
import { TxList } from '@/features/accounts/components/DetailBits'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { ordinal } from '@/features/recurring/lib/recurring'
import { IconChevronRight } from '@/shared/components/Icons'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { AcctFmt, CreditData, LoanInfo, RunningTx } from '@/features/accounts/components/AccountDetail'
import type { DetailTx } from '@/features/accounts/components/DetailParts'
import type { AccountPrefill } from '@/features/accounts/components/form/AccountFormSheet'
import type { Statement } from '@/features/accounts/lib/creditStatements'
import type { Account, Category, Transaction } from '@/types'
import type { NavigateFunction } from 'react-router-dom'

/**
 * A due date, written out.
 *
 * With the year, unlike fmtCycleDate: a cycle range is always recent enough
 * to read without one, and a due date can be months overdue - "by 15 Sep" on
 * a statement from last year says the wrong thing confidently.
 */
function fmtDueDate(d?: Date | null) {
  if (!d) return ''
  return d.toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' })
}

export interface AccountDetailBodyProps {
  isCredit: boolean
  creditData: CreditData | null
  account: Account
  statements: Statement[]
  acctFmt: AcctFmt
  setPayOpen: (open: boolean) => void
  setSelectedTx: (tx: DetailTx) => void
  catMap: Record<string, Category>
  isParent: boolean
  /** Its sub-accounts. */
  children: Account[]
  navigate: NavigateFunction
  setFormPrefill: (prefill: AccountPrefill) => void
  setFormOpen: (open: boolean) => void
  acctTxs: Transaction[]
  txsWithRunning: RunningTx[]
  isLoan: boolean
  loanInfo: LoanInfo | null
  setLoanPayOpen: (open: boolean) => void
  isInvestment: boolean
}

/** An account page's detail: its figures, a loan's next payment, and its transactions. Part of ../AccountDetail.tsx. */
export default function AccountDetailBody({
  isCredit,
  creditData,
  account,
  statements,
  acctFmt,
  setPayOpen,
  setSelectedTx,
  catMap,
  isParent,
  children,
  navigate,
  setFormPrefill,
  setFormOpen,
  acctTxs,
  txsWithRunning,
  isLoan,
  loanInfo,
  setLoanPayOpen,
  isInvestment,
}: AccountDetailBodyProps) {
  return (
    <>
      {/* ── Everything below is the detail, unchanged from the sheet ── */}
      <div className="px-5 pt-7">
        {isCredit && creditData ? (
          /* The cycle that wants something from you leads, the others fold
             away, and every statement before is a page of its own
             (accounts/CreditSections.tsx). */
          <CreditSections
            account={account}
            credit={creditData}
            statements={statements}
            money={acctFmt}
            onPay={() => setPayOpen(true)}
            onSelect={setSelectedTx}
            catMap={catMap}
          />
        ) : isParent ? (
          <>
            <SectionLabel gap="loose">Sub-accounts · {children.length}</SectionLabel>
            <Card clip className="mb-3">
              {children.map((child, i) => (
                <div key={child.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/accounts/${child.id}`)}
                    className="w-full text-left flex items-center gap-3 px-4 py-3.5
                      active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
                  >
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${accountBrand(child).from}, ${accountBrand(child).to})`,
                      }}
                    >
                      <BrandMark mark={accountBrand(child).mark} size={16} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-13 font-semibold text-slate-800 dark:text-slate-100 truncate">{child.name}</p>
                      <p className="text-10 text-slate-500 dark:text-slate-400">{TYPE_LABEL[child.type]}</p>
                    </div>
                    <p className="text-13 font-bold tabular-nums text-slate-700 dark:text-slate-200">
                      {fmt(child.balance ?? 0, child.currency)}
                    </p>
                    <span className="text-slate-300 dark:text-slate-600 shrink-0">
                      <IconChevronRight />
                    </span>
                  </button>
                  {i < children.length - 1 && <Divider inset="row" />}
                </div>
              ))}
            </Card>
            <Button
              variant="tint"
              size="sm"
              block
              className="mb-5"
              onClick={() => {
                setFormPrefill({ parentName: account.name })
                setFormOpen(true)
              }}
            >
              + Add sub-account
            </Button>

            {acctTxs.length > 0 && (
              <>
                <SectionLabel gap="loose">Direct transactions · {acctTxs.length}</SectionLabel>
                <TxList txs={txsWithRunning} accountName={account.name} onSelect={setSelectedTx} catMap={catMap} />
              </>
            )}
          </>
        ) : (
          <>
            {/* ── A loan's next payment, as one card ──
                The same card the credit page leads with - what is due, when,
                and the verb - so the two things you owe on read alike. */}
            {isLoan && loanInfo && loanInfo.owed > 0.005 && (
              <Card padding="md" className="mb-5">
                <div className="flex items-baseline justify-between gap-3">
                  <SectionLabel inset="none" gap="none">
                    Next payment
                  </SectionLabel>
                  {loanInfo.nextDue && (
                    <span className="text-11 tabular-nums text-slate-400 dark:text-slate-500">
                      {fmtDueDate(loanInfo.nextDue)}
                    </span>
                  )}
                </div>
                {loanInfo.next ? (
                  <>
                    <div className="mt-2.5 flex items-baseline justify-between gap-3">
                      <span className="text-13 text-slate-500 dark:text-slate-400">Amount</span>
                      <span className="text-22 font-bold tabular-nums text-slate-900 dark:text-white">
                        {acctFmt(loanInfo.next.amount)}
                      </span>
                    </div>
                    <p className="mt-1 text-12 text-slate-500 dark:text-slate-400 tabular-nums">
                      {acctFmt(loanInfo.next.principal)} off what you owe · {acctFmt(loanInfo.next.interest)} interest
                    </p>
                    {loanInfo.overdue ? (
                      <p className="mt-2 text-12 font-semibold text-red-500 dark:text-red-400">
                        Overdue since {fmtDueDate(loanInfo.nextDue)}
                      </p>
                    ) : loanInfo.paidThisCycle ? (
                      <p className="mt-2 text-12 font-semibold text-emerald-600 dark:text-emerald-400">
                        This month is paid
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="mt-3 text-13 text-slate-500 dark:text-slate-400">
                    Add the monthly payment in Edit to see what is due.
                  </p>
                )}
                {!account.dueDate && loanInfo.next && (
                  <p className="mt-2 text-12 text-slate-500 dark:text-slate-400">
                    Add a due day in Edit to be reminded.
                  </p>
                )}
                <Button block className="mt-3" onClick={() => setLoanPayOpen(true)}>
                  Make a payment
                </Button>
                {account.dueDate ? (
                  <p className="mt-2 text-center text-11 text-slate-400 dark:text-slate-500">
                    Due on the {ordinal(account.dueDate)} of every month
                  </p>
                ) : null}
              </Card>
            )}

            <SectionLabel gap="loose">Transactions · {acctTxs.length}</SectionLabel>
            {acctTxs.length === 0 ? (
              <EmptyState
                art="ledger"
                title="No transactions yet"
                body={
                  isInvestment
                    ? 'Money you move in, and each value you save, shows up here'
                    : isLoan
                      ? 'Payments you make show up here'
                      : 'Anything you spend or receive here will show up'
                }
              />
            ) : (
              <TxList txs={txsWithRunning} accountName={account.name} onSelect={setSelectedTx} catMap={catMap} />
            )}
          </>
        )}
      </div>
    </>
  )
}
