/**
 * Help articles for the 'logging' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const LOGGING: HelpArticle[] = [
  // ── Adding money in and out ─────────────────────────────────────────────────
  {
    id: 'quick-log',
    topic: 'logging',
    title: 'How does quick log work?',
    summary:
      'Press Quick log on Home, or hold the + button, and type it the way you’d say it, like “150 jollibee”. Keep holding and you can say it instead.',
    keywords: ['hold plus', 'fast entry', 'shortcut', 'type it', 'quick add', 'one line', 'voice', 'microphone'],
    body: [
      {
        p: 'Quick log turns a line of text into a filled-in form. Press Quick log in the row of round buttons on Home, or press and hold the + button at the bottom until it opens, then type what happened.',
      },
      {
        p: 'Start with the amount and add a word or two. “150 jollibee” is an expense, filed under the category you usually use for it. Add an account’s name to use that account. Words like salary, sahod, allowance or bonus make it income.',
      },
      {
        p: 'For a transfer, name both accounts as they are called in Spendr: “1000 from gcash to cash”. Add a fee with “15 fee”, and yesterday or kahapon for something from the day before.',
      },
      { shot: 'ql-expense-form', caption: 'What “185 starbucks” fills in.' },
      {
        p: 'As you type, chips show what Spendr understood. A solid chip is something you typed, and a dashed one is a guess. Press the tick, or Enter, to open the form filled in. Nothing is saved until you review it there.',
      },
      { tip: 'If what you type matches a bill on Recurring, quick log offers to post that bill instead.' },
      {
        p: 'To say it instead, keep holding the + until it says “I’m listening”, talk, and let go. The microphone button beside the box does the same.',
      },
      { p: 'On a computer, press Q, or choose Quick log from the Add menu.' },
    ],
    related: ['say-it', 'add-expense', 'category-guess', 'log-on-computer'],
  },
  {
    id: 'say-it',
    topic: 'logging',
    title: 'Can I say an expense instead of typing it?',
    summary:
      'Yes. Hold the + button until it says “I’m listening”, say what you spent, and let go. Check the list, then log it.',
    keywords: ['voice', 'talk', 'speak', 'microphone', 'mic', 'smart reading', 'dictate', 'listening'],
    body: [
      {
        steps: [
          'Hold the + button. Keep holding until the words change to “I’m listening”.',
          'Say what you spent. Like “grab 250, kape 180, gcash”. You can say several at once.',
          'Let go. Spendr shows what it heard as a list. Tap one to change it or skip it.',
          'Log them. Nothing is saved until you do. One Undo takes all of them back.',
        ],
      },
      {
        p: 'Changed your mind? Slide your finger away before you let go, and the recording is thrown away. You have 30 seconds each time. It counts down the last 10, and says so if the time runs out.',
      },
      {
        p: 'On a computer, press Q and then the microphone beside the box. It works on your phone too, for when holding is awkward.',
      },
      {
        p: 'Talking needs smart reading, which is off until you turn it on. Spendr asks the first time, and the switch is in Settings › Preferences. You also need to be signed in and online.',
      },
      {
        tip: 'If Spendr isn’t allowed to use the microphone, turn it on for Spendr in your browser’s site settings. On an iPhone, close Spendr and open it again to be asked.',
      },
    ],
    related: ['quick-log', 'log-from-note', 'privacy'],
  },
  {
    id: 'log-from-note',
    topic: 'logging',
    title: 'Can I log expenses I wrote in a note?',
    summary:
      'Yes. Open the note and tap the button at the bottom, like “7 to log”. Check the list and log them all at once.',
    keywords: ['notes', 'list', 'to log', 'several expenses', 'many at once', 'trip', 'smart reading'],
    body: [
      {
        p: 'Write one expense to a line, the way you’d type it in quick log: “jeep 26 cash”, “lunch 145 gcash”. When a note has lines that look like spending, a small button says how many there are to log.',
      },
      {
        steps: [
          'Open the list. Tap the button. The lines are listed with their category, account and amount.',
          'Pick the day. If the note doesn’t give one, choose Today, Yesterday or another day.',
          'Check them. Tap a line to change it or skip it. A line with no amount asks for one.',
          'Log them. They’re saved together, and one Undo takes all of them back.',
        ],
      },
      {
        p: 'Spendr remembers which lines you logged, so it only offers new ones. If one looks like something you already logged, the list says so and leaves it out. Your note’s words never change.',
      },
      {
        p: 'Spendr reads the lines on your device, with no internet. For the ones it can’t work out, you can turn on smart reading in Settings › Preferences.',
      },
      { tip: 'Not a list of expenses? Open the note’s menu and choose Don’t offer to log.' },
    ],
    related: ['say-it', 'quick-log', 'privacy'],
  },
  {
    id: 'review-before-saving',
    topic: 'logging',
    title: 'Why does Spendr ask me to confirm before saving?',
    summary:
      'The review step shows what will be saved before your balances change. Turn on Skip confirmation in Preferences to save straight away.',
    keywords: [
      'confirm',
      'review',
      'skip confirmation',
      'possible duplicate',
      'not enough',
      'warning',
      'save instantly',
    ],
    body: [
      {
        p: 'After you press Review, a sheet shows the transaction as it will be saved: the amount, description, category, account and date. Nothing reaches your ledger until you press Save transaction. The same sheet has Save as template, to reuse it later.',
      },
      {
        p: 'Two warnings can come before it. Possible duplicate means the same amount on the same account is already logged on the day you picked. It names the day, today or a date like Oct 3, so you can tell which one it found. Press Save anyway if it really is a second one.',
      },
      {
        p: 'Not enough in an account means the expense or transfer would take it below zero. Log the missing income first, or press Save anyway to let the balance go negative. Credit cards never ask.',
      },
      {
        tip: 'Rather skip the review? Open Settings › Preferences and turn on Skip confirmation. Review then saves at once, and the two warnings still appear when they apply.',
      },
      { go: '/settings/preferences', label: 'Open Preferences' },
    ],
    related: ['templates', 'add-expense', 'fix-balance'],
  },
  {
    id: 'category-guess',
    topic: 'logging',
    title: 'How does Spendr pick the category?',
    summary:
      'Type a description and Spendr picks a category: From your history if it learned it from you, Suggested if it is only a guess. Tap another tile to change it.',
    keywords: ['auto category', 'suggest', 'suggested', 'guess', 'from your history', 'wrong category', 'learns'],
    body: [
      {
        p: 'When you type a description on Add expense or Add income, Spendr looks for the category you have used for it before, then for well-known places like Jollibee or Grab, or a category’s own name in what you typed. When it finds one, it selects that tile and says why beside Category.',
      },
      {
        p: 'From your history means you have filed that description there before. Suggested means Spendr is guessing from something else, such as a well-known place, so it is worth a glance.',
      },
      {
        p: 'It only fills in a category you haven’t picked yourself: tap any other tile and your choice stays. The more you log, the better its guesses get, and recent entries count the most.',
      },
      {
        tip: 'Filed something under the wrong category? Tap the icon on the left of its row in Transactions to refile it in one tap.',
      },
    ],
    related: ['quick-log', 'edit-transaction', 'manage-categories'],
  },
  {
    id: 'templates',
    topic: 'logging',
    title: 'How do I save a transaction I log often?',
    summary:
      'Turn on Save as template when you confirm it, or add one in Settings › Quick templates. Then pick it from the Templates button on any form.',
    keywords: ['template', 'favourite', 'favorite', 'preset', 'same every day', 'jeep fare', 'shortcut'],
    body: [
      {
        p: 'A template remembers an amount, description, category and account, so your jeep fare or morning coffee takes two taps.',
      },
      {
        steps: [
          'Log the transaction as usual and press Review.',
          'Turn on Save as template.',
          'Press Save transaction.',
        ],
      },
      {
        p: 'Next time, open Add expense, Add income or Transfer and press the Templates button at the top right. Pick one and the form fills in, ready to review.',
      },
      {
        p: 'Your templates also show as chips on Home. Press one, change the amount if you need to, and press Save transaction.',
      },
      {
        p: 'To add, change or remove them, open Settings › Quick templates. Press + for a new one, or tap one to edit it.',
      },
      {
        tip: 'Hold a template to delete it, in Quick templates or on the forms. Undo is on the message for a few seconds.',
      },
      { go: '/settings/templates', label: 'Open Quick templates' },
    ],
    related: ['quick-log', 'review-before-saving', 'add-expense'],
  },
  {
    id: 'divide-expense',
    topic: 'logging',
    title: 'How do I split one purchase across categories?',
    summary:
      'On Add expense, press Split it, or share it with someone, choose By category, and give each part its own category and amount.',
    keywords: ['split', 'divide', 'multiple categories', 'one receipt', 'itemize', 'groceries and household'],
    body: [
      {
        p: 'One receipt can hold groceries and household things. Divide it so each part counts toward its own budget.',
      },
      {
        steps: [
          'On Add expense, type the whole amount.',
          'Press Split it, or share it with someone.',
          'Choose By category.',
          'Pick the first category. It takes whatever is left over.',
          'Press + Add category for each other part, and give it a category and an amount.',
          'Press Done, then review and save.',
        ],
      },
      {
        p: 'It saves as one row per category, on the same date and account. Delete one part and the others go with it.',
      },
      {
        p: 'A purchase can be split or paid in installments, not both. Once it is split, the Installment row on a credit card reads “Installments can’t be split” with a Remove the split button. Pick a term first and the Split it row is hidden instead.',
      },
      { tip: 'Dividing isn’t available when you edit a transaction, so do it when you first log the purchase.' },
    ],
    related: ['split-with-people', 'add-expense', 'budget-page'],
  },
  {
    id: 'split-with-people',
    topic: 'logging',
    title: 'How do I split a bill with friends?',
    summary:
      'Log what you paid, press Split it, or share it with someone, choose With people and add each person. Their shares become debts they owe you.',
    keywords: ['split bill', 'hati', 'kkb', 'share the cost', 'friends', 'owe me', 'group dinner', 'ambagan'],
    body: [
      {
        p: 'You paid for dinner and your friends will pay you back. Log the whole amount from your account, then share it, so Spendr knows what is coming back.',
      },
      {
        steps: [
          'On Add expense, type the whole amount you paid.',
          'Press Split it, or share it with someone.',
          'Choose With people.',
          'Press Add someone for each person and type their name.',
          'Choose how to split it: Evenly, Exact, %, Shares or +/−.',
          'Press Done, then review and save.',
        ],
      },
      {
        p: 'Each person’s share becomes a debt they owe you, on Debts. When they pay you back, record it on their page. The money comes back as a refund on the purchase, so your spending counts only your own share.',
      },
      { tip: 'Tap someone’s picture to leave them out of this split without removing them.' },
      {
        p: 'A purchase paid in installments can’t be split with people. Choose one or the other: on a card, press Remove the split under Installment to switch to a term.',
      },
      { p: 'Sharing a subscription every month? Set the split once on the bill instead.' },
    ],
    related: ['debt-payments', 'shared-subscription', 'divide-expense'],
  },
  {
    id: 'refunds',
    topic: 'logging',
    title: 'How do I record a refund?',
    summary:
      'Open the original purchase and press Refund. The money comes back to an account, and the purchase counts only what you kept.',
    keywords: ['money back', 'return', 'cancelled order', 'reversal', 'shopee', 'lazada', 'rebate'],
    body: [
      { p: 'A refund belongs with the purchase it reverses, so log it from there rather than as income.' },
      {
        steps: [
          'Find the purchase in Transactions and tap it.',
          'Press Refund.',
          'Choose All of it or Half, or type the amount that came back.',
          'Check Coming back to: the account the money returned to.',
          'Press Log refund.',
        ],
      },
      {
        p: 'The purchase stays as it is and shows how much was refunded and what you paid in the end. That category’s spending, and your budget, go down by the refund.',
      },
      {
        tip: 'A purchase can be refunded more than once, as the money comes back. The refund is dated the day you log it.',
      },
    ],
    related: ['edit-transaction', 'split-with-people', 'add-income'],
  },
  {
    id: 'installments',
    topic: 'logging',
    title: 'How do I log an installment on my credit card?',
    summary:
      'Pick the card as the account and choose a term under Installment. The whole price counts as spent the day you buy, and the card bills it monthly.',
    keywords: [
      'installment',
      'hulugan',
      '0% installment',
      'months to pay',
      'straight payment',
      'gadget',
      'payment plan',
    ],
    body: [
      { p: 'Bought a ₱36,000 phone on 12 months? Log it once, as an installment.' },
      {
        steps: [
          'On Add expense, choose the credit card as the Account.',
          'Under Installment, pick the number of months, or Custom for 2 to 60.',
          'Type the monthly amount your bank quotes, interest included.',
          'Set the Purchase date. It can be a day that hasn’t come yet, and the plan then starts on it.',
          'Press Review installment, then confirm the schedule.',
        ],
      },
      {
        p: 'The whole price counts as spent on the purchase date, in that month’s budget, Insights and Wrapped. Paying the card later is a transfer, so nothing is counted twice.',
      },
      {
        p: 'Lists show the plan once, at its full price, with the monthly amount and number of months under it. On the card, each month lands on the statement it falls in, and your available credit drops by the whole plan straight away.',
      },
      {
        p: 'A plan can’t be split by category or with people. If the purchase is split already, press Remove the split beside Installment first.',
      },
      {
        tip: 'To cancel a plan, delete any one of its payments. Spendr deletes the whole plan, and you can put it back from Recently deleted for 30 days.',
      },
    ],
    related: ['credit-card-statements', 'pay-credit-card', 'budget-page'],
  },
  {
    id: 'log-on-computer',
    topic: 'logging',
    title: 'How do I add transactions on a computer?',
    summary:
      'Point at Add at the top, or press E, I, T or Q on any page. Ctrl+K searches everything and runs commands.',
    keywords: ['keyboard shortcuts', 'desktop', 'laptop', 'command palette', 'ctrl k', 'hotkeys'],
    body: [
      {
        p: 'Point at Add in the top bar for its menu: Expense, Income, Transfer and Quick log. Or press E, I, T or Q on any page, as long as you aren’t typing in a field.',
      },
      {
        p: 'The form opens in a panel at the right, over the page you were on. Escape closes it, and you stay where you were.',
      },
      {
        p: 'Press Ctrl+K (⌘K on a Mac), or / when you aren’t typing, to open the search. Type to find transactions, accounts, categories, bills, goals and people, or to jump to a page. It also adds transactions, switches between light and dark, and syncs.',
      },
      { tip: 'In the Add menu, the arrow keys move between items and Enter picks one.' },
    ],
    related: ['use-on-computer', 'transactions-on-computer', 'quick-log'],
  },
]
