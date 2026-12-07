/**
 * Help articles for the 'sync' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const SYNC: HelpArticle[] = [
  // ── Sync, backup and devices ────────────────────────────────────────────────
  {
    id: 'cloud-sync',
    topic: 'sync',
    title: 'How do I back up and sync with my Google account?',
    summary:
      'Sign in with Google in Settings › Cloud sync. Your data is kept in the cloud and on every device you sign in on. Spendr works offline either way.',
    keywords: ['sign in', 'google', 'login', 'account', 'multiple devices', 'phone and laptop', 'sync now'],
    body: [
      {
        p: 'Sign in with Google to back up and sync between devices. Spendr works offline either way: your figures are always kept on your device first.',
      },
      { steps: ['Open Settings › Cloud sync.', 'Press Sign in with Google.', 'Choose your Google account.'] },
      {
        p: 'From then on Spendr syncs by itself: when you open it, when you come back to it, when your connection returns, and moments after every change. Cloud sync shows Sync is on and when it last synced. Sync now syncs straight away, and on screens that show your money you can pull down to sync.',
      },
      {
        p: 'With live updates on, something you log on one device shows on your others within seconds, with a message saying it came from your other device.',
      },
      {
        p: 'Your transactions, accounts, categories and limits, bills, templates, goals, debts, achievements and Recently deleted all sync, with your name, currency, theme, accent and most settings. App lock, Layout, the Vivid or Clean style and Reduce motion are set on each device.',
      },
      {
        tip: 'The first time a device signs in to an account that already has data, Spendr asks what to do before anything syncs.',
      },
      { go: '/settings/sync', label: 'Open Cloud sync' },
    ],
    related: ['first-sync-question', 'sign-out', 'use-on-computer'],
  },
  {
    id: 'first-sync-question',
    topic: 'sync',
    title: 'Spendr asked which data to use when I signed in. What do I pick?',
    summary:
      'Use my account’s data makes this device match your account. Keep both adds this device’s entries to your account. Sign out changes nothing.',
    keywords: ['this account already has data', 'keep both', 'use my account', 'new phone', 'merge', 'first sync'],
    body: [
      {
        p: 'The first time a phone or computer signs in to an account that already holds entries, Spendr asks before anything syncs. The sheet, This account already has data, says how many entries the account has and how many this device has of its own.',
      },
      {
        p: 'Use my account’s data: this device takes your account’s copy, and anything set up or logged here first is removed. Pick this on a new phone, or a computer you have just set up.',
      },
      {
        p: 'Keep both: shown only when this device has entries. They are added to your account, on top of the account’s balances. Pick this if you logged real transactions here before signing in.',
      },
      { p: 'Sign out: nothing changes on either side. Use it if you picked the wrong Google account.' },
      {
        tip: 'Not sure? Press Sign out, download a backup of this device from Settings › Backup & restore, then sign in again and choose.',
      },
      {
        p: 'Signing in while you set up Spendr for the first time doesn’t ask: it uses your account’s data straight away.',
      },
    ],
    related: ['cloud-sync', 'backup-restore', 'sign-out'],
  },
  {
    id: 'sign-out',
    topic: 'sync',
    title: 'What happens when I sign out?',
    summary:
      'Your data stays on this device and keeps working offline. It stops syncing, and this device stops getting reminders, until you sign back in.',
    keywords: ['log out', 'logout', 'switch account', 'other google account'],
    body: [
      { steps: ['Open Settings and scroll to the bottom.', 'Press Sign out.', 'Press Sign out again to confirm.'] },
      {
        p: 'Your data stays on this device, and you can sign back in any time to sync again. While you’re signed out, changes stay here only, and this device stops getting reminders.',
      },
      { p: 'On a computer, Sign out is on the Settings page, beside Edit profile.' },
      { tip: 'Signing out doesn’t erase anything. To clear this device, use Settings › Backup & restore › Reset app.' },
    ],
    related: ['cloud-sync', 'reset-app', 'first-sync-question'],
  },
  {
    id: 'use-on-computer',
    topic: 'sync',
    title: 'Can I use Spendr on a computer?',
    summary:
      'Yes. Open go-spendr.vercel.app in your browser and sign in with the same Google account. Your figures appear in a layout made for a big screen.',
    keywords: ['desktop', 'laptop', 'pc', 'mac', 'browser', 'web', 'layout', 'big screen'],
    body: [
      {
        p: 'Open go-spendr.vercel.app in your browser. Sign in with the Google account you use on your phone, and everything syncs across.',
      },
      { shot: 'desktop' },
      {
        p: 'A wide window gets the desktop layout: a sidebar of pages, a top bar that searches everything, an Add menu and the bell, with tables and charts laid out wide. Forms open in a panel at the right, over the page you were on.',
      },
      {
        p: 'Settings › Preferences › Layout picks the layout for each device: Automatic (the desktop one on wide screens), Mobile or Desktop. The menu under your initial at the top right also has Switch to mobile view.',
      },
      { tip: 'Signing in is what keeps the two in step. Without it, each device keeps its own separate figures.' },
    ],
    related: ['log-on-computer', 'transactions-on-computer', 'cloud-sync'],
  },
  {
    id: 'install-home-screen',
    topic: 'sync',
    title: 'How do I put Spendr on my Home Screen?',
    summary:
      'In Safari on an iPhone, tap Share, then Add to Home Screen. On Android, use Install app in the browser menu. Settings › Install Spendr walks you through it.',
    keywords: ['install', 'add to home screen', 'download', 'app icon', 'play store', 'app store'],
    body: [
      {
        p: 'Spendr installs straight from your browser, with nothing to download from an app store. From the Home Screen it opens like an app, full screen, and works offline.',
      },
      { p: 'On an iPhone, in Safari:' },
      {
        steps: [
          'Tap Share at the bottom of Safari. On the newest Safari, tap ••• first, then Share.',
          'Tap Add to Home Screen. Scroll down if you don’t see it.',
          'Tap Add, then open Spendr from your Home Screen.',
        ],
      },
      { p: 'On Android, in Chrome:' },
      {
        steps: [
          'Tap the menu: the three dots at the top right.',
          'Tap Install app, or Add to Home screen.',
          'Confirm.',
        ],
      },
      {
        p: 'Settings › Install Spendr shows the steps for your phone, or installs in one tap where your browser allows it. The row goes away once Spendr is installed.',
      },
      {
        tip: 'On an iPhone, the Home Screen app keeps its own data, apart from Safari, so set up there or sign in to bring your data across. Opened Spendr from Messenger or Facebook? Open the link in Safari or Chrome first.',
      },
    ],
    related: ['offline', 'reminders', 'cloud-sync'],
  },
  {
    id: 'offline',
    topic: 'sync',
    title: 'Does Spendr work without internet?',
    summary:
      'Yes. Everything you log is saved on your device first. Signing in, syncing, reminders and exchange rates wait until you’re back online.',
    keywords: ['no signal', 'no data', 'airplane mode', 'without internet', 'no load', 'updates'],
    body: [
      {
        p: 'Everything you log, check or change is saved on your device, so Spendr works the same with no signal. Your balances, budgets and Insights are all worked out on the phone itself.',
      },
      {
        p: 'A few things need a connection: signing in, syncing with your other devices, turning on reminders and downloading exchange rates. If you’re signed in, what you changed offline syncs by itself once you’re back online.',
      },
      { p: 'Your first monthly PDF report needs a connection too. After that, reports work offline.' },
      {
        p: 'Spendr updates itself in the background whenever it’s online, so there is nothing to install. What’s new tells you what changed.',
      },
      {
        tip: 'A browser can clear a website’s data when the phone runs low on space, or after weeks without a visit. Install Spendr to your Home Screen, and sign in or keep a backup, so nothing is lost.',
      },
    ],
    related: ['install-home-screen', 'cloud-sync', 'backup-restore', 'whats-new'],
  },
  {
    id: 'backup-restore',
    topic: 'sync',
    title: 'How do I back up my data to a file, and restore it?',
    summary:
      'Settings › Backup & restore › Download a backup saves everything in one file. Restore from a backup puts a device back to what that file holds.',
    keywords: ['backup file', 'download', 'restore', 'json', 'new phone', 'save data', 'transfer to new phone'],
    body: [
      {
        p: 'A backup is one file with everything in it: accounts, transactions, categories, templates, bills, debts, goals, badges, challenges, Recently deleted and your settings, including your name, currency and theme. Keep it somewhere safe, like Google Drive or your email.',
      },
      { steps: ['Open Settings › Backup & restore.', 'Press Download a backup.', 'Press Download.'] },
      {
        p: 'The row shows when you last saved one. Once your last backup is two weeks old, the bell reminds you to save another, even if you sync. A file of your own is what lets you undo a mistake.',
      },
      { p: 'To restore:' },
      {
        steps: [
          'Open Settings › Backup & restore.',
          'Press Restore from a backup, then Choose file, and pick the .json backup.',
          'Check what it holds, type the word restore to confirm, and press Replace my data.',
        ],
      },
      {
        p: 'The sheet lists what the file holds, and says that your name, currency, theme and other settings come from the backup too. A backup from an older version of Spendr may not carry settings: it then says your name, currency and theme stay as they are. If the file has no goals, say, the ones on this device are left as they are, and the sheet tells you so.',
      },
      {
        tip: 'Restoring replaces what is on this device with the file. If you’re signed in, your synced copy will match it after the next sync.',
      },
      { go: '/settings/backup', label: 'Open Backup & restore' },
    ],
    related: ['reset-app', 'reports-and-exports', 'cloud-sync', 'merge-duplicates'],
  },
  {
    id: 'reports-and-exports',
    topic: 'sync',
    title: 'How do I get a report or spreadsheet of my money?',
    summary:
      'Settings › Reports & exports makes a monthly PDF, a spreadsheet of everything for Excel, or a CSV file of every transaction.',
    keywords: ['report', 'pdf', 'excel', 'spreadsheet', 'csv', 'export', 'print', 'statement'],
    body: [
      { p: 'Open Settings › Reports & exports.' },
      {
        p: 'A month as a PDF: pick a month from the last twelve and press the download button. It holds that month’s spending, income and every transaction.',
      },
      {
        p: 'Everything as a spreadsheet: one Excel file with your accounts and net worth, every transaction, each month, categories, budgets, bills, debts and goals, with totals that add themselves up.',
      },
      {
        p: 'Transactions as CSV: every transaction as a plain file that opens in any spreadsheet app, and that Spendr can import again.',
      },
      { tip: 'On an iPhone, the file opens the share sheet: choose Save to Files, or send it wherever you like.' },
      {
        p: 'On a computer, Transactions also has Export CSV for just the rows you are looking at. That file is for spreadsheets only: Spendr can’t import it back. To move your data, use Transactions as CSV above, or a backup.',
      },
      { go: '/settings/reports', label: 'Open Reports & exports' },
    ],
    related: ['backup-restore', 'transactions-on-computer', 'import-csv'],
  },
  {
    id: 'reset-app',
    topic: 'sync',
    title: 'How do I erase everything and start over?',
    summary:
      'Settings › Backup & restore › Reset app erases everything on this device, turns off App lock and signs you out. A synced copy stays in the cloud.',
    keywords: ['reset', 'erase', 'delete all', 'start over', 'wipe', 'clear data', 'fresh start'],
    body: [
      {
        steps: [
          'Open Settings › Backup & restore.',
          'Press Reset app at the bottom.',
          'Press Continue.',
          'Type the word reset in capital letters, then press Reset app.',
        ],
      },
      {
        p: 'Everything on this device is deleted: every transaction, account, category, goal, debt, bill, template and challenge, and your settings. Theme, accent colour and style go back to their defaults, App lock is turned off, and you are signed out. Spendr then starts again from setup.',
      },
      {
        p: 'A synced copy stays in the cloud, and comes back when you sign in again. To delete that copy as well, delete your account instead: Settings › Cloud sync › Delete my account.',
      },
      {
        tip: 'If you don’t sync, a reset can’t be undone. Download a backup first if there is any chance you’ll want your data back.',
      },
    ],
    related: ['delete-account', 'backup-restore', 'sign-out'],
  },
  {
    id: 'delete-account',
    topic: 'sync',
    title: 'How do I delete my account?',
    summary:
      'Settings › Cloud sync › Delete my account deletes your cloud copy and your sign-in for good, and erases this device.',
    keywords: [
      'delete account',
      'close account',
      'remove account',
      'delete my data',
      'erase',
      'privacy',
      'gdpr',
      'unsubscribe',
    ],
    body: [
      {
        steps: [
          'Open Settings › Cloud sync.',
          'Press Delete my account at the bottom.',
          'Press Continue.',
          'Type the word delete in capital letters, then press Delete for good.',
        ],
      },
      {
        p: 'Your account and everything synced to it are deleted from the cloud at once: transactions, accounts, budgets, bills, goals, debts, notes, reminders and any reports you sent. This device is erased too, and your other devices stop syncing.',
      },
      { tip: 'It can’t be undone. To keep a copy, save a backup first in Settings › Backup & restore.' },
      { go: '/settings/sync', label: 'Open Cloud sync' },
    ],
    related: ['reset-app', 'backup-restore', 'privacy'],
  },
]
