import BrandMark from '@/features/accounts/components/BrandMark'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'
import { dueWords } from '@/shared/lib/dayWords'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'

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
  const due = bill.dueDate ? dueWords(new Date(bill.dueDate)) : null

  return (
    /* The row opens the card, the way every other row in the app opens the
       thing it names, and Pay is a button of its own beside it. */
    <ListRow
      onClick={() => onOpen?.(bill)}
      aria-label={`Open ${bill.name}`}
      // The card's own face, in the 40px box BillMark uses.
      tile={
        <span
          className="acct-card shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center text-white"
          style={{ '--card-from': brand.from, '--card-to': brand.to } as React.CSSProperties}
          data-design={normalizeDesign(bill.account.design)}
          aria-hidden="true"
        >
          <BrandMark mark={brand.mark} size={16} className="opacity-95" />
        </span>
      }
      title={bill.name}
      /* bill.account is the account row, not its name, so this lookup always
         falls back to the base currency. Kept as it was; the cast only says so
         to the compiler. */
      value={fmt(bill.amount, currencyOfAccountName(bill.account as unknown as string))}
      // It wraps before it cuts: how late it is is the thing not to half-read.
      sub={
        <span className={due?.late ? 'text-red-500 dark:text-red-400 font-semibold' : undefined}>
          {due?.text ?? 'No due date'}
        </span>
      }
      subLines="all"
      note={bill.minimumDue > 0 ? `min ${fmtCompact(bill.minimumDue)}` : 'statement'}
      action={
        <Button size="xs" variant="tint" className="px-3" onClick={() => onPay(bill)}>
          Pay
        </Button>
      }
      line={!isLast}
    />
  )
}
