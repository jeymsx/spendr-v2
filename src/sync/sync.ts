/**
 * Sync between this device (Dexie) and Supabase.
 *
 * This file is the front door: every caller and test imports from here, and
 * the work lives in ./sync/, one concern per module. Split from a single
 * 3,160-line file; the code moved without changing.
 *
 *   deletes      deletes queued for the server, and the delete helpers
 *   toRemote     Dexie rows -> Supabase rows (the ledger and its lists)
 *   toRemoteMore Dexie rows -> Supabase rows (goals, notes, wishes, ...)
 *   fromRemote   Supabase rows -> Dexie rows
 *   preferences  the user_preferences row, both ways
 *   push         the push: ledger, small tables, balances
 *   pushNotes    notes and trash, which sync on their own terms
 *   columns      reading Supabase's errors: unknown columns, id conflicts
 *   pushTable    sending one table's unsent rows
 *   watermarks   where the last pull got to, and pulled deletions
 *   pull         the pull: whole tables and changes since the watermark
 *   pullTxs      transactions and accounts coming down
 *   pullSimple   every other table coming down, and badges
 *   fullSync     a device's first sync, and the full sync
 */

export {
  queueRemoteDelete,
  cancelRemoteDelete,
  isPendingDelete,
  deleteDebtRemote,
  deleteRecurringRemote,
  deleteAccountRemote,
  deleteCategoryRemote,
  deleteTemplateRemote,
} from './deletes'
export {
  toShareRow,
  toSupabaseRow,
  accountToRow,
  categoryToRow,
  debtToRow,
  recurringToRow,
} from './toRemote'
export {
  goalToRow,
  badgeToRow,
  challengeToRow,
  trashToRow,
  noteToRow,
  folderToRow,
  wishToRow,
  templateToRow,
} from './toRemoteMore'
export {
  toDexieRecord,
  rowToAccount,
  rowToCategory,
  rowToDebt,
  rowToRecurring,
  rowToTemplate,
  rowToGoal,
  rowToChallenge,
  rowToNote,
  rowToFolder,
  rowToWish,
  rowToTrash,
} from './fromRemote'
export {
  pullPreferences,
} from './preferences'
export {
  pushLedger,
  syncToSupabase,
  unsentTables,
  balancesToSend,
} from './push'
export {
  unknownColumnOf,
  columnsToDrop,
  isLocalIdConflict,
  isSyncIdConflict,
} from './columns'
export {
  isUnsent,
} from './pushTable'
export {
  resetWatermarks,
  resetLedgerWatermark,
  newest,
} from './watermarks'
export {
  fetchAllRows,
  syncFromSupabase,
  pullChanges,
  applyRemoteTransaction,
  settleBalances,
  pullScope,
} from './pull'
export {
  accountPatch,
} from './pullTxs'
export {
  needsStamping,
} from './pullSimple'
export {
  FirstSyncChoiceNeeded,
  checkFirstSync,
  fullSync,
} from './fullSync'
export type {
  FirstSyncInfo,
  FirstSyncChoice,
} from './fullSync'

