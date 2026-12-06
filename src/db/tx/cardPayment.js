/** Paying a credit card. Part of db/txHelpers.js. */

import db, { UNSYNCED } from '../db'
import { applyBalanceEffect } from '../balances'
import { currencyOfAccountName } from '../../lib/fxContext'
import { estimateConversion } from '../../lib/transferLegs'
import { OverdrawError, checkOverdraw } from './overdraw'

/**
 * Pay a credit card.
 *
 * ── A transfer, not an expense, and this is the one place it matters most ──
 *
 * Every peso on a card statement was already booked as an expense when you
 * swiped. Paying the statement moves money between two accounts you own; it
 * buys nothing. Writing it as an expense would count the month's spending a
 * second time and charge it to whatever category the payment carried, which
 * is the whole reason lib/creditBills.js refuses to model a statement as a
 * recurring bill. So: one transfer row, from the funding account to the card,
 * with no category on it.
 *
 * Nothing else is needed for the maths to work. getCreditStatus already reads
 * every transfer INTO the card as a payment and nets it against what has been
 * billed, so a row written here lands in the statement, the carried balance
 * and the available credit at once.
 *
 * The overdraw check is here rather than in the caller for the same reason it
 * is inside postRecurringCharge: it has to happen in the same decision as the
 * write, because a balance can change between a review sheet and a commit.
 * Callers catch OverdrawError and retry with allowOverdraw.
 *
 * ── `amount` is what reaches the CARD ──
 *
 * In the card's currency, because that is what the sheet asks for: the
 * statement, the minimum, the balance. When the money comes from an account
 * in another currency, what LEAVES it is a different number, and that is the
 * one the row's `amount` has to hold - see lib/transferLegs.js. The caller
 * passes it as `sourceAmount` when it showed one; otherwise it is estimated
 * at today's rate, and with no rate at all the payment is refused rather
 * than written as the same number in two currencies.
 *
 * @param {{cardName: string, fromName: string, amount: number,
 *          sourceAmount?: number|null, allowOverdraw?: boolean}} input
 * @returns {Promise<number|null>} the new row's id, for an undo
 */
export async function postCardPayment({ cardName, fromName, amount, sourceAmount = null, allowOverdraw = false }) {
  if (!cardName || !fromName) throw new Error('A payment needs an account on both ends.')
  if (!(amount > 0)) throw new Error('A payment needs an amount.')
  if (cardName === fromName) throw new Error('A card cannot pay itself.')

  const cardCur = currencyOfAccountName(cardName)
  const fromCur = currencyOfAccountName(fromName)
  const crosses = cardCur !== fromCur
  const sent = crosses
    ? (sourceAmount > 0 ? sourceAmount : estimateConversion(amount, cardCur, fromCur))
    : amount
  if (sent == null) throw new Error(`There is no exchange rate for ${fromCur} to ${cardCur} yet.`)
  const leg = crosses ? { toAmount: amount, toCurrency: cardCur } : {}

  if (!allowOverdraw) {
    const over = await checkOverdraw(fromName, sent)
    if (over) throw new OverdrawError(over.name, over.balance ?? 0, sent)
  }

  const nowISO = new Date().toISOString()
  let addedId = null

  await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
    addedId = await db.transactions.add({
      txId:        crypto.randomUUID(),
      type:        'transfer',
      amount:      sent,
      ...leg,
      fromAccount: fromName,
      toAccount:   cardName,
      date:        nowISO,
      synced:      UNSYNCED,
      updatedAt:   nowISO,
    })
    await applyBalanceEffect(/** @type {Transaction} */ (
      { type: 'transfer', amount: sent, ...leg, fromAccount: fromName, toAccount: cardName }))
  })

  return addedId
}
