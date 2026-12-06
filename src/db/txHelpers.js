/* The front door: callers and tests import from here; the work lives in ./tx/:
   overdraw, recurringCharge, edits, cardPayment, deleteRestore, special
   (templates, refunds, split expenses) and settle. */

export {
  OverdrawError,
  checkOverdraw,
} from './tx/overdraw'
export {
  postRecurringCharge,
} from './tx/recurringCharge'
export {
  updateTransaction,
  syncTransferFee,
  recategorize,
  refile,
} from './tx/edits'
export {
  postCardPayment,
} from './tx/cardPayment'
export {
  restoreDeletedTx,
  deleteTxGroup,
  newJournal,
  restoreDeletedTxs,
} from './tx/deleteRestore'
export {
  saveTemplate,
  postRefund,
  postSplitExpense,
} from './tx/special'
export {
  settleWithPerson,
} from './tx/settle'

/* Re-exported: they used to live here and ten files import them from
   here. See db/balances.js for why they moved. */
export { applyBalanceEffect, reverseBalanceEffect } from './balances'

/** @typedef {import('./tx/deleteRestore').DeletionJournal} DeletionJournal */
