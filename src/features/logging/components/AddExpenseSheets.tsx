import AccountPickerSheet from '@/features/accounts/components/AccountPickerSheet'
import { fmtShortDate, fmtDateLabel } from '@/features/logging/lib/terms'
import DiscardSheet from '@/shared/components/DiscardSheet'

import DupWarningSheet from './DupWarningSheet'
import OverdrawWarningSheet from './OverdrawWarningSheet'
import TemplatePickerSheet from './TemplatePickerSheet'
import TxConfirmSheet from './TxConfirmSheet'

import type { SplitLeg } from './AddExpenseCategory'
import type { StatementBill } from './AddExpenseInstallment'
import type { PersonShare } from '@/features/logging/lib/expenseSave'
import type { useLeaveGuard } from '@/shared/hooks/useBackGuard'
import type { Account, Category, Template } from '@/types'

export interface AddExpenseSheetsProps {
  accounts: Account[] | undefined
  categories: Category[] | undefined
  account: Account | null
  category: Category | null
  amount: number
  description: string
  date: string
  saving: boolean
  skipConfirm: unknown
  isInstallment: boolean
  installMonths: number
  installTotal: number
  installLast: string | null
  dateBill: StatementBill | null
  lastBill: StatementBill | null
  splitLegs: SplitLeg[] | null
  people: PersonShare[] | null
  showAcctSheet: boolean
  setShowAcctSheet: (open: boolean) => void
  showConfirm: boolean
  setShowConfirm: (open: boolean) => void
  showTemplates: boolean
  setShowTemplates: (open: boolean) => void
  overdraw: { accountName: string; balance: number; amount: number } | null
  setOverdraw: (v: { accountName: string; balance: number; amount: number } | null) => void
  dupWarning: boolean
  setDupWarning: (open: boolean) => void
  chooseAccount: (acct: Account | null) => void
  applyTemplate: (tpl: Template) => void
  handleSave: (templateData: Template | null) => Promise<void>
  continueAfterBalanceCheck: () => Promise<void>
  leaveGuard: ReturnType<typeof useLeaveGuard>
}

/** Every sheet the expense form opens over itself. Part of ./AddExpense.tsx. */
export default function AddExpenseSheets({
  accounts,
  categories,
  account,
  category,
  amount,
  description,
  date,
  saving,
  skipConfirm,
  isInstallment,
  installMonths,
  installTotal,
  installLast,
  dateBill,
  lastBill,
  splitLegs,
  people,
  showAcctSheet,
  setShowAcctSheet,
  showConfirm,
  setShowConfirm,
  showTemplates,
  setShowTemplates,
  overdraw,
  setOverdraw,
  dupWarning,
  setDupWarning,
  chooseAccount,
  applyTemplate,
  handleSave,
  continueAfterBalanceCheck,
  leaveGuard,
}: AddExpenseSheetsProps) {
  return (
    <>
      {/* ── Sheets ── */}
      <AccountPickerSheet
        open={showAcctSheet}
        onClose={() => setShowAcctSheet(false)}
        accounts={accounts ?? []}
        selected={account}
        onSelect={chooseAccount}
      />
      <TxConfirmSheet
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleSave}
        saving={saving}
        type="expense"
        amount={amount}
        description={description}
        category={category}
        splitLegs={isInstallment ? null : splitLegs}
        people={isInstallment ? null : people}
        catByName={Object.fromEntries((categories ?? []).map(c => [c.name, c]))}
        account={account}
        onSaveTemplate={() => {}}
        installment={
          isInstallment
            ? {
                months: installMonths,
                monthly: amount,
                total: installTotal,
                // When each is due, as the form's line says; the billing dates if the card has no due day.
                firstLabel: dateBill?.due ? fmtShortDate(dateBill.due) : fmtDateLabel(date),
                lastLabel: lastBill?.due ? fmtShortDate(lastBill.due) : fmtDateLabel(installLast!),
              }
            : null
        }
      />
      <TemplatePickerSheet
        open={showTemplates}
        onClose={() => setShowTemplates(false)}
        type="expense"
        onSelect={applyTemplate}
      />
      <OverdrawWarningSheet
        open={!!overdraw}
        onClose={() => setOverdraw(null)}
        onSaveAnyway={() => {
          setOverdraw(null)
          continueAfterBalanceCheck()
        }}
        accountName={overdraw?.accountName}
        balance={overdraw?.balance}
        amount={overdraw?.amount}
      />
      <DupWarningSheet
        open={dupWarning}
        onClose={() => setDupWarning(false)}
        onSaveAnyway={() => {
          if (skipConfirm) {
            handleSave(null)
          } else {
            setShowConfirm(true)
          }
        }}
        amount={amount}
        account={account}
        type="expense"
        date={date}
      />
      {/* Before what you typed is thrown away (shared/hooks/useBackGuard.ts). */}
      <DiscardSheet open={leaveGuard.asking} onKeep={leaveGuard.keep} onDiscard={leaveGuard.discard} />
    </>
  )
}
