/**
 * Help articles for the 'plans' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const PLANS: HelpArticle[] = [
  // ── Goals and debts ─────────────────────────────────────────────────────────
  {
    id: 'create-goal',
    topic: 'plans',
    title: 'How do I save up for something?',
    summary:
      'Open Goals from Home, press +, name what you’re saving for, set the target, and pick the account that holds the money.',
    keywords: ['savings goal', 'ipon', 'emergency fund', 'save for', 'target', 'travel fund'],
    body: [
      {
        p: 'A goal is something you’re saving for, like an emergency fund or a trip. It follows the real balance of the account you save in.',
      },
      {
        steps: [
          'On Home, press Goals, then +.',
          'Type what you’re saving for and pick an icon.',
          'Enter the Target amount.',
          'Under Funded by, pick the account or accounts that hold the money.',
          'Add a Target date if you have one.',
          'Press Create goal.',
        ],
      },
      { shot: 'goals' },
      {
        p: 'With a target date, Goals shows how much to put aside each month to make it, or how much by which day in the last month. Once the balance covers the target, the goal is funded, and the number on Goals on Home tells you so.',
      },
      { tip: 'Cash, e-wallet, bank and savings accounts can fund a goal. Credit cards, loans and investments can’t.' },
      { go: '/goals', label: 'Open Goals' },
    ],
    related: ['goal-funding', 'sweep-leftovers'],
  },
  {
    id: 'wishlist',
    topic: 'plans',
    title: 'How does the wishlist work?',
    summary:
      'Park something you want with its price. On the day you pick, Spendr asks if you still want it: skip it or buy it.',
    keywords: [
      'wishlist',
      'wish',
      'want',
      'cooling off',
      'impulse',
      'buy later',
      'shopee',
      'lazada',
      'link',
      'kept by waiting',
      'gusto',
    ],
    body: [
      {
        p: 'The wishlist is for things you want but haven’t bought yet. Instead of buying on the spot, park it with its price and wait a few days. Often you’ll find you don’t need it.',
      },
      {
        steps: [
          'On Home, press Wishlist, then +.',
          'Type the price, then what you want.',
          'Paste a link if you have one. A Shopee or Lazada share message fills in the name and price too.',
          'Under Ask me again on, keep the day Spendr picked, or choose your own.',
          'Press Add to wishlist.',
        ],
      },
      {
        p: 'The day Spendr picks follows the price: tomorrow for something under ₱1,000, a week away up to ₱10,000, and a month away for anything bigger.',
      },
      {
        p: 'At 9 in the morning on that day, Spendr asks “Still want it?” in the bell, and as a notification when reminders are on. The wish moves to Ready to decide, and Home’s Wishlist shows how many are waiting for an answer.',
      },
      { p: 'Skip: you didn’t need it. Its price counts toward Kept by waiting at the top of the page.' },
      {
        p: 'Buy: Add expense opens with the price and name filled in. The wish is marked bought once you save the expense.',
      },
      {
        tip: 'Tap a wish to see it, open its link, or Buy it before its day. Press Edit there to change it or delete it.',
      },
      { go: '/wishlist', label: 'Open Wishlist' },
    ],
    related: ['create-goal', 'add-expense'],
  },
  {
    id: 'goal-funding',
    topic: 'plans',
    title: 'How are goals funded?',
    summary:
      'From your real balances. When goals share an account, the one higher in the funding order fills first and the rest share what’s left.',
    keywords: ['funding order', 'priority', 'unassigned', 'shared account', 'archive goal', 'progress', 'top up'],
    body: [
      {
        p: 'Goals follow your real balances, so there is never anything to top up. Put money into the account and the goal moves forward. Spend from it and the goal moves back.',
      },
      {
        p: 'When goals share an account, they take from it in order. The top goal fills to its target first, the next takes what is left, and so on. Money no goal has claimed shows as Unassigned.',
      },
      {
        steps: [
          'Open Goals.',
          'Press the reorder button beside In funding order.',
          'Drag the goals into the order you want them filled.',
        ],
      },
      {
        p: 'Archive a goal you’ve put on hold and its share goes to the goals below it. Deleting a goal never moves any money: a goal only watches your balance.',
      },
      {
        tip: 'Want a goal to move faster? Transfer money into its account, or use Keep it on the Budget page to move a month’s leftover there.',
      },
    ],
    related: ['create-goal', 'sweep-leftovers', 'transfer-money'],
  },
  {
    id: 'track-debts',
    topic: 'plans',
    title: 'How do I keep track of money someone owes me?',
    summary:
      'Open Debts from Home and press +. Say who, how much, and whether you owe them or they owe you. Each person keeps one running balance.',
    keywords: ['utang', 'owe', 'lent', 'borrowed', 'pautang', 'friend owes me', 'iou'],
    body: [
      { p: 'Debts keeps track of money between you and other people: what friends owe you, and what you owe them.' },
      {
        p: 'The top says where you stand with everyone, like “You owe overall”. Each person’s row says what the debt is for and when it’s due, or how many there are when you have more than one with them.',
      },
      {
        steps: [
          'On Home, press Debts, then +.',
          'Type the Amount.',
          'Choose I owe or Owed to me.',
          'Fill in Who, and a Due date or Note if you like.',
          'Press Add debt.',
        ],
      },
      { shot: 'debts' },
      {
        p: 'Everything with the same person adds up to one balance, shown on their card under People. The tabs at the top show All, I owe and Owed to me.',
      },
      { p: 'Splitting a purchase with people adds their shares here for you.' },
      {
        tip: 'Debts count in your net worth: what you’re owed adds, and what you owe takes off. Turn off Count debts in net worth in Settings › Preferences to leave them out.',
      },
      { go: '/debts', label: 'Open Debts' },
    ],
    related: ['debt-payments', 'split-with-people', 'net-worth'],
  },
  {
    id: 'debt-payments',
    topic: 'plans',
    title: 'How do I record that someone paid me back?',
    summary:
      'Open the person on Debts and press Record a payment, or Pay them back if you owe. Pay all or part, through the account the money moves in.',
    keywords: ['paid back', 'settle', 'repay', 'bayad utang', 'collect', 'partial payment'],
    body: [
      {
        steps: [
          'Open Debts and tap the person.',
          'Press Record a payment if they owe you, or Pay them back if you owe them.',
          'Keep the full amount, or change it for a part payment.',
          'Choose the account it’s Landing in, or Paying from.',
          'Press the Record or Pay button.',
        ],
      },
      {
        p: 'The payment clears their oldest entries first. Pay more than the balance and the extra carries forward as credit for next time.',
      },
      {
        p: 'It’s logged in your transactions too. Money back for a split purchase is a refund on that purchase, so your spending counts only your share. Other money in is filed under Debt Collection, and money you pay out under Debt Payment.',
      },
      {
        tip: 'Press Undo on the message to take it back. Once you’re square with someone, they read All square, Archive hides them, and new activity brings them back.',
      },
    ],
    related: ['track-debts', 'split-with-people', 'refunds'],
  },
]
