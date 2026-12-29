/**
 * Help articles for the 'start' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const START: HelpArticle[] = [
  // ── Getting started ─────────────────────────────────────────────────────────
  {
    id: 'what-is-spendr',
    topic: 'start',
    title: 'What is Spendr?',
    summary: 'A money tracker you fill in yourself, that keeps your figures on your phone.',
    keywords: ['about', 'intro', 'how it works', 'free', 'bank connection'],
    body: [
      {
        p: 'Spendr keeps track of where your money is and where it goes. You log what you spend and what comes in, and Spendr keeps every account’s balance, your budgets and your bills up to date from that.',
      },
      {
        p: 'It does not connect to your bank. Nothing is read from your accounts and no password is ever asked for: what Spendr knows is what you tell it.',
      },
      { shot: 'home' },
      {
        p: 'Your figures are kept on your device and work without a connection. Sign in with Google if you want them backed up and on your other devices too.',
      },
    ],
    related: ['getting-started-list', 'add-expense', 'cloud-sync', 'offline'],
  },
  {
    id: 'getting-started-list',
    topic: 'start',
    title: 'What is the Getting started list?',
    summary:
      'Six first steps that tick themselves off as you do them, pinned at the top of your notifications after you set up.',
    keywords: ['checklist', 'setup', 'first steps', 'onboarding', 'progress', 'hide', 'tutorial'],
    body: [
      {
        p: 'After you set up Spendr, your notifications start with a Getting started list. Open them with the bell on Home. The list holds the six things that make Spendr useful from the first week, and each one ticks itself off once you have done it:',
      },
      {
        steps: [
          'Add your accounts: your bank, e-wallet or card, beside Cash.',
          'Log an expense.',
          'Log income: your pay, or any money that comes in.',
          'Move money between two of your accounts.',
          'Set a budget for a category.',
          'Add a bill that repeats, like rent or a subscription.',
        ],
      },
      {
        p: 'Press the list to see every step, then press a step to go straight to where you do it. It stays pinned at the top of your notifications until you finish it. On a computer it is at the top of the Notifications page, and the bell shows where you are.',
      },
      {
        tip: 'Done with it, or would rather not see it? Open the list and choose Hide the list (on a computer, press Hide on its panel). You can bring it back here.',
      },
      { go: '/notifications?checklist=show', label: 'Show the Getting started list' },
    ],
    related: ['add-account', 'add-expense', 'set-budget'],
  },
  {
    id: 'getting-around',
    topic: 'start',
    title: 'Where do I find everything?',
    summary:
      'The bar at the bottom holds Home, Transactions, Add, Accounts and Insights. Budget, Goals, Debts, Recurring, the bell and Settings are on Home.',
    keywords: ['navigation', 'menu', 'tabs', 'where is', 'settings', 'sidebar', 'lost'],
    body: [
      {
        p: 'On a phone, the bar at the bottom holds Home, Transactions, the + button, Accounts and Insights. Press the tab you are already on to jump back to the top.',
      },
      {
        p: 'Home holds the rest. The bell and Settings sit at the top right. The row of round buttons scrolls sideways: Budget, Goals, Debts, Recurring, Wishlist, Challenges, Quick log, Forecast and Notes. Achievements is also at the top of Settings.',
      },
      {
        p: 'A number on Goals, Debts or Recurring means one of them needs you: a goal that has reached its target, a debt due within a week, or a bill due soon.',
      },
      {
        p: 'On a computer, the sidebar lists Home, Transactions, Accounts and Insights, then Budget, Goals, Recurring and Debts, with Achievements and Settings below. The bar along the top searches everything and holds Add and the bell.',
      },
      { tip: 'In the Home Screen app on an iPhone, swipe in from the left edge of the screen to go back.' },
    ],
    related: ['quick-log', 'use-on-computer', 'notifications'],
  },
  {
    id: 'add-account',
    topic: 'start',
    title: 'How do I add my bank, e-wallet or card?',
    summary:
      'Press + on Accounts, pick your bank or e-wallet, name the account, enter what’s in it now, and choose how its card looks.',
    keywords: [
      'new account',
      'second account',
      'same bank',
      'gcash',
      'maya',
      'bpi',
      'bdo',
      'bank account',
      'credit card',
      'setup',
    ],
    body: [
      {
        p: 'Spendr starts you with Cash. Add each place you keep money, so every expense comes out of the right one and your balances match real life.',
      },
      {
        steps: [
          'Open Accounts and press + at the top right.',
          'Pick your bank or e-wallet. Type it in the search box if it isn’t shown, or pick none.',
          'Press Continue. Give it an Account name, check Account type, and enter the Opening balance: what is in it right now.',
          'Press Continue, swipe to the card design you like and pick a colour.',
          'Press Add account.',
        ],
      },
      { shot: 'accounts' },
      {
        p: 'You can add as many accounts at one bank as you like. The bank gives the card its logo and colours; only the name has to be different, like Travel Fund or Savings. Cards and pickers show both: Travel Fund · GoTyme. Turn on Add under to keep it inside the account you already have there.',
      },
      {
        p: 'A credit card asks for its Credit limit, Owed, Cutoff day, Due day and Minimum payment instead of a balance. Leave Owed blank for a new card, or enter what it already owes: it is saved as a correction, not spending. From there the card fills in as you log what you charge and pay. A loan asks what you still owe, and an investment what it is worth now.',
      },
      {
        tip: 'A rough opening balance is fine. You can correct it any time from the account’s Edit page (on a card, change Owed), and the correction won’t count as income or spending.',
      },
      { go: '/accounts/new', label: 'Add an account' },
    ],
    related: ['account-types', 'credit-card-statements', 'fix-balance'],
  },
  {
    id: 'add-expense',
    topic: 'start',
    title: 'How do I log an expense?',
    summary:
      'Press + and choose Expense. Type the amount, pick a category and the account it came from, then review and save.',
    keywords: ['spend', 'purchase', 'record', 'gastos', 'bayad', 'new transaction', 'paid for'],
    body: [
      {
        p: 'Anything you pay for is an expense. Logging it takes the amount off the account it came from and counts it toward that category’s budget.',
      },
      {
        steps: [
          'Press + at the bottom, then Expense.',
          'Type the amount.',
          'Type a Description if you like, such as where you bought it.',
          'Pick a category from the row of tiles.',
          'Choose the Account it came from.',
          'Check the date, then press Review.',
          'Press Save transaction.',
        ],
      },
      { shot: 'expense' },
      {
        p: 'The date starts at today. Change it for something you forgot to log, but not to a day that hasn’t come yet. The one exception is an installment on a credit card, whose purchase date can be ahead.',
      },
      { tip: 'In a hurry? Hold the + button instead and type it the way you’d say it, like “150 jollibee”.' },
      { p: 'On a computer, point at Add at the top and choose Expense, or press E.' },
      { go: '/expense', label: 'Log an expense' },
    ],
    related: ['quick-log', 'category-guess', 'review-before-saving', 'divide-expense'],
  },
  {
    id: 'add-income',
    topic: 'start',
    title: 'How do I log my pay or other income?',
    summary:
      'Press + and choose Income. Type the amount, pick a category like Salary, choose the account it landed in, then review and save.',
    keywords: ['salary', 'sahod', 'sweldo', 'money in', 'allowance', 'padala', 'received', 'inflow', 'add inflow'],
    body: [
      { p: 'Logging money that came in adds it to the account it landed in and counts it as income in Insights.' },
      {
        steps: [
          'Press + at the bottom, then Income.',
          'Type the amount.',
          'Type a Description if you like, such as who it came from.',
          'Pick a category, such as Salary or Income.',
          'Choose the Account it landed in.',
          'Press Review, then Save transaction.',
        ],
      },
      {
        p: 'Your pay comes again, so add it to Recurring as well. Spendr then knows how long your money has to last, and you mark it received each payday.',
      },
      {
        tip: 'Got money back for something you bought? Use Refund on that purchase instead, so it counts as spending less rather than as income.',
      },
      { go: '/inflow', label: 'Log income' },
    ],
    related: ['add-payday', 'refunds', 'forecast'],
  },
  {
    id: 'transfer-money',
    topic: 'start',
    title: 'How do I move money between my accounts?',
    summary:
      'Press + and choose Transfer, then pick where it leaves and where it lands. A transfer isn’t spending, but any fee is.',
    keywords: ['cash out', 'cash in', 'move money', 'gcash to bank', 'withdraw', 'top up', 'transfer fee'],
    body: [
      {
        p: 'Cashing out from GCash, withdrawing cash, topping up Maya from your bank: moving your own money between accounts is a transfer. It changes both balances, and it never counts as spending or income.',
      },
      {
        steps: [
          'Press + at the bottom, then Transfer.',
          'Type the amount.',
          'Press Select source and pick the account it leaves.',
          'Press Select destination and pick where it lands.',
          'If you were charged one, type it under Transfer fee (optional).',
          'Press Review, then Save transaction.',
        ],
      },
      { shot: 'ql-transfer-form', caption: 'Quick log turned “1000 from gcash to bpi savings” into this transfer.' },
      {
        p: 'A fee is saved as its own expense under Transfer Fee, so it counts in your spending. It stays with its transfer: delete the transfer and the fee goes too.',
      },
      {
        p: 'Between accounts in different currencies, Spendr asks what the other account received. It fills in today’s rate: change it to what really arrived.',
      },
      { tip: 'Paying your credit card is a transfer too, from your bank to the card.' },
      { go: '/transfer', label: 'Move money' },
    ],
    related: ['pay-credit-card', 'other-currency', 'quick-log'],
  },
  {
    id: 'set-budget',
    topic: 'start',
    title: 'How do I set a budget?',
    summary:
      'Open Settings › Budget limits, type a monthly limit beside each category you want to watch, and press Save changes.',
    keywords: ['monthly limit', 'spending limit', 'cap', 'allowance', 'category budget', 'budgeting'],
    body: [
      {
        p: 'A budget in Spendr is a monthly limit on a category, like ₱6,000 for Food. Spendr tracks what you spend against it each calendar month.',
      },
      {
        steps: [
          'Open Settings › Budget limits.',
          'Type a limit beside each category you want to watch. Leave the rest empty for no limit.',
          'Press Save changes.',
        ],
      },
      {
        p: 'Only spending categories have a limit. An income category, like Salary, isn’t listed, because there is nothing to stay under.',
      },
      {
        p: 'Then press Budget, in the row of round buttons on Home, for the Budget page: each category shows what is left and what you can spend a day.',
      },
      { tip: 'A category turns amber at 80% of its limit, and the bell tells you then, and again if it goes over.' },
      { p: 'On a computer, open Budget in the sidebar and press Edit limits.' },
      { go: '/settings/budgets', label: 'Set budget limits' },
    ],
    related: ['budget-page', 'budget-alerts', 'rollover'],
  },
  {
    id: 'add-bill',
    topic: 'start',
    title: 'How do I add a bill that repeats?',
    summary:
      'Open Recurring from Home, press + and choose Bill. Enter the amount, name, category, account, how often it repeats and when it’s next due.',
    keywords: ['subscription', 'rent', 'netflix', 'meralco', 'monthly payment', 'repeat', 'internet bill'],
    body: [
      {
        p: 'Rent, Meralco, Netflix, your phone plan: anything you pay on a schedule belongs on Recurring. Spendr reminds you when it’s due and counts it in your forecast.',
      },
      {
        steps: [
          'On Home, press Recurring, then + at the top, and choose Bill.',
          'Type the amount.',
          'Give it a Name, like Netflix or rent.',
          'Pick a Category and the Account it’s paid from.',
          'Choose how often it comes under Frequency.',
          'Set the Next due date and press Add bill.',
        ],
      },
      {
        p: 'A bill can repeat Daily, Weekly, Every 2 weeks, Twice a month (the 15th and the last day, or two days you choose), Monthly, Quarterly, Every 6 months or Yearly. Subscriptions are bills too.',
      },
      { shot: 'recurring' },
      {
        p: 'A bill keeps its day. One due on the 31st falls on the last day of a shorter month, like the 30th or the 28th, and goes back to the 31st after.',
      },
      { p: 'Nothing is paid by itself. When you have paid it, open the bill and press Post now to log it.' },
      { go: '/recurring/new', label: 'Add a bill' },
    ],
    related: ['post-bill', 'add-payday', 'shared-subscription'],
  },
]
