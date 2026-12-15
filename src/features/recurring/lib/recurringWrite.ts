import db from '@/db/db'
import { parseMoney } from '@/shared/lib/money/moneyInput'

import { snapToCutoff, dueDayOf, stepsByMonth, semiDaysOf, DEFAULT_SEMI_DAYS } from './recurring'

import type { BillSplit, Recurring } from '@/types'

/**
 * Validating and writing a bill, in one place, for two very different screens.
 *
 * The mobile app edits a bill on a full page - a big amount at the top, a
 * category rail, a frequency row you scroll - and the desktop layer edits it
 * in a sheet with a stacked column of fields. Those are two layouts of the
 * same record, and the layout is the only part that should differ. When the
 * writer lived inside the sheet, giving mobile its own page meant either
 * importing a sheet to call one function out of it, or writing the second
 * copy of "is this valid, and what row does it become" - and two copies of a
 * validator is how one screen starts accepting a bill the other rejects.
 *
 * So both screens own their fields and their chrome, and neither owns this.
 */

/** A bill as its form holds it: what was typed, and what was picked. */
export interface RecurringDraft {
  name?: string
  /** The amount as typed. */
  amountStr?: string
  category?: { name: string } | null
  account?: { name: string } | null
  frequency?: string
  /** YYYY-MM-DD */
  nextDate?: string
  active?: boolean
  split?: BillSplit | null
  /** 'inflow' for income, 'transfer' for a move between your own accounts;
   *  absent from the desktop sheet, which predates both. */
  type?: string
  /** A transfer's destination. `account` is where it leaves. */
  toAccount?: { name: string } | null
  /** Twice a month: the two days chosen (recurring.ts semiDaysOf). */
  semiDays?: number[] | null
}

/** A draft validateRecurring has passed: everything the row needs is there. */
export type ValidRecurringDraft = RecurringDraft & {
  name: string
  amountStr: string
  /** Null only for a transfer, which moves money and buys nothing. */
  category: { name: string } | null
  account: { name: string }
  frequency: string
  nextDate: string
}

/** What is wrong with a draft, by field. */
export type RecurringErrors = Partial<
  Record<'name' | 'amount' | 'category' | 'account' | 'toAccount' | 'nextDate', string>
>

/**
 * What is wrong with this draft, keyed by field.
 *
 * An empty object means it is fine. The keys match the form's own field
 * names so a caller can drop the result straight into its error state.
 */
export function validateRecurring({ name, amountStr, category, account, nextDate, type, toAccount }: RecurringDraft) {
  const errs: RecurringErrors = {}
  const transfer = type === 'transfer'
  /* A transfer may go unnamed: "To BPI savings" says what it is
     (transferName), and making someone type it is a step for nothing. */
  if (!transfer && !name?.trim()) errs.name = 'Required'
  const amount = parseMoney(amountStr)
  if (!amountStr || amount <= 0) errs.amount = 'Enter a valid amount'
  // A transfer buys nothing, so it has no category to file it under.
  if (!transfer && !category) errs.category = 'Select a category'
  if (!account) errs.account = 'Select an account'
  if (transfer) {
    if (!toAccount) errs.toAccount = 'Select an account'
    else if (account && toAccount.name === account.name) errs.toAccount = 'Pick a different account'
  }
  if (!nextDate) errs.nextDate = 'Required'
  return errs
}

/** What a transfer is called when nobody named it: where the money goes. */
export const transferName = (name: string | null | undefined, toAccount: string | null | undefined) =>
  name?.trim() || (toAccount ? `To ${toAccount}` : 'Transfer')

/**
 * The day of the month a bill is really due on: the `dueDay` a row keeps so a
 * bill due on the 31st does not settle on the 28th after its first February
 * (features/recurring/lib/recurring.ts, advanceNextDate). Null for a frequency that does not
 * step by months - a weekly bill has no day of the month to protect.
 *
 * Set from the date when a bill is made or its date is changed. Saving a bill
 * WITHOUT changing the date keeps the day already on it: the date a Jan 31
 * bill shows in February is the 28th, and reading the day off that would
 * overwrite the 31st with the thing it exists to remember.
 *
 * @param nextDate  YYYY-MM-DD
 * @param prev  the row as it was, when editing
 */
export function resolveDueDay(
  frequency: string,
  nextDate: string,
  prev: { nextDate?: string | null; dueDay?: number | null } | null = null,
): number | null {
  if (!stepsByMonth(frequency)) return null
  const unchanged = !!prev && String(prev.nextDate ?? '').slice(0, 10) === String(nextDate ?? '').slice(0, 10)
  return dueDayOf(nextDate, unchanged ? prev?.dueDay : null)
}

/** The row a valid draft becomes. Names, not ids - see the db schema.
 *
 * @param prev  the row as it was, when editing
 */
export function toRecurringRow(
  {
    name,
    amountStr,
    category,
    account,
    frequency,
    nextDate,
    active,
    split,
    type,
    toAccount,
    semiDays,
  }: ValidRecurringDraft,
  prev: { nextDate?: string | null; dueDay?: number | null } | null = null,
) {
  const income = type === 'inflow'
  const transfer = type === 'transfer'
  // Twice a month lands on the cut-offs, whatever day was picked.
  const semi = frequency === 'semimonthly'
  const days = semiDaysOf(semiDays)
  const date = semi ? snapToCutoff(nextDate, days) : nextDate
  return {
    name: transfer ? transferName(name, toAccount?.name) : name.trim(),
    amount: parseMoney(amountStr),
    category: transfer ? null : (category?.name ?? null),
    account: account.name,
    frequency,
    nextDate: date,
    /* The intended day of the month, which advanceNextDate clamps from each
       time. Only the Dexie field: sync.ts carries it to the cloud. */
    dueDay: resolveDueDay(frequency, date, prev),
    active,
    /* A standing division, stored as TYPED rather than resolved, so it
       re-divides whatever the bill charges this month. null rather than an
       empty object for a bill nobody shares - the write path checks
       `people.length` and an empty shape would be a lie about intent. Income
       is never divided. */
    split: !income && !transfer && split?.people?.length ? split : null,
    // Where a transfer goes; null on the other kinds, so a switch away clears it.
    toAccount: transfer ? (toAccount?.name ?? null) : null,
    /* The two days of a twice-a-month item. Null for the 15th and the last
       day, the default, so rows that never chose stay as they were, and for
       every other frequency. */
    semiDays: semi && (days[0] !== DEFAULT_SEMI_DAYS[0] || days[1] !== DEFAULT_SEMI_DAYS[1]) ? days : null,
    /* 'inflow' for income that arrives on a schedule, 'expense' for a bill.
       Left out when the caller does not say - the desktop sheet predates
       income - so editing a salary there cannot turn it into a bill. */
    ...(type ? { type: income ? 'inflow' : transfer ? 'transfer' : 'expense' } : {}),
  }
}

/** Income that arrives on a schedule, rather than a bill. */
export { isIncomeRecurring, isTransferRecurring, isBillRecurring } from './recurring'

/**
 * Write it, and say which of the two things happened.
 *
 * Returns 'created' or 'updated' rather than a toast string: the page and the
 * sheet word their confirmations differently, and a writer that picks the
 * wording is a writer that has to know which screen called it.
 */
export async function saveRecurring(draft: ValidRecurringDraft, editRec: Recurring | null = null) {
  const row = toRecurringRow(draft, editRec)
  if (editRec) {
    await db.recurring.update(editRec.id!, row)
    return 'updated'
  }
  await db.recurring.add(row)
  return 'created'
}
