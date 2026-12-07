/** The account form's body, the same for the sheet and the page. Part of ./AccountFormSheet.tsx. */

import { IconTrash } from '@/shared/components/Icons'
import Button from '@/shared/ui/Button'

import AccountFormBalance from './AccountFormBalance'
import AccountFormIdentity from './AccountFormIdentity'
import AccountFormQr from './AccountFormQr'
import AccountFormTerms from './AccountFormTerms'

import type { CardStyleDraft } from '@/features/accounts/components/CardStyleSheet'
import type { AccountFormState } from '@/features/accounts/hooks/useAccountFormState'
import type { Account } from '@/types'
import type { ReactNode } from 'react'

export interface AccountFormBodyProps {
  f: AccountFormState
  account?: Account | null
  isPage: boolean
  isEdit: boolean
  isLoanType: boolean
  isInvestmentType: boolean
  isCardType: boolean
  presetColor: string | null
  balanceFromField: (s: string) => number
  draft: CardStyleDraft
  isParentItself: boolean
  potentialParents: Account[]
  owedField: string
  owedChange: number
  adjustDiff: number
  loanRate: string
  loanMonthsLeft: number | null
  pickQrFile: () => void
  onQrFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  handleSave: () => void
  handleDeleteCheck: () => void
  /** The delete confirmation, shown here in the sheet's confirm-delete mode. */
  deleteBody: ReactNode
}

/* One body, two chromes. Everything below is identical whether this is a
   sheet or a page - only the frame around it changes, at the bottom of
   AccountFormSheet. */
export default function AccountFormBody({
  f, account, isPage, isEdit, isLoanType, isInvestmentType, isCardType, presetColor, balanceFromField,
  draft, isParentItself, potentialParents, owedField, owedChange, adjustDiff, loanRate, loanMonthsLeft,
  pickQrFile, onQrFileChange, handleSave, handleDeleteCheck, deleteBody,
}: AccountFormBodyProps) {
  const { mode, saving } = f
  return (
    <>
        {/* ── Form mode ──
            Still rendered under the page's delete modal: the account has not
            been deleted, so the form has no business disappearing. */}
        {(mode === 'form' || (isPage && mode === 'confirm-delete')) && (
          <div className="px-5 pt-5 pb-2 flex flex-col gap-4">

            <AccountFormIdentity
              isInvestmentType={isInvestmentType}
              isLoanType={isLoanType}
              account={account}
              name={f.name}
              type={f.type}
              kind={f.kind}
              color={f.color}
              customColor={f.customColor}
              presetColor={presetColor}
              currency={f.currency}
              isEdit={isEdit}
              balanceFromField={balanceFromField}
              startingBal={f.startingBal}
              draft={draft}
              setDraft={f.setDraft}
              setStyleOpen={f.setStyleOpen}
              setName={f.setName}
              setNameError={f.setNameError}
              nameError={f.nameError}
              setType={f.setType}
              setRole={f.setRole}
              scheme={f.scheme}
              setScheme={f.setScheme}
              setKind={f.setKind}
              role={f.role}
              isParentItself={isParentItself}
              potentialParents={potentialParents}
              setParentName={f.setParentName}
              parentName={f.parentName}
            />

            <AccountFormBalance
              isEdit={isEdit}
              isInvestmentType={isInvestmentType}
              isCardType={isCardType}
              isLoanType={isLoanType}
              owedField={owedField}
              startingBal={f.startingBal}
              setOwedNow={f.setOwedNow}
              currency={f.currency}
              setStartingBal={f.setStartingBal}
              owedChange={owedChange}
              adjustDiff={adjustDiff}
              setCurrencyOpen={f.setCurrencyOpen}
              saving={saving}
              investedStart={f.investedStart}
              setInvestedStart={f.setInvestedStart}
            />

            <AccountFormTerms
              isLoanType={isLoanType}
              minPayment={f.minPayment}
              setMinPayment={f.setMinPayment}
              currency={f.currency}
              dueDay={f.dueDay}
              setDueDay={f.setDueDay}
              isEdit={isEdit}
              loanMonths={f.loanMonths}
              setLoanMonths={f.setLoanMonths}
              interestRate={f.interestRate}
              setInterestRate={f.setInterestRate}
              loanRate={loanRate}
              loanMonthsLeft={loanMonthsLeft}
              type={f.type}
              creditLimit={f.creditLimit}
              setCreditLimit={f.setCreditLimit}
              lateFee={f.lateFee}
              setLateFee={f.setLateFee}
              cutoffDay={f.cutoffDay}
              setCutoffDay={f.setCutoffDay}
              statementDay={f.statementDay}
              setStatementDay={f.setStatementDay}
            />

            <AccountFormQr
              isLoanType={isLoanType}
              isInvestmentType={isInvestmentType}
              qrImage={f.qrImage}
              pickQrFile={pickQrFile}
              setQrImage={f.setQrImage}
              qrFileRef={f.qrFileRef}
              onQrFileChange={onQrFileChange}
            />

            {/* Save, on the page only.

                No Cancel beside it there: the back button in the header is
                the cancel, and offering two of them side by side invites the
                question of whether they do different things. In the sheet the
                Cancel/Save pair is Sheet's footer, pinned under the body so
                it cannot scroll out of reach. */}
            {isPage && (
              <div className="flex gap-3 pt-2">
                <Button className="flex-1" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add account'}
                </Button>
              </div>
            )}

            {/* Last, and quiet. Text on the page rather than a filled red
                button: deleting an account is rare and irreversible, and a
                solid red block competes with Save for the eye every time
                someone comes here to change a credit limit. */}
            {isPage && isEdit && (
              <button
                onClick={handleDeleteCheck}
                disabled={saving}
                className="mt-1 mx-auto px-4 py-2.5 rounded-xl text-13 font-semibold
                  text-red-500 dark:text-red-400 disabled:opacity-40
                  active:bg-red-50 dark:active:bg-red-500/10 transition-colors"
              >
                Delete account
              </button>
            )}
          </div>
        )}

        {/* ── Confirm delete mode ──
            The heading came out of the panel header and into the body: it is
            centred and topped with the trash icon, which is not what Sheet's
            left-aligned title is, so the dialog is named by ariaLabel
            instead. flex rather than text-center because Preflight sets
            `svg { display: block }`, so the icon was a block box inside a
            text-align container and sat against the left padding. */}
        {mode === 'confirm-delete' && !isPage && (
          <div className="px-5 pt-1 pb-2">
            <div className="flex flex-col items-center mb-5">
              <span className="text-red-500 dark:text-red-400"><IconTrash size={24} /></span>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-white mt-2">Delete account?</h3>
            </div>
            {deleteBody}
          </div>
        )}
        <div className="h-8" />
    </>
  )
}
