/**
 * Help articles for the 'accounts' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const ACCOUNTS: HelpArticle[] = [
  // ── Accounts and cards ──────────────────────────────────────────────────────
  {
    id: 'account-types',
    topic: 'accounts',
    title: 'Which kind of account should I choose?',
    summary:
      'Cash, E-wallet, Savings, Bank, Credit card, Investment or Loan. The kind decides how its balance works and where it counts.',
    keywords: ['account type', 'kind of account', 'e-wallet', 'savings', 'counts as', 'spending or savings'],
    body: [
      { p: 'Cash and E-wallet are money you spend from day to day, like your wallet, GCash or Maya.' },
      {
        p: 'Bank and Savings are money you hold. A bank account counts as savings unless you set Counts as to Spending, which suits a payroll account you spend from.',
      },
      {
        p: 'Credit card is a balance you owe, built from what you charge to it and what you pay off, with statements and a due date. If it already owes something when you add it, enter that under Owed.',
      },
      {
        p: 'Investment is something you value by hand, like MP2, a unit trust fund, stocks or a time deposit. You update its value when you check it.',
      },
      {
        p: 'Loan is money you owe and pay monthly. Spendr splits each payment so only the interest counts as spending.',
      },
      { p: 'Accounts groups them the same way: Spending, Savings, Investments, Credit and Loans.' },
      {
        tip: 'The kind can’t be changed once the account is made. If you picked the wrong one, add the account again with the right kind.',
      },
    ],
    related: ['add-account', 'credit-card-statements', 'loans'],
  },
  {
    id: 'fix-balance',
    topic: 'accounts',
    title: 'My balance doesn’t match my bank. How do I fix it?',
    summary:
      'Open the account, press Edit and type the right balance. Spendr records the difference as a correction, not income or spending.',
    keywords: ['wrong balance', 'adjust', 'correct', 'reconcile', 'off', 'not tally', 'starting balance'],
    body: [
      {
        p: 'Small gaps creep in: a fee you missed, interest your bank paid, a purchase you forgot. If you can find what’s missing, log it. If not, set the balance directly:',
      },
      {
        steps: [
          'Open Accounts and tap the account.',
          'Press Edit.',
          'Type what is really in it under Balance.',
          'Press Save changes.',
        ],
      },
      {
        p: 'Spendr records the difference as a Balance adjustment dated today. It moves the balance and your net worth, but doesn’t count as income or spending, so your budgets stay true.',
      },
      {
        tip: 'Credit cards and investments work differently. A card shows Owed instead of Balance: type what it really owes and Spendr records the difference as a correction, which doesn’t count as spending or income. An investment changes with Update value on its page.',
      },
    ],
    related: ['add-account', 'find-transaction', 'investments'],
  },
  {
    id: 'hide-balances',
    topic: 'accounts',
    title: 'How do I hide my balances?',
    summary:
      'Home keeps your net worth hidden until you press the eye or hold the card. The Accounts page has an eye of its own.',
    keywords: ['privacy', 'hide amounts', 'peek', 'eye', 'show balance', 'in public'],
    body: [
      {
        p: 'On Home, your net worth starts hidden every time you open it. Press the eye to show it, or press and hold the card to peek: let go and it hides again.',
      },
      {
        p: 'The Accounts heading on Home has its own eye for the cards under it. On the Accounts page, the eye at the top masks your net worth and every card, until you leave the page.',
      },
      {
        tip: 'For more than a quick glance in public, turn on App lock so Spendr stays closed to anyone holding your phone.',
      },
    ],
    related: ['app-lock', 'net-worth', 'getting-around'],
  },
  {
    id: 'change-account',
    topic: 'accounts',
    title: 'How do I rename, restyle, reorder or delete an account?',
    summary:
      'Rename, restyle or delete it from the account’s Edit page. On Accounts, hold a card and drag it to reorder.',
    keywords: [
      'rename',
      'card design',
      'colour',
      'reorder',
      'sort accounts',
      'delete account',
      'remove account',
      'sub-account',
    ],
    body: [
      { p: 'Open Accounts, tap the account and press Edit.' },
      { p: 'Account name renames it everywhere: its transactions, bills, goals and templates follow.' },
      { p: 'Bank sets the logo and the card’s own colours. Any number of accounts can be at the same one.' },
      {
        p: 'Customise card picks a design (Classic, Orbit, Bloom, Sweep, Glitter, Mosaic or Fluted) and a colour: your bank’s own, a gradient or a solid colour.',
      },
      {
        p: 'Group under puts one account inside another, like a savings pocket under its bank. The parent then shows the two together.',
      },
      {
        p: 'To reorder, press and hold a card on Accounts and drag it within its group. Or press the arrows at the top for Sort accounts and drag the handles. The same order is used whenever you pick an account.',
      },
      {
        p: 'Delete account is at the foot of Edit. An account that still has transactions can’t be deleted: move them to another account or delete them first. Deleting an account can’t be undone.',
      },
    ],
    related: ['account-types', 'payment-qr', 'hide-balances'],
  },
  {
    id: 'payment-qr',
    topic: 'accounts',
    title: 'How do I keep my payment QR in Spendr?',
    summary:
      'Add a screenshot of your bank or e-wallet’s receive QR on the account’s Edit page, then show it from the QR button on the account.',
    keywords: ['qr code', 'qr ph', 'instapay', 'receive money', 'pay me', 'gcash qr'],
    body: [
      { p: 'Keep the QR code people scan to pay you, so you can show it without opening your bank app.' },
      {
        steps: [
          'Take a screenshot of your receive QR in your bank or e-wallet app.',
          'In Spendr, open the account and press Edit.',
          'Under Payment QR (optional), press Choose a screenshot and pick it.',
          'Drag the box over the code and press Use photo.',
          'Press Save changes.',
        ],
      },
      {
        p: 'To show it, open the account and press the QR button at the top. It fills the screen on black. Press Done, or tap anywhere, to close it.',
      },
      { p: 'Replace it or Remove it from the same place in Edit. Loans and investments don’t have one.' },
    ],
    related: ['change-account', 'privacy'],
  },
  {
    id: 'credit-card-statements',
    topic: 'accounts',
    title: 'Credit card statements',
    summary:
      'Spendr works out each statement from the card’s cutoff and due days: what you owe, when it’s due, and what you’ve spent since.',
    keywords: [
      'statement balance',
      'cutoff',
      'statement day',
      'due date',
      'billing cycle',
      'minimum due',
      'overdue',
      'late fee',
      'statement history',
    ],
    body: [
      {
        p: 'Cutoff is the day a new statement starts. Spending from that day goes on the next bill: with a cutoff of the 15th, a statement runs from the 15th to the 14th. What you charged before the cutoff is the old statement’s, and it is due on the next due day. Due is the deadline to pay.',
      },
      {
        p: 'Set them when you add the card (Cutoff day and Due day), or later on its Edit page. With no cutoff, Edit shows a Statement field: the statement closes that day. With neither, the card bills by calendar month.',
      },
      { shot: 'card' },
      {
        p: 'Open the card from Accounts. While a statement is unpaid, Last statement leads the page: Left to pay, how much is paid, and how long until it’s due. Once it’s paid, Current cycle shows what you’ve spent so far and when it closes.',
      },
      {
        p: 'Payments you make after the statement closes count toward it, so pay any time between the cutoff and the due date. Pay more than you owe and the extra stays on the card as credit, shown as paid ahead, and pays the next statements as they close.',
      },
      {
        p: 'On the card’s page, Statement history lists every statement it has closed and what paid each one: Paid, Part paid, Unpaid or Overdue. A card whose due date has passed says how late it is on Accounts, like 3 days overdue.',
      },
      {
        p: 'If a statement goes past its due date and the card has Interest / mo or a Late fee set in Edit, Spendr estimates the late charge and offers to log it. It is filed as an expense under Fees & Charges, which Spendr adds if you don’t have it. Check the estimate against your real statement.',
      },
      {
        tip: 'Set the cutoff and due days to match your bank’s statement. If your statement only shows the day it closes, put that under Statement and leave Cutoff empty. Spendr can’t see your bank, so the dates it shows are only as right as those days.',
      },
      { go: '/accounts', label: 'Open Accounts' },
    ],
    related: ['pay-credit-card', 'installments', 'reminders'],
  },
  {
    id: 'pay-credit-card',
    topic: 'accounts',
    title: 'How do I pay my credit card?',
    summary:
      'Press Make a payment on the card, or Pay on Recurring. It moves money from your bank to the card as a transfer, so nothing is counted twice.',
    keywords: ['pay card', 'card payment', 'bills payment', 'settle statement', 'transfer to card', 'minimum'],
    body: [
      {
        p: 'Paying a card is moving money, not spending it: what you bought was counted when you charged it. So a payment is a transfer to the card from your cash, e-wallet, bank or savings account.',
      },
      {
        steps: [
          'Open Accounts and tap the card.',
          'Under Last statement, press Make a payment. With nothing owed, press Pay early under Current cycle.',
          'Pick Statement, Minimum, Next statement or Full balance, or type your own amount.',
          'Paying an installment early? Tap Paying for and pick the month.',
          'Check Paying from.',
          'Swipe to pay.',
        ],
      },
      {
        p: 'Paying from lists only accounts that hold money: cash, e-wallet, bank and savings. An investment or a loan is not offered, and neither is another card.',
      },
      {
        p: 'Recurring lists your card statements too, with what’s due. Press Pay there to open a transfer with the card and amount filled in.',
      },
      {
        tip: 'Paid an installment off early? Record one payment for each month, and pick that month under Paying for. Each one comes off its own bill. Without a month picked, the money covers the next bills in order.',
      },
    ],
    related: ['credit-card-statements', 'transfer-money', 'reminders'],
  },
  {
    id: 'loans',
    topic: 'accounts',
    title: 'How do loan accounts work?',
    summary:
      'Add a loan with what you owe and the monthly payment. Pay it from its page and Spendr splits each payment, counting only the interest as spending.',
    keywords: [
      'salary loan',
      'pag-ibig',
      'sss loan',
      'car loan',
      'housing loan',
      'amortization',
      'interest',
      'hulugan',
    ],
    body: [
      {
        p: 'Add it from Accounts › + and set Account type to Loan. Enter the Amount owed, then the Monthly payment, Due day and Months left. Leave Interest / mo blank and Spendr works the rate out from the months left.',
      },
      {
        p: 'To pay, open the loan, press Make a payment under Next payment, and swipe to pay. Spendr splits it: the part that brings down what you owe is a transfer, and only the interest is spending, filed under Loan interest.',
      },
      {
        p: 'The loan’s page shows how much is paid off, when it will be done and whether this month is paid. Loans are listed on Recurring under Loan payments, and remind you before the due day like a card.',
      },
      { tip: 'Pay from cash, an e-wallet, a bank or a savings account in the same currency as the loan.' },
    ],
    related: ['account-types', 'net-worth', 'reminders'],
  },
  {
    id: 'investments',
    topic: 'accounts',
    title: 'How do I track an investment like MP2 or a fund?',
    summary:
      'Add it as an Investment, move money in with a transfer, and press Update value on its page whenever you check what it’s worth.',
    keywords: ['mp2', 'pag-ibig', 'uitf', 'stocks', 'time deposit', 'pera', 'gains', 'value'],
    body: [
      {
        p: 'Add it from Accounts › + and set Account type to Investment. Choose what it is Invested in, enter its Value now, and Paid in so far if that’s different.',
      },
      {
        p: 'Putting money in is a transfer from your bank, so it isn’t spending. Add money on the investment’s page opens one for you.',
      },
      {
        p: 'Spendr doesn’t look up prices. When you check your statement or app, open the investment, press Update value, type what it’s worth and press Save value. The change isn’t counted as income or spending.',
      },
      {
        p: 'Its page shows your gain or loss on what you paid in. After 45 days without an update it’s marked Old value, and the bell reminds you.',
      },
    ],
    related: ['account-types', 'net-worth', 'goal-funding'],
  },
]
