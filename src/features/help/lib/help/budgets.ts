/**
 * Help articles for the 'budgets' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const BUDGETS: HelpArticle[] = [
  // ── Budgets and categories ──────────────────────────────────────────────────
  {
    id: 'budget-page',
    topic: 'budgets',
    title: 'How do I see how my budget is going?',
    summary:
      'Press Budget on Home for this month: what’s left, what you can spend a day, and each category against its limit.',
    keywords: ['remaining', 'per day', 'over budget', 'category spending', 'how much left', 'budget page'],
    body: [
      {
        p: 'Budget is the first of the round buttons on Home. Once a category has a limit, its page shows how much of this month’s budget you’ve used.',
      },
      {
        p: 'The top shows what you’ve spent against your limits, then Remaining, Days left and A day: what you can spend each day and still stay within it. By category lists each one, fullest first, with what’s left or how far over it is. A category turns amber at 80% of its limit and red once it is over. A limit that’s there for a bill, like rent, doesn’t turn amber: it says Paid in full.',
      },
      {
        p: 'If your money is tighter than your budget, a line under those figures says what your money allows a day until payday. It’s the same figure as Left to spend on Home.',
      },
      { shot: 'budget' },
      {
        p: 'Press a category for its own page: what it spent this month, a chart over time with what you usually spend, and every transaction filed under it.',
      },
      {
        p: 'Without a limit lists categories you spent in that have no limit. Spending counts this month’s expenses up to today, less refunds, with an installment counted in full in the month you bought it.',
      },
      { tip: 'On a computer, Budget is in the sidebar, and you can step back through earlier months.' },
      { go: '/budget', label: 'Open Budget' },
    ],
    related: ['set-budget', 'budget-alerts', 'tags-and-trips'],
  },
  {
    id: 'budget-alerts',
    topic: 'budgets',
    title: 'When does Spendr warn me about a budget?',
    summary:
      'When a category reaches 80% of its limit, and again when it goes over. The alerts show in the bell, and briefly on screen.',
    keywords: ['budget alert', 'warning', '80%', 'over budget', 'limit reached', 'notification'],
    body: [
      {
        p: 'Spendr watches every category that has a limit. When a purchase takes one to 80%, the bell gets “Food budget 80% used” with what’s left. If it goes past the limit, you get “Over your Food budget” with how much over.',
      },
      {
        p: 'A purchase that jumps straight past the limit gives one alert, not two. Press an alert to open your Budget page.',
      },
      {
        p: 'When several categories cross a line at once, say after an import or a sync from another device, they arrive as one message, like “Food and Transport are near their limits” or “3 budgets need a look”. Each still has its own alert in the bell.',
      },
      { p: 'Only spending categories have a limit, so only they send alerts.' },
      {
        tip: 'Budget alerts stay inside Spendr. They show in the bell, and as a message if Spendr is open, but aren’t sent to your phone while it’s closed.',
      },
    ],
    related: ['set-budget', 'budget-page', 'notifications'],
  },
  {
    id: 'tags-and-trips',
    topic: 'budgets',
    title: 'How do I keep track of what a trip cost?',
    summary:
      'Tag its expenses: type # in Description, like #baguio. Give the tag its dates and a budget, and Spendr tags what you log on those days for you.',
    keywords: [
      'tag',
      'tags',
      'hashtag',
      'trip',
      'travel',
      'vacation',
      'event',
      'group expenses',
      'label',
      'one-off',
      'party',
      'wedding',
    ],
    body: [
      {
        p: 'A category says what an expense was. A tag says what it was for. Food in Baguio is still Food, and also #baguio, so you can see what the whole trip cost.',
      },
      {
        steps: [
          'Add an expense, and press the # inside Description.',
          'Type a name, or pick one you’ve used.',
          'Press Review, then save it as you always do.',
        ],
      },
      {
        p: 'It works in quick log, in a note and by voice too: “taho 60 cash #baguio”, or say “hashtag Baguio”.',
      },
      {
        p: 'An expense can have more than one tag. It counts in each tag’s total, and once in what you spent. Money in can be tagged too, and it lowers the total, like when friends pay you back. Transfers can’t be tagged.',
      },
      {
        p: 'To tag things you already logged, hold a row in Transactions, pick the others and press Tag. On a computer, tick the rows and press Tag at the top of the table.',
      },
      {
        p: 'For a trip, open Budget and look under Trips. Give it a name, its dates and a budget. What you log on those days starts with its tag, and you can take it off before you save. Its page shows what’s left, what that is a day, and where the money went. With Reminders on, your phone tells you what’s left at 9 each night of the trip. Add past ones lists what you spent on those days without the tag.',
      },
      {
        p: 'A trip stays out of your monthly limits, so one weekend away doesn’t turn Food red. It still counts in what you spent. To count it in your limits, open the trip, press Edit and turn off Leave out of monthly limits. A tag with no dates and no budget always counts in them.',
      },
      {
        p: 'To see a tag again, search # and its name in Transactions, or switch Insights from Categories to Tags.',
      },
      { tip: 'Deleting a tag never deletes an expense. It only takes the word off them.' },
      { go: '/budget', label: 'Open Budget' },
    ],
    related: ['budget-page', 'manage-categories', 'edit-transaction'],
  },
  {
    id: 'rollover',
    topic: 'budgets',
    title: 'Can unspent budget carry over to next month?',
    summary:
      'Yes. Turn on Carry budgets over in Preferences for every spending category, or press the carry button beside one category’s limit: unspent is added to next month.',
    keywords: [
      'rollover',
      'carry over',
      'carry budgets over',
      'roll over',
      'leftover',
      'unused budget',
      'sinking fund',
    ],
    body: [
      {
        p: 'Normally each month starts fresh. Let a category carry over and its leftovers build up instead, which suits things you don’t buy every month, like clothes or car upkeep.',
      },
      {
        p: 'To carry every spending category, open Settings › Preferences and turn on Carry budgets over. It starts carrying from this month.',
      },
      { p: 'To carry one category, or to leave one out:' },
      {
        steps: [
          'Open Settings › Budget limits.',
          'Make sure the category has a limit saved.',
          'Press the looping arrows beside it, to carry it or to stop carrying it.',
          'Press Save changes.',
        ],
      },
      {
        p: 'Each category can be set its own way, whatever the Carry budgets over switch says. One you switch on or off here stays that way.',
      },
      {
        p: 'It carries both ways: what you didn’t spend is added to next month’s limit, and what you went over by is taken off it. The Budget page shows the amount carried on that category.',
      },
      {
        p: 'Changing a limit counts from this month on. Months already gone keep the limit they had, so what you carried in stays the same.',
      },
      {
        p: 'Carrying starts from the month you turn it on, so the first amount arrives next month. Only spending categories carry: an income category has no limit.',
      },
      {
        tip: 'A category whose leftover was carried into this month is left out of the offer to move leftovers into a goal, so the same money is never counted twice.',
      },
    ],
    related: ['set-budget', 'sweep-leftovers', 'budget-page'],
  },
  {
    id: 'sweep-leftovers',
    topic: 'budgets',
    title: 'Can I move what’s left of my budget into a goal?',
    summary:
      'When you come in under budget, the Budget page offers to move last month’s leftover into a goal. Press Keep it, pick the goal, and move it.',
    keywords: ['leftover', 'unspent', 'save the rest', 'sweep', 'keep it', 'ipon'],
    body: [
      {
        p: 'If last month’s budgeted categories came in under their limits, the Budget page says “You did not spend ₱… last month”. Left alone, that money quietly becomes this month’s spending. Moving it into a goal puts it somewhere it counts.',
      },
      {
        steps: [
          'Open the Budget page and press Keep it.',
          'Pick the goal to move it to.',
          'Check Moving from: the account the money is in now.',
          'Press Move.',
        ],
      },
      {
        p: 'Spendr records a transfer of the whole leftover from that account to the goal’s account, and the goal’s progress goes up. Once it is moved, the offer goes away, so the same money is never offered twice. To take it back, delete that transfer.',
      },
      { p: 'A category that carries over isn’t in the offer when its leftover was already carried into this month.' },
      {
        tip: 'This needs a goal with an account attached. Not ready to decide? Press Dismiss and the offer shrinks to one line, with Keep it, so you can come back to it. Once the money is moved, nothing is left to keep.',
      },
    ],
    related: ['create-goal', 'rollover', 'budget-page'],
  },
  {
    id: 'manage-categories',
    topic: 'budgets',
    title: 'How do I add, change or delete categories?',
    summary:
      'Open Settings › Categories to add your own or pick presets, change a name, icon or colour, and choose where a deleted category’s entries go.',
    keywords: ['new category', 'rename category', 'icon', 'colour', 'delete category', 'presets', 'income categories'],
    body: [
      { p: 'Open Settings › Categories. Expense and Income categories each have their own tab.' },
      {
        p: 'Press Add category to make one: give it a Name, an Icon, a colour and, for an Expense category, a Monthly limit if you like. Income categories have no limit. Or press Browse presets and tap the ones you want.',
      },
      {
        p: 'Tap a category to edit it. Renaming it moves every transaction filed under it to the new name, and renames it on your bills, templates and debts too. Drag the handles to change the order categories appear in when you log.',
      },
      {
        p: 'To delete one, open it and press Delete. If anything uses it, Spendr says how many transactions, bills, templates and debts do, and asks which category to move them to. Press Move and delete and they all move, then the category goes.',
      },
      {
        tip: 'Nothing is left behind under the old name: a bill keeps posting under the renamed or replacement category, and so do your templates.',
      },
      { go: '/settings/categories', label: 'Open Categories' },
    ],
    related: ['set-budget', 'category-guess', 'edit-transaction'],
  },
]
