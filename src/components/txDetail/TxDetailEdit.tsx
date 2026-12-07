import { EditRow as EditRowJs, RowInput as RowInputJs, RowDate as RowDateJs, RowPicker as RowPickerJs } from '../FormRows'
import { baseSymbol, baseDecimals, zeroAmount } from '../../lib/money'
import { typedAmount } from '../../utils/moneyInput'
import CategoryGlyph from '../CategoryGlyph'
import Card from '../ui/Card'
import { cloneElement } from 'react'
import { fmtDisplayDate } from './format'
import type { Account, Category, Transaction } from '../../types'

/* FormRows is still JS, where every destructured prop reads as required and
   untyped: these are the props the rows take. */
const EditRow = EditRowJs as (p: { label: string, isLast?: boolean, children: React.ReactNode }) => React.JSX.Element
const RowInput = RowInputJs as (p: React.InputHTMLAttributes<HTMLInputElement>) => React.JSX.Element
const RowDate = RowDateJs as (p: { value: string, onChange: (e: { target: { value: string } }) => void, display: string }) => React.JSX.Element
const RowPicker = RowPickerJs as (p: { label?: string, dot?: string, icon?: React.ReactNode, placeholder: string, onClick: () => void }) => React.JSX.Element

export interface TxDetailEditProps {
  mode: string
  editAmount: string
  txCur: string
  setEditAmount: (v: string) => void
  editDescription: string
  setEditDescription: (v: string) => void
  editDate: string
  setEditDate: (v: string) => void
  rec: Transaction
  editCategory: Category | null
  setShowCatPicker: (open: boolean) => void
  editAccount: Account | null
  setShowAcctPicker: (open: boolean) => void
  editFrom: Account | null
  setShowFromPicker: (open: boolean) => void
  editTo: Account | null
  setShowToPicker: (open: boolean) => void
}

/** A transaction sheet's inline edit. Part of ../TxDetailSheet.jsx. */
export default function TxDetailEdit({ mode, editAmount, txCur, setEditAmount, editDescription, setEditDescription, editDate, setEditDate, rec, editCategory, setShowCatPicker, editAccount, setShowAcctPicker, editFrom, setShowFromPicker, editTo, setShowToPicker }: TxDetailEditProps) {
  return (
    <>
      {/* ── EDIT MODE ── */}
      {mode === 'edit' && (
        <div className="pt-2">
          {(() => {
            const rows = [
              <EditRow key="amt" label="Amount">
                {/* The sign is part of the displayed value rather than a
                    separate span. As a span it landed at the LEFT of the
                    value column - the input is flex-1, so it claimed the
                    space and pushed the ₱ back against the label, reading
                    "Amount ₱      300". onChange keeps only the figure
                    (typedAmount, ungrouped like the value it prefills),
                    so the prefix round-trips harmlessly. */}
                <RowInput
                  value={editAmount ? `${baseSymbol(txCur)}${editAmount}` : ''}
                  onChange={e => {
                    const v = typedAmount(e.target.value, baseDecimals(txCur))
                    if (v !== null) setEditAmount(v)
                  }}
                  placeholder={`${baseSymbol(txCur)}${zeroAmount(txCur)}`}
                  inputMode="decimal"
                  autoFocus
                />
              </EditRow>,
              <EditRow key="desc" label="Description">
                <RowInput
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  placeholder="Optional"
                  maxLength={100}
                />
              </EditRow>,
              <EditRow key="date" label="Date">
                <RowDate
                  value={editDate}
                  onChange={e => setEditDate(e.target.value)}
                  display={editDate ? fmtDisplayDate(`${editDate}T00:00:00`) : ''}
                />
              </EditRow>,
              ...(rec.type !== 'transfer' ? [
                <EditRow key="cat" label="Category">
                  <RowPicker
                    label={editCategory?.name}
                    icon={<CategoryGlyph cat={editCategory} size={17} emoji="🏷️" />}
                    placeholder="Choose"
                    onClick={() => setShowCatPicker(true)}
                  />
                </EditRow>,
                <EditRow key="acct" label="Account">
                  <RowPicker
                    label={editAccount?.name}
                    dot={editAccount?.color}
                    placeholder="Choose"
                    onClick={() => setShowAcctPicker(true)}
                  />
                </EditRow>,
              ] : [
                <EditRow key="from" label="From">
                  <RowPicker
                    label={editFrom?.name}
                    dot={editFrom?.color}
                    placeholder="Choose"
                    onClick={() => setShowFromPicker(true)}
                  />
                </EditRow>,
                <EditRow key="to" label="To">
                  <RowPicker
                    label={editTo?.name}
                    dot={editTo?.color}
                    placeholder="Choose"
                    onClick={() => setShowToPicker(true)}
                  />
                </EditRow>,
              ]),
            ]
            return (
              <Card surface="recessed" clip>
                {rows.map((row, i) =>
                  // isLast is injected here so each row does not have to
                  // be told the length of a list it cannot see.
                  cloneElement(row, { isLast: i === rows.length - 1 }))}
              </Card>
            )
          })()}
        </div>
      )}
    </>
  )
}
