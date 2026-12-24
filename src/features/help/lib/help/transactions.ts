/**
 * Help articles for the 'transactions' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const TRANSACTIONS: HelpArticle[] = [
  // ── Your transactions ───────────────────────────────────────────────────────
  {
    id: 'find-transaction',
    topic: 'transactions',
    title: 'How do I find a transaction?',
    summary:
      'Search Transactions by description, category, account, tag or amount, narrow it down with Filter, or use the calendar to see a day at a time.',
    keywords: ['search', 'filter', 'look up', 'calendar', 'date range', 'amount range', 'history'],
    body: [
      {
        p: 'Open Transactions and type in Search. It looks through each transaction’s description, category, account and amount, so 1850 and 1,850 both find ₱1,850. Type # for a tag, like #baguio. Matching accounts, categories, bills, goals and people show above the results too.',
      },
      {
        p: 'The chips under the search show All, Expense, Income or Transfer. Press Filter for more: an amount range, a date range (This week, This month, Last month or Custom), one or more accounts, and a category. This week starts on Monday. Then press the button at the foot, which says how many it found.',
      },
      { shot: 'transactions' },
      {
        p: 'To see your month day by day, press the calendar button at the top. Each day has a dot for each kind of entry: red for spending, green for money in and blue for transfers. Tap a day to list what happened on it.',
      },
      {
        tip: 'Search also finds installment payments still to come, which the list keeps out of sight until their date.',
      },
      { go: '/transactions', label: 'Open Transactions' },
    ],
    related: ['edit-transaction', 'tags-and-trips', 'transactions-on-computer', 'budget-page'],
  },
  {
    id: 'edit-transaction',
    topic: 'transactions',
    title: 'How do I change a transaction?',
    summary:
      'Tap it in Transactions and press Edit. To change only its category, tap the icon on the left of the row instead.',
    keywords: [
      'edit',
      'fix',
      'wrong amount',
      'wrong category',
      'change date',
      'refile',
      'recategorize',
      'change all',
      'same description',
      'move more',
      'others too',
    ],
    body: [
      {
        p: 'Tap a transaction to see it in full, then press Edit. You can change the amount, description, tags, category, account and date. Press Save changes when you are done.',
      },
      {
        p: 'To refile one quickly, tap the category icon on the left of its row and pick another. It is filed straight away, with Undo on the message that follows. For an installment purchase, every payment in the plan moves together.',
      },
      {
        p: 'If other transactions with the same description are still in the old category, the message offers to move them too: press Move 2 more (or however many there are), and Undo after that puts them all back. On a computer, the same happens when you change one row’s category in the table.',
      },
      { p: 'Transfers, refunds and debt payments have no category to change, so their icon does nothing.' },
      {
        p: 'To change several at once, hold a row, or press the select button at the top, and pick the others. You can move them to another category, tag them or delete them together.',
      },
      {
        p: 'Edit isn’t offered on a refund, a loan payment or a balance correction. To change a refund, delete it and record it again from the purchase.',
      },
      {
        tip: 'The type can’t be changed: to turn an expense into a transfer, delete it and log it again. The same goes for a split or an installment term, which are set when you log the purchase.',
      },
    ],
    related: ['find-transaction', 'delete-transaction', 'category-guess'],
  },
  {
    id: 'delete-transaction',
    topic: 'transactions',
    title: 'How do I delete a transaction?',
    summary:
      'Swipe it left in Transactions, or open it and press Delete. It goes to Recently deleted for 30 days, and its balance is put back.',
    keywords: ['remove', 'erase', 'swipe', 'undo', 'mistake', 'wrong entry'],
    body: [
      {
        p: 'Swipe a transaction left on Transactions. A short swipe shows a red bin to press, and a long one deletes it straight away. Or tap it, press Delete, and swipe to confirm.',
      },
      {
        p: 'Its effect on your balance is undone at once, and it moves to Recently deleted for 30 days. Press Undo on the message that appears to put it straight back.',
      },
      {
        p: 'Anything linked to it goes too: a transfer’s fee, a refund, the other parts of a split, or every payment of an installment plan. Spendr says so before you confirm.',
      },
      { tip: 'On a computer, tick several rows in Transactions and press Delete to remove them together.' },
    ],
    related: ['recently-deleted', 'edit-transaction', 'transactions-on-computer'],
  },
  {
    id: 'recently-deleted',
    topic: 'transactions',
    title: 'How do I get back something I deleted?',
    summary:
      'Deleted transactions stay in Recently deleted for 30 days. Press the arrow beside one to put it back, balance and all.',
    keywords: ['restore', 'undo delete', 'trash', 'bin', 'recover', 'deleted by mistake', 'undelete'],
    body: [
      {
        p: 'Press Recently deleted at the foot of Transactions (at the top on a computer), or open it from Settings. On a phone it shows only while there is something in it. Each entry says how many days it has left.',
      },
      {
        p: 'Press the arrow beside an entry to put it back, or tap it and press Put back. Its balance goes back on, and anything deleted with it, like a fee or the other parts of a split, comes back too.',
      },
      {
        p: 'Recently deleted syncs between your devices, so something deleted on your phone can be put back from your computer.',
      },
      {
        p: 'To delete one for good, swipe it left on this page, or press Delete for good on a computer. Undo is on the message for a few seconds, and the entry comes straight back.',
      },
      {
        tip: 'Careful: once that Undo has gone, the entry is gone for good. Emptying the whole list, with the bin at the top or Delete all on a computer, has no Undo, and neither does swiping to delete from inside an entry on the phone.',
      },
      { p: 'If the account it used has been deleted since, Spendr asks you to add the account again first.' },
      { go: '/transactions/deleted', label: 'Open Recently deleted' },
    ],
    related: ['delete-transaction', 'backup-restore'],
  },
  {
    id: 'tidy-entries',
    topic: 'transactions',
    title: 'Fix wrong categories and misspelled names',
    summary:
      'Tidy entries finds old transactions whose category or name doesn’t match the rest, and fixes the ones you tick in one go.',
    keywords: [
      'tidy',
      'clean up',
      'typo',
      'spelling',
      'wrong category',
      'others',
      'uncategorised',
      'recategorise',
      'bulk edit',
    ],
    body: [
      {
        p: 'Spendr looks at your own entries. If Jollibee is almost always in Food, one in Others is listed, and so is one typed Jolibee. It is all worked out on your device.',
      },
      {
        steps: [
          'Open Settings › Tidy entries.',
          'Untick anything you want to keep as it is. The clear cases come ticked; the ones Spendr is less sure about don’t.',
          'Press Fix. Undo is on the message for a few seconds.',
        ],
      },
      {
        p: 'Open one to see each entry with its date and amount. Press Leave these if they are right the way they are, and Spendr won’t suggest them again on this device.',
      },
      {
        p: 'Only the category or the name changes, never an amount, a date, an account or a balance. Transfers, balance adjustments and installments are left out, and so are the categories of split or tagged transactions.',
      },
      {
        tip: 'If a bill or a template uses a name, its spelling is the one Spendr suggests, so the bill keeps finding its payments.',
      },
      { go: '/tidy', label: 'Open Tidy entries' },
    ],
    related: ['merge-duplicates', 'delete-transaction'],
  },
  {
    id: 'merge-duplicates',
    topic: 'transactions',
    title: 'Why does Settings say Merge duplicates?',
    summary:
      'Some debts, bills or templates are stored twice, usually after restoring an older backup. Merging keeps one of each and removes the rest.',
    keywords: ['duplicates', 'stored twice', 'double', 'repeated bill', 'clean up', 'dedupe'],
    body: [
      {
        p: 'Merge duplicates appears in Settings, under Data & reports, only when Spendr finds debts, recurring bills or templates stored more than once with every detail the same. Restoring an older backup is the usual cause.',
      },
      {
        steps: [
          'Open Settings › Merge duplicates.',
          'Check the list of what is stored more than once.',
          'Swipe to merge.',
        ],
      },
      {
        p: 'One copy of each is kept and the extras are removed, on this device and in your synced copy. Nothing else is touched. On a computer, the Settings page shows it with a Review button.',
      },
      {
        tip: 'Merging can’t be undone inside the app, so download a backup first if you want to be careful. It doesn’t look at transactions: if you logged the same expense twice, delete one of them.',
      },
    ],
    related: ['backup-restore', 'delete-transaction'],
  },
  {
    id: 'import-csv',
    topic: 'transactions',
    title: 'Can I import transactions from my bank?',
    summary:
      'Spendr doesn’t connect to banks. You can import a CSV file in Spendr’s own format from Settings › Backup and restore › Import transactions.',
    keywords: ['import', 'csv', 'bank statement', 'upload', 'spreadsheet', 'bank sync', 'migrate', 'move data'],
    body: [
      {
        p: 'Spendr never connects to your bank, so nothing comes in by itself. What you can import is a CSV file laid out the way Spendr writes one: Transactions as CSV in Settings › Reports and exports, or a file you prepare with the same columns. The first step lists the columns it expects.',
      },
      {
        p: 'A file from Spendr’s own export comes back whole. Refunds stay with their purchases, splits and installment plans stay together, and transfers between currencies keep what arrived.',
      },
      {
        steps: [
          'Open Settings › Backup and restore.',
          'Press Import transactions.',
          'Choose your .csv file and check the preview.',
          'If the file names an account you don’t have, enter its opening balance: what was in it before the first transaction in the file.',
          'Check the summary and press the Import button.',
        ],
      },
      {
        p: 'Accounts and categories named in the file that you don’t have yet are made for you, and only those new accounts ask for an opening balance. The accounts you already have keep the balances they have now: the import changes them only by the transactions it adds. A row Spendr already has, with the same transaction id, is skipped.',
      },
      {
        tip: 'The Export CSV button on the computer’s Transactions page makes a different file, for spreadsheets. It can’t be imported, and the importer says so. To move your data, use Transactions as CSV from Reports and exports, or a backup.',
      },
      { tip: 'Download a backup before a big import. A backup lets you go back if the numbers look wrong.' },
      { p: 'On a computer, Transactions has an Import button at the top.' },
      { go: '/import', label: 'Import a CSV file' },
    ],
    related: ['backup-restore', 'reports-and-exports', 'what-is-spendr'],
  },
  {
    id: 'transactions-on-computer',
    topic: 'transactions',
    title: 'Transactions on a computer',
    summary:
      'On a computer, Transactions is a table you can sort, filter and search, refile or delete many rows at once, and save as a CSV.',
    keywords: ['desktop', 'laptop', 'table', 'bulk edit', 'select many', 'sort', 'export csv', 'keyboard'],
    body: [
      {
        p: 'Every column sorts: click Date, Description, Category, Account or Amount, and click again to flip it. Above the table are a search box, the type, a date range, accounts and a category. The figures across the top add up whatever is showing.',
      },
      {
        p: 'Tick rows, or Ctrl-click them, to select several; Shift-click takes every row in between. Change category files them all under one category, and Delete moves them to Recently deleted. Both offer Undo.',
      },
      {
        p: 'Click a row’s category to refile just that one. Click the row itself to open it, with Edit, Refund and Delete. A refund has no Edit.',
      },
      {
        p: 'Export CSV saves the rows you are looking at, as filtered, in a file for any spreadsheet. It is for spreadsheets only: Spendr’s importer won’t take it.',
      },
      {
        tip: 'Keys: Up and Down move between rows, Enter opens one, Space or X ticks it, and Delete removes the ticked rows.',
      },
    ],
    related: ['use-on-computer', 'log-on-computer', 'find-transaction'],
  },
]
