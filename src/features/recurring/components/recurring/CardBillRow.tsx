import BrandMark from '@/features/accounts/components/BrandMark'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import Button from '@/shared/ui/Button'
import Divider from '@/shared/ui/Divider'

import type { CardBill } from '@/features/accounts/lib/creditBills'

/**
 * A credit card's statement, sitting in the list beside the real bills.
 *
 * It looks like a BillRow on purpose - this is the screen you check to answer
 * "what do I owe this month", and for most people a card statement is the
 * biggest thing on that list. What it is NOT is a recurring record: nothing
 * is stored, and the row disappears the moment the statement is settled.
 *
 * The action is Pay rather than a tap-through, and it opens the transfer form
 * with the card and the amount already in it. A statement is paid by moving
 * money, not by posting an expense - features/accounts/lib/creditBills has why that distinction
 * is the whole reason this is not a real bill.
 */
interface CardBillRowProps {
  bill: CardBill
  onPay: (bill: CardBill) => void
  onOpen?: (bill: CardBill) => void
  isLast: boolean
}

export default function CardBillRow({ bill, onPay, onOpen, isLast }: CardBillRowProps) {
  const brand = accountBrand(bill.account)
  const late = bill.overdue
  const label =
    bill.daysUntil == null
      ? 'No due date'
      : late
        ? `${Math.abs(bill.daysUntil)}d overdue`
        : bill.daysUntil === 0
          ? 'Due today'
          : bill.daysUntil === 1
            ? 'Due tomorrow'
            : `Due in ${bill.daysUntil} days`

  return (
    <>
      {/* The row opens the card, the way every other row in the app opens the
          thing it names - a statement you cannot tap is a dead end on a page
          made of links. Pay stays its own button and stops the press
          bubbling, so the two do not fight over the same tap.

          A div with a button inside cannot itself be a button, so the row is
          a div and the tappable region is the part left of Pay. */}
      <div className="w-full flex items-center gap-3 pr-4">
        <button
          type="button"
          onClick={() => onOpen?.(bill)}
          aria-label={`Open ${bill.name}`}
          className="flex-1 min-w-0 flex items-center gap-3 px-4 py-4 text-left
            active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
        >
          {/* The card's own face, in the 40px box BillMark uses, so the row
            lines up with the bills either side of it. */}
          <span
            className="acct-card shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center text-white"
            style={{ '--card-from': brand.from, '--card-to': brand.to } as React.CSSProperties}
            data-design={normalizeDesign(bill.account.design)}
            aria-hidden="true"
          >
            <BrandMark mark={brand.mark} size={16} className="opacity-95" />
          </span>

          <span className="flex-1 min-w-0">
            <span className="block text-14 font-semibold truncate text-slate-800 dark:text-white">{bill.name}</span>
            <span className="block text-11 truncate">
              <span
                className={late ? 'text-red-500 dark:text-red-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}
              >
                {label}
              </span>
            </span>
          </span>

          {/* The minimum sits under the amount rather than beside the due date.
            Next to "8d overdue" it was the second half of a line that had to
            fit a Pay button too, and it truncated to "min ₱5…" - which is the
            one figure on this row you cannot half-read. */}
          <span className="shrink-0 text-right">
            <span className="block text-14 font-semibold tabular-nums text-slate-800 dark:text-white">
              {/* bill.account is the account row, not its name, so this lookup
                always falls back to the base currency. Kept as it was; the
                cast only says so to the compiler. */}
              {fmt(bill.amount, currencyOfAccountName(bill.account as unknown as string))}
            </span>
            <span className="block text-11 text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
              {bill.minimumDue > 0 ? `min ${fmtCompact(bill.minimumDue)}` : 'statement'}
            </span>
          </span>
        </button>

        <Button
          size="xs"
          variant="tint"
          className="shrink-0 px-3"
          onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation()
            onPay(bill)
          }}
        >
          Pay
        </Button>
      </div>
      {!isLast && <Divider inset="glyph" />}
    </>
  )
}
