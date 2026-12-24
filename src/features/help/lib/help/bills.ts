/**
 * Help articles for the 'bills' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const BILLS: HelpArticle[] = [
  // ── Bills and recurring ─────────────────────────────────────────────────────
  {
    id: 'post-bill',
    topic: 'bills',
    title: 'How do I mark a bill as paid?',
    summary:
      'Open the bill on Recurring, press Post now, check it and swipe to post. It logs the expense and moves the bill to its next date.',
    keywords: ['pay bill', 'post', 'paid', 'mark paid', 'overdue bill', 'mark received'],
    body: [
      {
        p: 'Spendr never pays or posts a bill by itself. Once you’ve paid it, post it so the expense is logged and the bill moves on.',
      },
      {
        steps: [
          'On Home, press Recurring.',
          'Tap the bill.',
          'Press Post now.',
          'Check the amount, category and account.',
          'Swipe to post bill.',
        ],
      },
      {
        p: 'The expense is dated today, and the next due date moves forward one period. A bill due on the 31st keeps that day: in a shorter month it moves to the last day of it, then goes back to the 31st. Got it wrong? Press Undo on the message that follows and everything goes back.',
      },
      { p: 'For income, the same button reads Mark received, and you swipe to mark it received.' },
      { p: 'A paused bill can’t be posted. There is no Post now while it is paused, so press Resume first.' },
      { tip: 'On a computer, a bill that is due has a Post now button right in the Recurring list.' },
    ],
    related: ['add-bill', 'edit-recurring', 'reminders'],
  },
  {
    id: 'add-payday',
    topic: 'bills',
    title: 'How do I add my payday?',
    summary:
      'Add your pay to Recurring as Income, with how often it comes. The forecast and Left to spend then count to it, and you mark it received each payday.',
    keywords: ['salary', 'sahod', 'sweldo', 'payday', '15th and 30th', 'kinsenas', 'income schedule'],
    body: [
      {
        p: 'Left to spend counts the days to your next pay, and the forecast adds it in, so tell Spendr when it comes.',
      },
      {
        steps: [
          'Open Recurring from Home, press +, and choose Income.',
          'Type the amount and a Name, like Salary.',
          'Pick a Category and the Account it lands in.',
          'Choose the Frequency. Twice a month asks which two days: the 15th and the last day, or your own, like the 10th and 25th.',
          'Set the Next payday and press Add income.',
        ],
      },
      {
        p: 'Each payday, open it on Recurring and press Mark received, which logs the income. Pay that’s late isn’t counted until you do.',
      },
      {
        tip: 'Haven’t added it? The forecast also looks for pay in what you’ve logged. Forecast settings chooses whether it counts pay on Recurring, pay found in your history, or both.',
      },
      { go: '/recurring/new?type=income', label: 'Add your payday' },
    ],
    related: ['forecast', 'safe-to-spend', 'add-income'],
  },
  {
    id: 'recurring-transfer',
    topic: 'bills',
    title: 'How do I move money to savings every payday?',
    summary:
      'Add it to Recurring as a Transfer, from one account to another, on the days it should happen. Spendr reminds you on the day, and one tap after a check moves it.',
    keywords: [
      'recurring transfer',
      'auto save',
      'move money',
      'savings every payday',
      'ipon',
      'pay yourself first',
      'scheduled transfer',
    ],
    body: [
      {
        p: 'Set aside the same amount each payday, like 10,000 from your payroll account to your savings? Make it a recurring transfer.',
      },
      {
        steps: [
          'Open Recurring from Home, press +, and choose Transfer.',
          'Type the amount.',
          'Pick the account it leaves From and the account it goes To.',
          'Choose the Frequency and the Next transfer date. Twice a month asks which two days, like the 15th and the last day.',
          'Press Add transfer.',
        ],
      },
      {
        p: 'A name is optional: left empty, it is called after where the money goes, like To BPI savings.',
      },
      {
        p: 'On the day, Spendr reminds you at 9:00 AM, and Recurring shows it under To move. Press Review and move, check the amount, and press Move. The transfer is logged and the next date moves on. Moving less this time? Change the amount first; the plan keeps its own.',
      },
      {
        p: 'Several on the same day come as one reminder, with Move all under them. Not this time? Press Skip this time, and only the date moves on.',
      },
      {
        tip: 'A transfer is not a bill or income. It stays out of your bills a month, your spending and the forecast, since the money is still yours.',
      },
      { go: '/recurring/new?type=transfer', label: 'Add a transfer' },
    ],
    related: ['transfer-money', 'add-payday', 'reminders'],
  },
  {
    id: 'spotted-bills',
    topic: 'bills',
    title: 'What are the bills Spendr spotted?',
    summary:
      'Recurring lists payments in your history that come back every month, below your own bills under Spotted in your history. Add one in a tap, or press Not a bill.',
    keywords: ['suggested bills', 'spotted', 'detected', 'found subscriptions', 'auto detect'],
    body: [
      {
        p: 'Spendr reads the last six months of your spending for payments that come back every month: the same description, a similar amount, around the same day. Three or more of them make a suggestion.',
      },
      {
        p: 'They show at the bottom of Recurring, below your own bills, under Spotted in your history, with the usual amount and day, like “Monthly, around the 20th”.',
      },
      {
        p: 'Press Add bill to open the form already filled in, then check it and press Add bill again. Press Not a bill and it won’t be suggested again. Undo is on the message if you change your mind.',
      },
      { tip: 'Suggestions show on the phone, and only for payments that come monthly.' },
    ],
    related: ['add-bill', 'post-bill'],
  },
  {
    id: 'shared-subscription',
    topic: 'bills',
    title: 'How do I split a subscription with people?',
    summary:
      'On the bill, press Share it with someone and set each person’s share. Every time the bill posts, their shares become debts they owe you.',
    keywords: ['shared netflix', 'family plan', 'split subscription', 'spotify family', 'share bill', 'ambagan'],
    body: [
      { p: 'Paying for a family plan that others chip in on? Set the split once, on the bill.' },
      {
        steps: [
          'Open the bill and press Edit, or start a new bill.',
          'With the amount filled in, press Share it with someone.',
          'Press Add someone for each person and type their name.',
          'Choose how to split it: Evenly, Exact, %, Shares or +/−.',
          'Save the bill.',
        ],
      },
      {
        p: 'Each time you post the bill, everyone’s share goes on Debts as money they owe you, with the bill’s name as the note. Undo the post and those debts go too, unless someone has already paid toward one.',
      },
      { tip: 'Only bills can be shared. Income can’t.' },
    ],
    related: ['split-with-people', 'debt-payments', 'post-bill'],
  },
  {
    id: 'bills-calendar',
    topic: 'bills',
    title: 'What does the calendar on Recurring show?',
    summary:
      'Every bill, payday and transfer on the day it’s due, by its logo. The figure is what’s left to pay this month, and it follows the month you’re looking at.',
    keywords: ['calendar', 'bills this month', 'left to pay', 'due dates', 'next month', 'logo', 'tick', 'green check'],
    body: [
      {
        p: 'Each logo is something due that day, card statements and loan payments too. A green tick means it was paid, a red badge means it’s late, and a number means more than one thing falls on that day.',
      },
      {
        steps: [
          'Press a day to see only what falls on it. Press it again for the whole month.',
          'Use the arrows for another month. Ahead, you see what’s due; behind, what you paid.',
          'Press Now to come back to this month.',
        ],
      },
      {
        p: 'The figure counts bills only. Card statements stay out of it because they hold bills already counted, and paydays and transfers aren’t spending.',
      },
      { tip: 'On a computer, the calendar is beside the list.' },
      { go: '/recurring', label: 'Open Recurring' },
    ],
    related: ['add-bill', 'post-bill', 'edit-recurring'],
  },
  {
    id: 'edit-recurring',
    topic: 'bills',
    title: 'How do I change, pause or stop a bill?',
    summary:
      'Open it on Recurring. Edit changes it, Pause stops it for now, and Delete bill removes it while keeping what you already posted.',
    keywords: ['edit bill', 'pause', 'cancel subscription', 'stop bill', 'delete recurring', 'resume'],
    body: [
      { p: 'Open Recurring from Home and tap the bill.' },
      {
        p: 'Press Edit to change its amount, name, category, account, frequency or next date, then press Save changes.',
      },
      {
        p: 'Press Pause when it stops for a while. A paused bill leaves Upcoming, your monthly total, reminders and the forecast, and can’t be posted, until you press Resume. In Edit, the Active switch does the same.',
      },
      {
        p: 'Press Delete bill at the foot of its page (in the ⋯ menu on a computer), then confirm. Charges you already posted stay in your transactions: only the schedule goes.',
      },
      {
        tip: 'A bill’s page also shows its billing history and, for one that isn’t monthly, what it costs you a month.',
      },
    ],
    related: ['add-bill', 'post-bill', 'spotted-bills'],
  },
]
