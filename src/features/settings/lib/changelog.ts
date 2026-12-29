import { APP_VERSION, RELEASE_DATE, RELEASE_NOTES, SMALL_FIXES, type ReleaseKind } from './release'

/**
 * Every release of Spendr, newest first, in the words of someone using it.
 *
 * ── Short, and only what you'd notice ──
 *
 * One plain sentence each: what you can do or see now, never how it works.
 * Whatever nobody would look for is one line, SMALL_FIXES. The beta's small
 * fix releases (0.13.1, 0.14.1 and so on) are folded into the version they
 * fixed. The limits are in release.test.ts, the rules in docs/releasing.md.
 *
 * The newest entry is this release's own notes (features/settings/lib/release.ts), so What's
 * New and the changelog can never tell two different stories.
 */
export interface ChangelogItem {
  kind: ReleaseKind
  title: string
  /** left out only by SMALL_FIXES */
  desc?: string
}
export interface Release {
  version: string
  date: string
  items: ChangelogItem[]
}

export const CHANGELOG: Release[] = [
  {
    version: APP_VERSION,
    date: RELEASE_DATE,
    items: RELEASE_NOTES.map(({ kind, title, desc }) => ({ kind, title, desc })),
  },
  {
    version: '1.13.0',
    date: '2026-12-29',
    items: [
      {
        kind: 'new',
        title: 'Several accounts, one bank',
        desc: 'Pick a bank you already use, and give the new account its own name.',
      },
      {
        kind: 'new',
        title: 'Name and bank together',
        desc: 'Cards and account pickers show both, like Travel Fund · GoTyme.',
      },
      {
        kind: 'improved',
        title: 'Renames reach everything',
        desc: 'A rename now also follows bills and goals added offline on another device.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.12.0',
    date: '2026-12-29',
    items: [
      {
        kind: 'new',
        title: 'Pay an installment early',
        desc: 'Pick the month a card payment is for, and it comes off that month’s bill.',
      },
      {
        kind: 'fixed',
        title: 'Early payments count as paid',
        desc: 'A card’s bill now shows what you paid before it closed.',
      },
    ],
  },
  {
    version: '1.11.0',
    date: '2026-12-29',
    items: [
      {
        kind: 'fixed',
        title: 'One balance per card',
        desc: 'Backups and Ask Spendr now give the same card balance as its own page.',
      },
      {
        kind: 'new',
        title: 'Far over the limit',
        desc: 'A card well past its limit now says so, in case a payment is missing.',
      },
      {
        kind: 'improved',
        title: 'Fuller backups',
        desc: "More settings come back, and a card that doesn't add up is asked about.",
      },
    ],
  },
  {
    version: '1.10.3',
    date: '2026-12-25',
    items: [
      {
        kind: 'improved',
        title: 'Updates arrive by themselves',
        desc: 'Open Spendr and the newest version comes in, with no closing and reopening.',
      },
    ],
  },
  {
    version: '1.10.2',
    date: '2026-12-25',
    items: [
      {
        kind: 'fixed',
        title: 'Bottom bar stays put',
        desc: 'On iPhone, it sits at the bottom of the screen as soon as you open Spendr.',
      },
    ],
  },
  {
    version: '1.10.1',
    date: '2026-12-25',
    items: [
      {
        kind: 'improved',
        title: 'A smaller app',
        desc: 'Spendr takes up a little less space on your phone or computer.',
      },
    ],
  },
  {
    version: '1.10.0',
    date: '2026-12-25',
    items: [
      {
        kind: 'new',
        title: 'Advice from Ask Spendr',
        desc: 'Ask how to pay off a card or save more, answered with your own numbers.',
      },
      {
        kind: 'new',
        title: 'Split money coming in',
        desc: 'Tell Ask Spendr what you’re expecting, and it shows how to divide it.',
      },
      {
        kind: 'improved',
        title: 'Talk for a minute',
        desc: 'Record up to 60 seconds, with a countdown and a button to say the rest.',
      },
      {
        kind: 'fixed',
        title: 'Deleted things stay deleted',
        desc: 'Something you delete while Spendr is syncing no longer comes back.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.9.0',
    date: '2026-12-24',
    items: [
      {
        kind: 'new',
        title: 'Your week',
        desc: 'Each Monday, see how last week compared with your usual, and one thing to try.',
      },
      {
        kind: 'new',
        title: 'Tidy entries',
        desc: 'Find wrong categories and misspelled names, and fix them all in one tap.',
      },
      {
        kind: 'new',
        title: 'One line about your year',
        desc: 'Your yearly Wrapped now points out one thing that stood out.',
      },
      {
        kind: 'improved',
        title: 'Check what you said',
        desc: 'In Ask Spendr, your words land in the box first, so you can fix them.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.8.0',
    date: '2026-12-24',
    items: [
      {
        kind: 'new',
        title: 'Left to spend',
        desc: 'Home shows what’s yours until payday, after bills and what your cards owe.',
      },
      {
        kind: 'new',
        title: 'Ask Spendr',
        desc: 'Ask what you can afford or where your money went, and get a real answer.',
      },
      {
        kind: 'new',
        title: 'Tags and trips',
        desc: 'Type # on an expense to group it, and give a trip its own budget.',
      },
      {
        kind: 'new',
        title: 'Say what you spent',
        desc: 'Hold the + button and say it, and Spendr writes it down for you to check.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.7.0',
    date: '2026-12-24',
    items: [
      {
        kind: 'new',
        title: 'Bills calendar',
        desc: 'Recurring now shows your month, with each bill’s logo on its day.',
      },
      {
        kind: 'improved',
        title: 'Clearer Net worth and Forecast',
        desc: 'Both now show how the numbers add up, and what is safe to spend.',
      },
      {
        kind: 'new',
        title: 'Graphite and cleaner cards',
        desc: 'A new grey accent, a darker Lights out, and light cards without the shadow.',
      },
      {
        kind: 'improved',
        title: 'Steadier pages',
        desc: 'Pages open complete, and nothing jumps while they load.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.6.0',
    date: '2026-12-23',
    items: [
      {
        kind: 'new',
        title: 'Your year is ready',
        desc: 'Spendr Wrapped opens in January with your whole year, plus a plan for 2027.',
      },
      {
        kind: 'improved',
        title: 'Shorter Settings',
        desc: 'Settings on your phone now takes less scrolling.',
      },
      {
        kind: 'improved',
        title: 'Lights out wallet',
        desc: 'In Lights out, the main card on Home keeps its stitching and texture.',
      },
      {
        kind: 'fixed',
        title: 'Net worth by month',
        desc: 'This month now matches today’s total, and installments count when you bought them.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.5.2',
    date: '2026-12-23',
    items: [
      {
        kind: 'improved',
        title: 'Long names in tables',
        desc: 'On a computer, long names shorten in the middle, so you see both ends.',
      },
      {
        kind: 'improved',
        title: 'Smoother charts',
        desc: 'Charts now move smoothly when you change the dates.',
      },
      {
        kind: 'fixed',
        title: 'Budgets that carry over',
        desc: 'Changing a limit no longer changes what earlier months left you.',
      },
      {
        kind: 'fixed',
        title: 'Corrected totals',
        desc: 'Refunds, installments, split expenses and bills in dollars now add up correctly.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.5.1',
    date: '2026-12-16',
    items: [
      {
        kind: 'improved',
        title: 'Simpler wording',
        desc: 'Screens now say less, and use the same words on phone and computer.',
      },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-12-15',
    items: [
      {
        kind: 'new',
        title: 'Recurring transfers',
        desc: 'Move money between your accounts on a schedule, like savings every payday.',
      },
      {
        kind: 'new',
        title: 'One reminder for several transfers',
        desc: 'Transfers due the same day come together, and you can change or skip any.',
      },
      { kind: 'improved', title: 'Twice-a-month schedules', desc: 'Choose which two days, such as the 10th and 25th.' },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-09',
    items: [
      {
        kind: 'new',
        title: 'Share what you spent',
        desc: 'Yearly Wrapped has a new card with your total, biggest month and biggest buy.',
      },
    ],
  },
  {
    version: '1.3.4',
    date: '2026-12-08',
    items: [
      {
        kind: 'fixed',
        title: 'Sharing on iPhone',
        desc: 'Fixed more yearly Wrapped cards that didn’t load, and made them faster.',
      },
    ],
  },
  {
    version: '1.3.3',
    date: '2026-12-08',
    items: [
      {
        kind: 'fixed',
        title: 'Split expenses',
        desc: 'Splitting an expense in another currency now shows the right currency.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.3.2',
    date: '2026-12-08',
    items: [
      { kind: 'improved', title: 'Faster first open', desc: 'Spendr opens faster the first time you visit.' },
      {
        kind: 'improved',
        title: 'Reduce motion',
        desc: 'Your phone’s Reduce motion setting now calms more of the app.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.3.1',
    date: '2026-12-07',
    items: [{ kind: 'fixed', title: 'Sharing on iPhone', desc: 'Fixed yearly Wrapped cards that didn’t load.' }],
  },
  {
    version: '1.3.0',
    date: '2026-12-07',
    items: [
      {
        kind: 'new',
        title: 'A new yearly Wrapped',
        desc: 'Your year in review arrives on January 1, with a new look.',
      },
      {
        kind: 'new',
        title: 'Music in yearly Wrapped',
        desc: 'Each part of your year has its own track, which you can mute.',
      },
      {
        kind: 'new',
        title: 'Cards to share',
        desc: 'Share your year, money personality and top categories, with amounts hidden if you like.',
      },
      {
        kind: 'improved',
        title: 'Badges and game plan',
        desc: 'See every badge you earned, and your game plan one step at a time.',
      },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-01',
    items: [
      {
        kind: 'improved',
        title: 'Smoother pop-ups',
        desc: 'Pop-ups open and close smoothly, and a quick tap no longer confirms by mistake.',
      },
      { kind: 'improved', title: 'Amounts always fit', desc: 'Large amounts are no longer cut off.' },
      {
        kind: 'improved',
        title: 'Cards over their limit',
        desc: 'A credit card that goes over its limit now says so.',
      },
      { kind: 'improved', title: 'Goals past 100%', desc: 'A goal’s ring keeps going after you reach your target.' },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.1.0',
    date: '2026-11-28',
    items: [
      {
        kind: 'new',
        title: 'Pay a card early',
        desc: 'Pay installments ahead of time, and they cover your coming bills.',
      },
    ],
  },
  {
    version: '1.0.3',
    date: '2026-11-13',
    items: [
      {
        kind: 'fixed',
        title: 'Blurry top on iPhone',
        desc: 'The top of a page is no longer blurred before you scroll.',
      },
    ],
  },
  {
    version: '1.0.2',
    date: '2026-10-13',
    items: [SMALL_FIXES],
  },
  {
    version: '1.0.1',
    date: '2026-10-13',
    items: [
      {
        kind: 'improved',
        title: 'Sharing in Wrapped',
        desc: 'Share is now a small button in the corner, out of the way.',
      },
      {
        kind: 'improved',
        title: 'Spending on a computer',
        desc: 'Insights now shows your expenses and charts side by side.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '1.0.0',
    date: '2026-10-13',
    items: [
      { kind: 'new', title: 'Spendr 1.0', desc: 'Spendr is out of beta, and everything you’ve logged comes with you.' },
    ],
  },
  {
    version: '0.24.0',
    date: '2026-10-13',
    items: [
      { kind: 'new', title: 'Wishlist', desc: 'Save something you want, and Spendr asks later if you still want it.' },
      { kind: 'new', title: 'Add from Shopee or Lazada', desc: 'Paste a share message to fill in the name and price.' },
      {
        kind: 'improved',
        title: 'More on Home',
        desc: 'Wishlist, Challenges, Quick log and Forecast now have buttons on Home.',
      },
    ],
  },
  {
    version: '0.23.0',
    date: '2026-10-12',
    items: [
      {
        kind: 'new',
        title: 'Change matching transactions',
        desc: 'Change one category, and Spendr offers to update the others like it.',
      },
      { kind: 'improved', title: 'Income, not Inflow', desc: 'Money coming in is now called Income everywhere.' },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.22.0',
    date: '2026-10-10',
    items: [
      {
        kind: 'new',
        title: 'Delete your account',
        desc: 'Remove your account and everything synced to it from Settings.',
      },
      { kind: 'improved', title: 'More reliable sync', desc: 'Offline changes now reach all your devices.' },
      { kind: 'improved', title: 'Safer sign-in', desc: 'Unlocking with Google now always checks with Google again.' },
      { kind: 'improved', title: 'CSV import', desc: 'Import reads more formats, and tells you why it skipped a row.' },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.21.0',
    date: '2026-10-09',
    items: [{ kind: 'new', title: 'Report a bug', desc: 'Send a bug or an idea straight from Settings.' }],
  },
  {
    version: '0.20.0',
    date: '2026-10-08',
    items: [
      { kind: 'new', title: 'Live sync', desc: 'What you add on your phone shows on your computer within a second.' },
      { kind: 'new', title: 'Getting started', desc: 'A short checklist guides you through your first week.' },
      { kind: 'new', title: 'Help centre', desc: 'Search for answers about Spendr in Settings.' },
      {
        kind: 'improved',
        title: 'What you owe on cards',
        desc: 'Enter what you already owe when you add a card, and correct it later.',
      },
      { kind: 'fixed', title: 'Budgets that carry over', desc: 'Carrying budgets over to the next month now works.' },
      { kind: 'fixed', title: 'Account balances', desc: 'Balances now match on all your devices.' },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.19.0',
    date: '2026-10-08',
    items: [
      {
        kind: 'new',
        title: 'Trend chart options',
        desc: 'Compare expenses, income and net flow as lines, areas or bars.',
      },
      {
        kind: 'new',
        title: 'Export to a spreadsheet',
        desc: 'Save everything as one file for Excel or Google Sheets.',
      },
      {
        kind: 'improved',
        title: 'More privacy',
        desc: 'Crash details stay on your device, and the Google Sheets connection is gone.',
      },
    ],
  },
  {
    version: '0.18.0',
    date: '2026-10-07',
    items: [
      { kind: 'improved', title: 'Installments', desc: 'The full price now counts in the month you buy it.' },
      {
        kind: 'new',
        title: 'Explore your cash flow',
        desc: 'On a computer, click the chart to see the transactions behind it.',
      },
      {
        kind: 'improved',
        title: 'More detail on figures',
        desc: 'Accounts and Insights show what changed and what is due next.',
      },
      {
        kind: 'new',
        title: 'Choose your layout',
        desc: 'Switch between the mobile and desktop layouts in Preferences.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.17.0',
    date: '2026-10-05',
    items: [
      { kind: 'new', title: 'A new desktop design', desc: 'Every page now makes full use of a computer screen.' },
      { kind: 'new', title: 'Search everything', desc: 'Press Ctrl+K on a computer to search all of Spendr.' },
      {
        kind: 'new',
        title: 'Transactions table',
        desc: 'Sort, filter, change many at once, and save the list as a CSV.',
      },
      {
        kind: 'improved',
        title: 'Forms beside the page',
        desc: 'On a computer, adding or editing now opens in a panel at the side.',
      },
      { kind: 'improved', title: 'Easier-to-read buttons', desc: 'Buttons in light accent colours now use dark text.' },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.16.0',
    date: '2026-10-05',
    items: [
      {
        kind: 'new',
        title: 'Notifications on a computer',
        desc: 'The bell on Home now opens your latest notifications right there.',
      },
      {
        kind: 'new',
        title: 'Your month beside transactions',
        desc: 'On a computer, see the month’s spending and income next to your list.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.15.0',
    date: '2026-10-04',
    items: [
      { kind: 'new', title: 'A sidebar that folds', desc: 'On a computer, fold the sidebar to icons for more room.' },
      { kind: 'improved', title: 'Edit in place', desc: 'On a computer, edit a transaction without leaving the page.' },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.14.0',
    date: '2026-09-30',
    items: [
      {
        kind: 'new',
        title: 'Statement history',
        desc: 'See every past card statement, with its charges and payments.',
      },
      { kind: 'improved', title: 'Clearer credit cards', desc: 'Each card now shows what you owe first.' },
      {
        kind: 'fixed',
        title: 'Typing on iPhone',
        desc: 'Pages and the tab bar stay in place when the keyboard opens.',
      },
    ],
  },
  {
    version: '0.13.0',
    date: '2026-09-29',
    items: [
      { kind: 'new', title: 'Bill suggestions', desc: 'Spendr finds bills in your history, ready to add in one tap.' },
      { kind: 'new', title: 'Category suggestions', desc: 'Type what you bought, and Spendr picks the category.' },
      { kind: 'new', title: 'Swipe back', desc: 'Swipe from the left edge to go back in the installed app.' },
      { kind: 'new', title: 'Backup reminders', desc: 'Get a reminder when your last backup is two weeks old.' },
      { kind: 'improved', title: 'Unsaved changes', desc: 'Forms now ask before throwing away what you entered.' },
      {
        kind: 'improved',
        title: 'Transfer fees',
        desc: 'A transfer now shows its fee, and deleting it removes the fee too.',
      },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.12.0',
    date: '2026-09-29',
    items: [
      { kind: 'new', title: 'Your pay, found for you', desc: 'The forecast finds your pay from what you’ve logged.' },
      { kind: 'new', title: 'Forecast settings', desc: 'Choose how your pay, spending and savings are counted.' },
      { kind: 'improved', title: 'Signing in', desc: 'Choose which data to keep when you sign in on another device.' },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.11.0',
    date: '2026-09-28',
    items: [
      { kind: 'new', title: 'Daily reminder', desc: 'Get a nudge to log your spending, at a time you pick.' },
      { kind: 'new', title: 'Install Spendr', desc: 'Add Spendr to your Home Screen from Settings.' },
      { kind: 'improved', title: 'Quicker setup', desc: 'Set up your cards and categories in a few taps.' },
      {
        kind: 'improved',
        title: 'Every page on a computer',
        desc: 'All the phone’s pages now work on a computer, with keyboard shortcuts.',
      },
    ],
  },
  {
    version: '0.10.0',
    date: '2026-09-28',
    items: [
      { kind: 'new', title: 'Safe to spend', desc: 'See how much you can spend before your next payday.' },
      { kind: 'new', title: 'Forecast', desc: 'Look 30 days ahead, with a warning if money could run short.' },
      { kind: 'new', title: 'Investments and loans', desc: 'Add them as accounts, next to your cash and cards.' },
      { kind: 'improved', title: 'Net worth', desc: 'Investments, loans and debts with friends now count.' },
      { kind: 'improved', title: 'Bills is now Recurring', desc: 'It now includes your pay and loan payments too.' },
      SMALL_FIXES,
    ],
  },
  {
    version: '0.9.0',
    date: '2026-09-27',
    items: [
      { kind: 'improved', title: 'Insights', desc: 'Your month now starts with where your money went.' },
      { kind: 'new', title: 'Swipe to delete', desc: 'Deleted transactions stay in Recently deleted for 30 days.' },
      { kind: 'new', title: 'Quick category change', desc: 'Tap a transaction’s icon to change its category.' },
      { kind: 'new', title: 'Reduce motion', desc: 'Turn off animations in Preferences.' },
    ],
  },
  {
    version: '0.8.0',
    date: '2026-09-27',
    items: [
      {
        kind: 'new',
        title: 'Seven new badges',
        desc: 'Earn them for things like paying yourself first or splitting a bill.',
      },
      { kind: 'new', title: 'Four looks for Wrapped', desc: 'Pick a style when you share your month.' },
    ],
  },
  {
    version: '0.7.0',
    date: '2026-09-27',
    items: [
      { kind: 'new', title: 'Face ID lock', desc: 'Lock Spendr with Face ID, with a PIN as backup.' },
      {
        kind: 'improved',
        title: 'Sharper pictures to share',
        desc: 'Badges and Wrapped slides now save clearly on iPhone.',
      },
    ],
  },
  {
    version: '0.6.0',
    date: '2026-09-27',
    items: [
      { kind: 'new', title: 'Achievements', desc: 'Take on challenges, and earn milestones and badges.' },
      { kind: 'new', title: 'Share your wins', desc: 'Share an achievement as a picture with your name on it.' },
      { kind: 'new', title: 'Clean style and Lights out', desc: 'Choose a simpler look, or true black in dark mode.' },
      { kind: 'improved', title: 'Simpler Settings', desc: 'Reports, backups and sync are now one tap away.' },
    ],
  },
  {
    version: '0.5.0',
    date: '2026-09-26',
    items: [
      { kind: 'new', title: 'Monthly Wrapped', desc: 'On the 1st, see last month as a story you can share.' },
      {
        kind: 'new',
        title: 'Notifications',
        desc: 'Due dates, bills, budget alerts and badges are all under the bell.',
      },
      { kind: 'new', title: 'Budget alerts', desc: 'Know when a category reaches 80% of its budget, or goes over.' },
      { kind: 'new', title: 'Phone reminders', desc: 'Get reminded about bills even when Spendr is closed.' },
      { kind: 'new', title: 'Transfers between currencies', desc: 'Enter the amount that actually arrived.' },
      { kind: 'fixed', title: 'Installment dates', desc: 'Moving one payment no longer changes its date to today.' },
    ],
  },
  {
    version: '0.4.0',
    date: '2026-09-17',
    items: [
      {
        kind: 'new',
        title: 'Accounts in other currencies',
        desc: 'Each account can have its own currency, with rates updated daily.',
      },
      { kind: 'new', title: 'Quick log', desc: 'Type "500 from gcash to maya" and Spendr fills in the rest.' },
      { kind: 'improved', title: 'Net worth by currency', desc: 'See one combined total, or one for each currency.' },
      { kind: 'improved', title: 'Safer bill payments', desc: 'Bills ask before they post, and you can undo them.' },
      {
        kind: 'improved',
        title: 'Budget at a glance',
        desc: 'This month’s budget now shows as an arc with the amount inside.',
      },
      { kind: 'fixed', title: 'The + button on Android', desc: 'It now works on phones where tapping it did nothing.' },
    ],
  },
  {
    version: '0.3.0',
    date: '2026-09-11',
    items: [
      { kind: 'new', title: 'Savings goals', desc: 'Goals follow the real money in your accounts.' },
      { kind: 'new', title: 'Bill pages', desc: 'Each bill has its own page, with what it costs you a year.' },
      { kind: 'improved', title: 'Debts', desc: 'See all debts together, or by who owes whom.' },
      {
        kind: 'improved',
        title: 'Picking a category',
        desc: 'Swipe through your categories without leaving the form.',
      },
      {
        kind: 'new',
        title: 'What needs you',
        desc: 'A number on Bills, Debts and Goals shows when one needs attention.',
      },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-09-09',
    items: [
      {
        kind: 'new',
        title: 'Accounts look like cards',
        desc: 'See your real bank logos, and drag cards to reorder them.',
      },
      { kind: 'new', title: 'Account pages', desc: 'Tap an account for its balance, trend and history.' },
      { kind: 'new', title: 'Budget on Home', desc: 'See how much of this month’s budget is gone.' },
      { kind: 'new', title: 'Desktop layout', desc: 'Spendr now fits wide screens, with tables and a sidebar.' },
      {
        kind: 'fixed',
        title: 'Credit card totals',
        desc: 'The next statement and total credit now show the right amounts.',
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-05-21',
    items: [
      { kind: 'new', title: 'Track your money', desc: 'Log spending, income and transfers, even without internet.' },
      { kind: 'new', title: 'Credit cards', desc: 'See statements, due dates and installments in one place.' },
      {
        kind: 'new',
        title: 'Budgets, bills and debts',
        desc: 'Set monthly limits, and track bills and who owes whom.',
      },
      {
        kind: 'new',
        title: 'Sync across devices',
        desc: 'Sign in with Google to use Spendr on your phone and computer.',
      },
      {
        kind: 'new',
        title: 'Your data is yours',
        desc: 'Export, back up and restore everything, or save a monthly report.',
      },
      { kind: 'new', title: 'Undo', desc: 'Bring back a transaction you just deleted.' },
    ],
  },
]
