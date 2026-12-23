import { APP_VERSION, RELEASE_DATE, RELEASE_NOTES } from './release'

/**
 * Every release of Spendr, newest first, in the words of someone using it.
 *
 * Written from the commit history - four hundred-odd commits since May - and
 * boiled down to what changed on screen. None of the refactors, migrations
 * or tests are here: they are why the figures are right, and none of them is
 * something the person using the app wants to read. That is what the commit
 * messages are for.
 *
 * The newest entry is this release's own notes (features/settings/lib/release.ts), so What's
 * New and the changelog can never tell two different stories.
 */
export interface ChangelogItem {
  title: string
  desc: string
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
    items: RELEASE_NOTES.map(({ title, desc }) => ({ title, desc })),
  },
  {
    version: '1.5.1',
    date: '2026-12-16',
    items: [
      {
        title: 'Fewer words, same app',
        desc: 'Every screen says less: no repeated headings, no captions explaining the obvious, no filler.',
      },
      {
        title: 'One name for each thing',
        desc: 'Phone and computer now use the same words, like Owed, Left to pay and Came in.',
      },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-12-15',
    items: [
      {
        title: 'Recurring transfers',
        desc: 'Move a set amount between your accounts on a schedule, like savings every payday. Spendr reminds you on the day, and one tap moves it.',
      },
      {
        title: 'Several on one day, one reminder',
        desc: 'Transfers due on the same day come as one reminder. Change the amount this time, skip one, or move them all.',
      },
      {
        title: 'Twice a month, your days',
        desc: 'Twice a month now asks which two days, so pay on the 10th and 25th lands where it should.',
      },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-09',
    items: [
      {
        title: 'Share what your year cost',
        desc: 'The yearly Wrapped has a new card to share: everything you spent, your biggest month and your biggest buy.',
      },
    ],
  },
  {
    version: '1.3.4',
    date: '2026-12-08',
    items: [
      {
        title: 'Yearly cards to share on iPhone',
        desc: "The yearly Wrapped's cards to share now draw on an iPhone, and much faster.",
      },
    ],
  },
  {
    version: '1.3.3',
    date: '2026-12-08',
    items: [
      {
        title: 'No false alarm on close',
        desc: 'Tapping Save or Delete just as a transaction closes no longer shows an error.',
      },
      {
        title: 'Splits in the right currency',
        desc: 'Splitting a foreign-currency expense shows its own currency in the running total.',
      },
      {
        title: 'Wrapped, tidied',
        desc: 'The badge slide always has a line under it, and personality cards show their pictures.',
      },
      {
        title: 'A tidier spreadsheet',
        desc: 'The exported spreadsheet drops an Archived column that was always empty.',
      },
    ],
  },
  {
    version: '1.3.2',
    date: '2026-12-08',
    items: [
      {
        title: 'Taps that answer',
        desc: 'Buttons, rows and links answer your tap the same way everywhere.',
      },
      {
        title: 'One green for money in',
        desc: 'Money coming in is the same shade of green across the app.',
      },
      {
        title: 'Spinners that turn',
        desc: 'The backup and report spinners turn properly while a file is prepared.',
      },
      {
        title: 'Calmer with Reduce motion',
        desc: "Your phone's Reduce motion now also calms the header, the delete bin and loading shimmer.",
      },
      {
        title: 'A quicker first open',
        desc: 'The app opens faster on a first visit.',
      },
    ],
  },
  {
    version: '1.3.1',
    date: '2026-12-07',
    items: [
      {
        title: 'Cards to share on iPhone',
        desc: 'The cards to share at the end of the yearly Wrapped now draw on an iPhone.',
      },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-07',
    items: [
      {
        title: 'A brighter yearly Wrapped',
        desc: 'Your year in review, out January 1, now moves through chapters on a living, grainy background, with numbers that count up.',
      },
      {
        title: 'Music for your year',
        desc: 'The yearly Wrapped plays a track for each part of your year. The speaker button turns it off.',
      },
      {
        title: 'Every badge, all at once',
        desc: 'The yearly Wrapped shows every badge you earned on moving rows, and your game plan plays one move at a time.',
      },
      {
        title: 'Cards to share',
        desc: 'It ends on three cards to share: your year, your money personality and your top categories. Hide amounts shows percentages instead.',
      },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-01',
    items: [
      {
        title: 'Smoother sheets and swipes',
        desc: 'Sheets open and close smoothly and can be caught halfway. A quick tap no longer confirms a swipe by mistake.',
      },
      {
        title: 'Amounts that always fit',
        desc: 'Amounts are never cut off any more, and big figures on Home shrink to fit.',
      },
      { title: 'Clearer credit cards', desc: 'A card over its limit now says so plainly.' },
      { title: 'Goals past the finish line', desc: 'A goal’s ring keeps going round once you pass 100%.' },
      {
        title: 'Instant theme switch',
        desc: 'Light, dark and your accent colour change all at once, with no half-switched screen.',
      },
      {
        title: 'A tidier computer view',
        desc: 'Menus open from the button you pressed, the keyboard stays inside dialogs and side panels, and side panels close smoothly.',
      },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-11-28',
    items: [
      {
        title: 'Pay a card early',
        desc: 'Paid off an installment ahead of time? Press Pay early on the card. What you paid shows as paid ahead and covers each bill as it closes.',
      },
    ],
  },
  {
    version: '1.0.3',
    date: '2026-11-13',
    items: [
      {
        title: 'A clear top on iPhone',
        desc: 'The top of a page, Home’s greeting included, no longer looks blurred before you scroll.',
      },
    ],
  },
  {
    version: '1.0.2',
    date: '2026-10-13',
    items: [
      {
        title: 'Help pictures up to date',
        desc: 'The help centre’s Wrapped pictures show the new share button in the corner.',
      },
    ],
  },
  {
    version: '1.0.1',
    date: '2026-10-13',
    items: [
      {
        title: 'A quieter Wrapped',
        desc: 'Share is a small round button in the corner of each slide now, out of the way of your month.',
      },
      {
        title: 'Even buttons on the computer',
        desc: 'Starting a challenge or opening a wish shows its two buttons across the dialog, under what they’re about.',
      },
      {
        title: 'Spending in two columns',
        desc: 'On the computer, Insights › Spending lists every expense under By category, with the charts beside it.',
      },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-10-13',
    items: [
      {
        title: 'Spendr 1.0',
        desc: 'Spendr is out of beta. Everything you’ve logged comes with you. Thank you for using it while it was being built.',
      },
    ],
  },
  {
    version: '0.24.0',
    date: '2026-10-13',
    items: [
      {
        title: 'Wishlist',
        desc: 'Park something you want with its price and a day to think it over. Spendr asks if you still want it then, and what you skip counts as kept.',
      },
      {
        title: 'Paste a shop link',
        desc: 'Paste a Shopee or Lazada share message into a wish and its name and price fill in.',
      },
      {
        title: 'More on Home',
        desc: 'The round buttons on Home scroll sideways now, with Wishlist, Challenges, Quick log and Forecast. Expense, Income and Transfer are under +.',
      },
    ],
  },
  {
    version: '0.23.0',
    date: '2026-10-12',
    items: [
      {
        title: 'Change the others too',
        desc: 'Change a transaction’s category from its icon, and Spendr offers to move the others with the same description. Undo puts them all back.',
      },
      {
        title: 'Income, not Inflow',
        desc: 'Money coming in is called Income everywhere now, from the Add button to your exports.',
      },
      {
        title: 'Steadier amount typing',
        desc: 'Refunds, splits, card and loan payments and quick edits read amounts as carefully as every other form. A template’s amount can be changed again.',
      },
      {
        title: 'No ghost bills',
        desc: 'An old copy of a bill left in the cloud can no longer turn up on a new device.',
      },
    ],
  },
  {
    version: '0.22.0',
    date: '2026-10-10',
    items: [
      {
        title: 'Delete your account',
        desc: 'Settings › Cloud sync now has Delete my account. It removes your account and everything synced to it, so save a backup first if you want a copy.',
      },
      {
        title: 'Sync that holds up',
        desc: 'Changes made offline always reach your other devices. A bill paid on one shows as paid on the others, and can’t be paid twice for the same date.',
      },
      {
        title: 'Safer sign-in',
        desc: 'Unlocking with Google always asks Google again, and other sites can’t load Spendr inside their pages.',
      },
      {
        title: 'Sturdier CSV import',
        desc: 'Import reads more date and amount formats, and lists the rows it leaves out with the reason.',
      },
      {
        title: 'Clear when it can’t save',
        desc: 'If your browser won’t let Spendr keep data, Spendr now says why instead of loading forever.',
      },
    ],
  },
  {
    version: '0.21.0',
    date: '2026-10-09',
    items: [
      {
        title: 'Report a bug, from the app',
        desc: 'Settings › Report a bug sends a bug or an idea straight to the person who makes Spendr. Still stuck in the help centre does too.',
      },
    ],
  },
  {
    version: '0.20.1',
    date: '2026-10-09',
    items: [
      {
        title: 'Balances that match everywhere',
        desc: 'Each account’s balance now comes from its own transactions on every device, so adding and deleting on one device can no longer throw off another.',
      },
    ],
  },
  {
    version: '0.20.0',
    date: '2026-10-08',
    items: [
      {
        title: 'Live between your devices',
        desc: 'Add a transaction on your phone and it shows on your computer within a second, with a note saying it came from your other device. Budgets, accounts and bills follow too.',
      },
      {
        title: 'Getting started',
        desc: 'New to Spendr? A short list pinned at the top of your notifications walks you through the first week, and ticks itself off as you go.',
      },
      {
        title: 'Help, built in',
        desc: 'Settings › Help centre answers everything Spendr does, with a search, pictures, and a button that takes you to the right place.',
      },
      {
        title: 'Cards and what you owe',
        desc: 'A card added any time can start with what you owe on it, and Edit can correct it. Card payments now come only from cash, e-wallet, bank or savings.',
      },
      {
        title: 'Budgets that add up',
        desc: 'Carry budgets over now really carries, income categories no longer count as budgets, near the limit means 80% everywhere, and renaming a category renames it on bills and templates too.',
      },
      {
        title: 'Imports that keep your balances',
        desc: 'Importing a CSV changes balances only by what it adds and asks for an opening balance only for new accounts. Your own export comes back whole.',
      },
      {
        title: 'Calmer messages, softer top bar',
        desc: 'On a computer, messages stack in the corner one under another. On the phone, the top bar blurs into the page instead of ending on a line.',
      },
      {
        title: 'Undo, and many small fixes',
        desc: 'Recently deleted has Undo, bills due on the 31st stay on the 31st, Hide balances hides every total, and a split expense can no longer lose its split to installments.',
      },
    ],
  },
  {
    version: '0.19.0',
    date: '2026-10-08',
    items: [
      {
        title: 'Trend, your way',
        desc: 'Every range of the Trend chart is a line, with Expenses, Income and Net flow switched on in any mix and laid over each other. On a computer, its three figures sit under the chart.',
      },
      {
        title: 'Trend settings',
        desc: 'The sliders button picks a line, area or bars, and a point per day, week or month. It follows you to your other devices, like Forecast settings do.',
      },
      {
        title: 'Everything as a spreadsheet',
        desc: 'Reports now saves one spreadsheet of it all: accounts and net worth, transactions, each month, categories, budgets, bills, debts and goals, with the totals as live formulas. Open it in Excel or Google Sheets.',
      },
      {
        title: 'Less leaves your device',
        desc: 'The Google Sheets connection is gone, and a crash no longer offers to send a report: its details stay on your device. The privacy policy now says so.',
      },
    ],
  },
  {
    version: '0.18.0',
    date: '2026-10-07',
    items: [
      {
        title: 'Installments, counted when bought',
        desc: 'A \u20b136,000 phone on 12 months now counts as \u20b136,000 spent the day you bought it, in that month\u2019s budget, Insights and Wrapped, and shows once in your lists instead of every month.',
      },
      {
        title: 'Cash flow you can open',
        desc: 'On a computer, press a band in Insights to see the transactions in it, group your spending by account, and save the chart as a picture.',
      },
      {
        title: 'Figures with the story behind them',
        desc: 'Accounts and Insights say more under each figure: what changed this month, how your money is split, how much of your card limit is used, and what falls due next. On a computer, Home\u2019s net worth is bigger too.',
      },
      {
        title: 'Menus and a calendar of Spendr\u2019s own',
        desc: 'On a computer, point at Add and its menu opens, choosing an account drops a menu under the field, and every date field opens Spendr\u2019s own calendar.',
      },
      {
        title: 'Pages stay where you left them',
        desc: 'On a computer, Back puts a page where you were scrolled to, and opening Forecast settings or a form leaves the page behind it in place.',
      },
      {
        title: 'A calmer desktop',
        desc: 'The sidebar and top bar share the page\u2019s own ground, buttons are flat, pages fade softly under the top bar and load as grey outlines, and each tab names its page.',
      },
      {
        title: 'Layout, your choice',
        desc: 'Preferences has Layout: Automatic, Mobile or Desktop, and a phone set to Desktop has a way back.',
      },
      {
        title: 'Figures that fit, charts that tell the truth',
        desc: 'Long figures step down to fit, an empty chart says so instead of drawing a made-up scale, and Budget no longer says you saved money in a month with nothing logged.',
      },
    ],
  },
  {
    version: '0.17.1',
    date: '2026-10-05',
    items: [
      {
        title: 'Forms beside the page',
        desc: 'On a computer, adding or editing a transaction, an account or a bill opens in a panel at the right, over the page you were on. Escape takes you back to it.',
      },
      {
        title: 'Settings, laid out for a computer',
        desc: 'Everything at a glance in one list, App lock inside Preferences, and every accent colour in one row to pick from.',
      },
      {
        title: 'Wrapped in Insights',
        desc: 'Last month\u2019s Wrapped now has a card of its own in the Insights overview, one click from the story.',
      },
      {
        title: 'Readable on every accent',
        desc: 'Buttons in Honey, Amber, Sage and Lagoon now use dark text, so they are easy to read. On the phone too.',
      },
      {
        title: 'Recently deleted as a table',
        desc: 'On a computer, put back one row or many at once, or delete them for good.',
      },
      {
        title: 'A new sign-in screen',
        desc: 'On a computer, signing in shows Spendr on one side and Google on the other.',
      },
    ],
  },
  {
    version: '0.17.0',
    date: '2026-10-05',
    items: [
      {
        title: 'A desktop made for a desktop',
        desc: 'On a computer, a bar across the top searches everything (Ctrl+K), adds a transaction, and holds the bell and your settings. Every page is laid out wide, with the same rounded cards and blue as the phone.',
      },
      {
        title: 'Transactions as a table',
        desc: 'Sort by any column, filter by date, account or category, pick many rows to refile or delete at once, and save what you see as a CSV.',
      },
      {
        title: 'Every page, at a glance',
        desc: 'Home, Accounts, Budget, Insights, Goals, Recurring and Debts each show their figures across the top and their detail in tables and charts below.',
      },
      {
        title: 'Cards that sit flat',
        desc: 'In light mode, account cards, the net worth card and the highlights lose their grey shadows, and the card colours are a little brighter.',
      },
    ],
  },
  {
    version: '0.16.0',
    date: '2026-10-05',
    items: [
      {
        title: 'Notifications from the bell',
        desc: 'On a computer, the bell on Home opens your latest notifications in a panel under it. See all still opens the full list.',
      },
      {
        title: 'Transactions, with its month',
        desc: 'On a computer, what the month spent and brought in, day by day and by category, sits beside the list, with buttons to add more.',
      },
      {
        title: 'Achievements, laid out wide',
        desc: 'On a computer, your count and streaks sit on the left, and challenges, milestones or badges fill the rest of the window.',
      },
      {
        title: 'Titles that line up',
        desc: 'Every page on a computer has its title at the top left, the same size, as Accounts and Transactions already did.',
      },
    ],
  },
  {
    version: '0.15.0',
    date: '2026-10-04',
    items: [
      {
        title: 'A sidebar that folds',
        desc: 'On a computer, the button beside Spendr folds the sidebar to its icons. Point at the logo and click to open it again.',
      },
      {
        title: 'Edit in place',
        desc: 'On a computer, editing a transaction opens over the page you were on, and the transaction itself shows in a tidier, narrower window.',
      },
      {
        title: 'Pages that line up',
        desc: 'Every list and the page beside it divide at the same place, Home shows five cards and a way to the rest, and hovering a row no longer lights it up white in dark mode.',
      },
    ],
  },
  {
    version: '0.14.3',
    date: '2026-09-30',
    items: [
      {
        title: 'Field to field, holding still',
        desc: 'Going from the amount to the description, or between any two fields, the page no longer slides up as the number pad gives way to the letters.',
      },
      {
        title: 'The tab bar stays down',
        desc: 'It no longer rides up on the keyboard, on any page, whichever way iOS makes room for the keyboard.',
      },
    ],
  },
  {
    version: '0.14.2',
    date: '2026-09-30',
    items: [
      {
        title: 'Forms hold still',
        desc: 'Adding or editing an expense, inflow, transfer or account on an iPhone, the page and its header stay put when the keyboard opens, and the field you tap moves up clear of it.',
      },
      {
        title: 'The tab bar keeps out of the way',
        desc: 'While you type, the tab bar stays hidden instead of riding up over the keyboard.',
      },
    ],
  },
  {
    version: '0.14.1',
    date: '2026-09-30',
    items: [
      {
        title: 'Pages settle after typing',
        desc: 'If iOS leaves a page pushed up once the keyboard closes, it drops back into place, tab bar and all.',
      },
    ],
  },
  {
    version: '0.14.0',
    date: '2026-09-30',
    items: [
      {
        title: 'Credit cards, tidied',
        desc: 'A card leads with what it wants from you now: the statement you owe, or once that is paid, the cycle you are spending in. The rest folds away.',
      },
      {
        title: 'Statement history',
        desc: 'Every statement a card has closed, with its charges and the payments that settled it.',
      },
    ],
  },
  {
    version: '0.13.2',
    date: '2026-09-29',
    items: [
      {
        title: 'Tidier headers',
        desc: "Settings' title sits beside its Back button, as on every other page, and Templates on Add expense, Add inflow and Transfer is an icon, clear of the title.",
      },
      {
        title: 'Less empty space',
        desc: 'Pages end just above the tab bar instead of leaving a gap under their last row, and captions like "Cash · Food" read as one line.',
      },
      {
        title: 'Back after saving',
        desc: 'An entry started on Home returns you to that Home when saved, so the next Back works the first time.',
      },
      {
        title: 'Escape keeps your place',
        desc: 'Escape or Back on a delete confirmation returns to the transaction instead of closing it.',
      },
      {
        title: 'Setup in your currency',
        desc: "A profile kept in yen or another currency shows it on every card during setup, Android's Back steps back through setup, and yen and won are typed without decimals.",
      },
      { title: 'Keys on a computer', desc: 'The Add transaction menu works with the arrow keys, Enter and Escape.' },
    ],
  },
  {
    version: '0.13.1',
    date: '2026-09-29',
    items: [
      {
        title: 'Back that feels like a phone',
        desc: "A swipe back shows the page you came from sliding in underneath, and Android's Back button closes the sheet on top instead of leaving the page.",
      },
      {
        title: 'Nothing you typed is lost',
        desc: 'Every form asks before throwing away what you entered, whether you tap Back, swipe, or close its sheet.',
      },
      {
        title: 'Fees stay with their transfer',
        desc: 'Deleting or re-routing a transfer takes its fee with it, and the transfer shows and edits its fee.',
      },
      {
        title: 'Titles, all alike',
        desc: 'Every page and sheet title is written the same way, and named like the row that opens it.',
      },
    ],
  },
  {
    version: '0.13.0',
    date: '2026-09-29',
    items: [
      {
        title: 'Your data, kept safer',
        desc: 'Every synced change keeps the version it replaced for 30 days, and Spendr asks your browser not to clear its data when space runs low.',
      },
      {
        title: 'Backup reminders',
        desc: 'The bell asks for a backup when your last one is two weeks old, and Backup & restore shows when you saved it.',
      },
      {
        title: 'Bills spotted for you',
        desc: 'Recurring lists the bills it finds in your history, ready to add in one tap.',
      },
      {
        title: 'A category guess',
        desc: 'Type what you bought and the category is picked from what you logged before. Tap another to change it.',
      },
      {
        title: 'Swipe back, like an iPhone app',
        desc: 'In the installed app, swipe from the left edge to go back. Headers stay at the top as you scroll, and Back returns to where you came from.',
      },
      {
        title: 'A steadier forecast',
        desc: 'Tell it a found payment is not pay, and your settings follow you to your other devices. Pay and bills on Recurring are never counted twice.',
      },
      {
        title: 'Cards that add up',
        desc: 'Paying more than you owe leaves the extra as credit, cash taken from a card counts toward its bill, and setup records what a card already owes.',
      },
    ],
  },
  {
    version: '0.12.0',
    date: '2026-09-29',
    items: [
      {
        title: 'Signing in asks first',
        desc: "A phone or computer signing in to an account that already has data asks before anything syncs: use the account's data, keep both, or sign out.",
      },
      {
        title: 'Your pay, found for you',
        desc: 'The forecast reads your pay from what you have logged, so a salary you never put on Recurring still arrives on the 15th and the 30th.',
      },
      {
        title: 'Forecast settings',
        desc: 'The sliders on Forecast pick where pay comes from, how everyday spending is counted, whether savings count, and what the chart shows.',
      },
      {
        title: 'Glass empty screens',
        desc: 'A screen with nothing on it yet gets a glass picture instead of a flat icon.',
      },
      {
        title: 'Back where you left off',
        desc: 'Back returns you to where you were on a page, even on one opened from a notification, and tapping the tab you are on scrolls to the top.',
      },
      {
        title: 'Pull to sync, where it belongs',
        desc: 'Pulling down syncs on the screens that show your money, not on forms or settings.',
      },
    ],
  },
  {
    version: '0.11.0',
    date: '2026-09-28',
    items: [
      {
        title: 'A daily check-in',
        desc: 'A nudge at a time you pick to log what you spent, skipped on days you already have. Turn it on in Settings, Reminders.',
      },
      {
        title: 'Install Spendr',
        desc: 'Put Spendr on your Home Screen from Settings: one tap on Android, three on iPhone.',
      },
      {
        title: 'A friendlier first run',
        desc: 'Someone new sets up in a few taps: their cards appear as they pick them, and categories are ready without asking.',
      },
      {
        title: 'A new layout for computers',
        desc: 'Every page from your phone, with the list and what you pick in it side by side. Press E, I, T or Q to add from anywhere.',
      },
    ],
  },
  {
    version: '0.10.0',
    date: '2026-09-28',
    items: [
      {
        title: 'Net worth that counts everything',
        desc: 'Investments, loans and debts with friends now count, and its page shows what you have against what you owe. Leave debts out in Preferences.',
      },
      {
        title: 'Investments and loans',
        desc: "Add your MP2, a UITF or a loan as an account. Update an investment's value when you check it, and pay a loan from its page: Spendr splits off the interest.",
      },
      {
        title: 'Bills is now Recurring',
        desc: 'It takes your pay too, twice-a-month paydays included, and lists loan payments beside card statements.',
      },
      {
        title: 'Safe to spend',
        desc: 'Home looks 30 days ahead: what you can spend before payday, your tightest day, and a warning if money could run short. The Forecast page shows the likely range.',
      },
      {
        title: 'What you have, or what you owe',
        desc: "Home's wallet shows three at a time. Tap the arrows beside the eye to switch.",
      },
      {
        title: 'Tidier transactions',
        desc: 'Transfers, loans and debts get icons like your categories, a loan payment is one row, and long lists keep going as you scroll.',
      },
      {
        title: 'Livelier Insights',
        desc: 'Highlights are glass cards that come together as you reach them, and each Insights card grows into its page.',
      },
    ],
  },
  {
    version: '0.9.0',
    date: '2026-09-27',
    items: [
      {
        title: 'Insights, reorganised',
        desc: 'Your month leads with where it went, with income, net and how it compares with last month. Trend, top expenses, accounts and net worth each open a page of their own.',
      },
      {
        title: 'Highlights to swipe through',
        desc: 'Every fact about your month side by side, instead of one at random.',
      },
      {
        title: 'Change a category from the list',
        desc: "Tap a transaction's icon to file it under another category, without opening it.",
      },
      {
        title: 'Swipe to delete, and Recently deleted',
        desc: 'Swipe a transaction left to delete it. It stays in Recently deleted for 30 days, to put back.',
      },
      {
        title: 'Reduce motion',
        desc: "A switch in Preferences that turns off Spendr's animations, whatever your phone is set to.",
      },
    ],
  },
  {
    version: '0.8.0',
    date: '2026-09-27',
    items: [
      {
        title: 'Seven new badges',
        desc: 'Fifteen in all now, for things like paying yourself first, keeping half of what came in, and splitting a bill.',
      },
      {
        title: 'Wrapped, four ways',
        desc: "Your month's picture comes in colour, dark, light or Lights out, like the app itself. Swipe to pick one when you share.",
      },
    ],
  },
  {
    version: '0.7.0',
    date: '2026-09-27',
    items: [
      {
        title: 'Lock Spendr with Face ID',
        desc: "Turn it on in Settings, under App lock. It asks for Face ID when you open Spendr, and a backup PIN gets you in if Face ID can't.",
      },
      {
        title: 'Sharper pictures to share',
        desc: 'Badges and Wrapped slides saved on an iPhone come out crisp, without a grey box behind the art.',
      },
    ],
  },
  {
    version: '0.6.0',
    date: '2026-09-27',
    items: [
      {
        title: 'Achievements',
        desc: 'Challenges you pick, milestones that keep climbing, and badges for the big moments, all in one place.',
      },
      {
        title: 'A moment for every win',
        desc: 'Earning something fills the screen, and you can share it as a picture with your name on it.',
      },
      {
        title: 'Clean style and Lights out',
        desc: 'A flat, quiet look, with true black in dark mode. Find it in Settings, under Preferences.',
      },
      {
        title: 'Wrapped, easier to flip through',
        desc: 'New 3D art, and a tap anywhere moves on. Hold a chart to explore it.',
      },
      {
        title: 'A tidier Settings',
        desc: 'Grouped the way you use it, with reports, backups and sync each one tap away.',
      },
    ],
  },
  {
    version: '0.5.0',
    date: '2026-09-26',
    items: [
      {
        title: 'Your month, Wrapped',
        desc: 'On the 1st, a full-screen story of last month: what you spent, what you kept, your busiest day and your money personality. Share any slide, with the amounts hidden if you like.',
      },
      {
        title: 'Notifications, in one place',
        desc: 'The bell on the home screen collects card due dates, bills, budget alerts and new badges, laid out by day.',
      },
      {
        title: 'Budget alerts',
        desc: 'A heads-up when a category reaches 80% of its budget, and again when it goes over.',
      },
      {
        title: 'Reminders, even when the app is closed',
        desc: 'Your phone can remind you about due dates and bills without Spendr being open.',
      },
      {
        title: 'Transfers between currencies',
        desc: 'Moving money from a dollar account to a peso one asks what actually arrived.',
      },
      {
        title: 'Installments keep their dates',
        desc: 'An installment asks for the purchase date, and moving one payment no longer moves it to today.',
      },
    ],
  },
  {
    version: '0.4.0',
    date: '2026-09-17',
    items: [
      {
        title: 'Accounts in another currency',
        desc: 'Give an account its own currency and it keeps it everywhere, with rates updated daily and a converter under every foreign amount.',
      },
      {
        title: 'Net worth, your way',
        desc: 'One combined figure at today’s rate, or one line per currency with nothing converted.',
      },
      {
        title: 'Quick log',
        desc: 'Hold the + and type it the way you would say it: "500 from gcash to maya". Spendr works out the rest, and learns as you go.',
      },
      {
        title: 'Bills that ask first',
        desc: 'Posting a bill is a swipe, it asks before it posts, and you can take it back. Bills wear their own logo, and quarterly bills exist.',
      },
      {
        title: 'A budget you can read at a glance',
        desc: 'This month’s budget is an arc with the amount inside it, in your accent colour.',
      },
      { title: 'The + works on Android', desc: 'Tapping it did nothing on some phones. Fixed.' },
    ],
  },
  {
    version: '0.3.0',
    date: '2026-09-11',
    items: [
      {
        title: 'Savings goals',
        desc: 'Goals are funded by what is really in your accounts, not by a number you type in.',
      },
      {
        title: 'You can tell at a glance',
        desc: 'A number appears on Bills, Debts and Goals the moment one of them needs you.',
      },
      {
        title: 'Bills and debts, rebuilt',
        desc: 'Every bill has its own page with what it costs you a year. Debts are one list, or split by who owes whom.',
      },
      {
        title: 'Pick a category with your thumb',
        desc: 'A row you swipe instead of a sheet over your form, with every category in its own colour and icon.',
      },
      {
        title: 'See the accent before you choose it',
        desc: 'Each accent colour arrives as a card showing the app wearing it.',
      },
      {
        title: 'Readable in daylight',
        desc: 'Coloured text and tiles were measured against what they sit on, and moved until they passed.',
      },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-09-09',
    items: [
      {
        title: 'Your accounts look like your cards',
        desc: 'Real bank logos at true card proportions, stacked like a wallet. Hold a card and drag to reorder.',
      },
      {
        title: 'Every account has its own page',
        desc: 'Tap a card for its balance, a 30-day trend and its full history.',
      },
      { title: 'Guided account setup', desc: 'Adding an account shows the card you are making as you make it.' },
      {
        title: 'Your budget on the home screen',
        desc: 'One line for how much of the month is gone, and a page with the breakdown.',
      },
      {
        title: 'A desktop layout',
        desc: 'On a wide screen Spendr becomes a full desktop app, with tables, side-by-side charts and a sidebar.',
      },
      {
        title: 'Two figures were wrong',
        desc: 'Next Statement counted every future installment instead of the next bill, and the Credit total read zero. Both fixed.',
      },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-05-21',
    items: [
      {
        title: 'Spendr, offline first',
        desc: 'Track what you spend, earn and move between cash, banks, e-wallets and credit cards. Everything works without a connection.',
      },
      {
        title: 'Credit cards that understand statements',
        desc: 'Statement cycles, due dates, what you owe now and installment plans spread across the months.',
      },
      {
        title: 'Budgets, bills and debts',
        desc: 'A monthly limit per category, recurring bills that post themselves, and who owes whom.',
      },
      { title: 'Sync across devices', desc: 'Sign in with Google to keep your phone and computer in step.' },
      {
        title: 'Your data is yours',
        desc: 'Export to CSV, back up and restore everything as one file, and download a monthly PDF report.',
      },
      { title: 'Undo', desc: 'Deleted a transaction by mistake? Tap Undo right after.' },
    ],
  },
]
