/**
 * Help articles for the 'insights' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const INSIGHTS: HelpArticle[] = [
  // ── Ask Spendr ──────────────────────────────────────────────────────────────
  {
    id: 'ask-spendr',
    topic: 'insights',
    title: 'What can I ask Spendr?',
    summary:
      'Ask what you can spend, where your money went, or if you can afford something. It answers from your own entries, and can set things up for you.',
    keywords: [
      'ask',
      'assistant',
      'chat',
      'question',
      'ai',
      'afford',
      'can i buy',
      'realistic budget',
      'plan a trip',
      'advice',
    ],
    body: [
      {
        p: 'On your phone, press Ask in the row of round buttons on Home. On a computer, Ask Spendr is in the sidebar and opens beside the page you’re on. Type your question, or press the microphone and say it. What you said is written in the box first, so you can fix a word before you send it.',
      },
      {
        p: 'You can ask in English, Tagalog or both. Like “what can I spend today?”, “can I afford new shoes, 3,300?”, “where did my salary go?”, “is my budget realistic?” or “baguio this weekend, 6k”.',
      },
      {
        p: 'Some answers come with a button, like setting up a trip, changing a budget limit, adding to your wishlist or logging what you said. Nothing changes until you press it, and you can undo it there.',
      },
      {
        p: 'The figures are worked out on your device from what you logged. Most questions never leave it. If Spendr can’t work out what a question means, it offers to turn on smart reading, which sends the question to be read, but not your balances or transactions.',
      },
      {
        p: 'For advice, like “how do I pay off my card sooner?”, it asks you to turn on advice first. That sends the question with only the totals it needs, such as what you usually spend and what you owe on cards. You see the figures the answer leans on, and can ask a follow-up like “why?”.',
      },
      {
        p: 'It won’t pick stocks or crypto, decide on a loan for you, or answer tax, legal or medical questions. For a loan, it can show what the payments would leave you each month.',
      },
      {
        p: 'Smart reading has a limit of 50 uses a day, shared by questions, notes and voice. Advice usually takes two. If it runs out, Spendr still answers the questions it can work out by itself.',
      },
      {
        tip: 'The conversation is only there while Spendr is open. It isn’t saved or synced.',
      },
      { go: '/ask', label: 'Ask Spendr' },
    ],
    related: ['safe-to-spend', 'tags-and-trips', 'privacy'],
  },
  // ── Insights and Wrapped ────────────────────────────────────────────────────
  {
    id: 'insights-overview',
    topic: 'insights',
    title: 'What does Insights show?',
    summary:
      'Where your money went in the period you pick: what you spent against last time, income and what you kept, by category, and pages to explore.',
    keywords: ['reports', 'charts', 'analytics', 'summary', 'month review', 'overview', 'stats'],
    body: [
      {
        p: 'Open Insights from the bar at the bottom and choose a period at the top: 7D, 1M, 3M, 6M or All. On 1M, the arrows step back through earlier months.',
      },
      {
        p: 'The ring shows what you spent by category, and how it compares with the week or month before. Tap a slice for its amount. Income and Net show what came in and how much of it you kept. Tap any category for its own page.',
      },
      { shot: 'insights' },
      {
        p: 'Highlights are quick facts about the period. Explore opens Trend, Top expenses, By account, Net worth and Next 30 days, and the last finished month’s Wrapped sits at the foot.',
      },
      { p: 'On a computer, Insights has tabs for Overview, Spending, Trend, Net worth and Forecast.' },
      { tip: 'On 1M, a month still running is compared with the same days of last month, so the comparison is fair.' },
      { go: '/insights', label: 'Open Insights' },
    ],
    related: ['spending-breakdown', 'trend-chart', 'forecast'],
  },
  {
    id: 'spending-breakdown',
    topic: 'insights',
    title: 'How do I see where my money went?',
    summary:
      'Insights splits spending by category, lists your biggest expenses and which accounts paid. On a computer, the cash flow chart shows it all at once.',
    keywords: [
      'where did my money go',
      'top expenses',
      'biggest',
      'by account',
      'cash flow',
      'breakdown',
      'why over',
      'overspent',
    ],
    body: [
      {
        p: 'On Insights, the ring splits your spending by category. Tap a category for its page, with everything filed under it and what you usually spend there.',
      },
      {
        p: 'Top expenses lists every expense in the period, biggest first. By account shows which accounts the money came out of.',
      },
      {
        p: 'When a month went over your limits, or well over your usual, Top expenses starts with why: the categories that did it, and what was different in each, like one big day or more purchases than usual. On a computer it’s on the Spending tab. Usual is the average of the three full months before it.',
      },
      { shot: 'desktop-insights' },
      {
        p: 'On a computer, the Overview tab has a Cash flow chart: where money came from on one side, and where it went on the other. Click a band or a name to see the transactions in it, switch between Categories and Accounts, or save the chart as a picture.',
      },
      {
        tip: 'An installment purchase counts in full in the month you bought it, so a big gadget shows up once, where you’ll recognise it.',
      },
    ],
    related: ['insights-overview', 'budget-page', 'find-transaction'],
  },
  {
    id: 'trend-chart',
    topic: 'insights',
    title: 'How do I use the Trend chart?',
    summary:
      'Trend draws your expenses, income and net flow over time. Turn lines on together to compare them, and pick the chart’s look in Trend settings.',
    keywords: ['graph', 'over time', 'line chart', 'compare months', 'net flow', 'bars'],
    body: [
      {
        p: 'Open Insights and press Trend under Explore, or press the Income or Net card. Choose the lines to show: Expenses, Income and Net flow, alone or together.',
      },
      {
        p: 'On 7D and 1M it compares with the period before, and shows your average day, biggest day, no-spend days and busiest weekday. Longer periods go month by month.',
      },
      {
        steps: [
          'Press the sliders button at the top for Trend settings.',
          'Choose Line, Area or Bars.',
          'Choose which lines show to begin with.',
          'Under One point per, pick Auto, Day, Week or Month.',
          'Turn on Curved line, Dots or Average if you like.',
        ],
      },
      { tip: 'Trend settings follow you to your other devices.' },
      { go: '/insights/trend', label: 'Open Trend' },
    ],
    related: ['insights-overview', 'spending-breakdown', 'net-worth'],
  },
  {
    id: 'net-worth',
    topic: 'insights',
    title: 'How is my net worth worked out?',
    summary:
      'What you have, less what you owe: cash, banks and investments, less card balances and loans, with debts between you and people counted too.',
    keywords: ['total', 'assets', 'liabilities', 'how much do i have', 'wealth', 'net worth chart'],
    body: [
      {
        p: 'Net worth adds up what you have (Spending, Savings, Investments and money owed to you) and takes off what you owe: credit cards, loans and money you owe people.',
      },
      {
        p: 'It’s on Home, on Accounts, and on its own page in Insights, with how it changed over time and a month-by-month table. Transfers between your own accounts don’t change it.',
      },
      { shot: 'networth' },
      {
        p: 'Investments count at the last value you saved, and accounts in other currencies are converted at today’s rate.',
      },
      {
        tip: 'In Settings › Preferences, Count debts in net worth leaves debts with people out. With more than one currency, Net worth chooses Combined or Separate.',
      },
      { go: '/insights/net-worth', label: 'Open Net worth' },
    ],
    related: ['hide-balances', 'investments', 'other-currency'],
  },
  {
    id: 'forecast',
    topic: 'insights',
    title: 'How does the forecast work?',
    summary:
      'It plays the next 30 days forward from today’s balances: bills, loan payments and your usual spending go out, and pay comes in.',
    keywords: ['projection', 'run out', 'payday', 'floor', 'predict', 'next 30 days', 'cash flow'],
    body: [
      {
        p: 'Open Insights › Next 30 days, or Forecast on Home. Spendr starts from your cash and bank balances, less what your cards owe, and plays the days forward.',
      },
      {
        p: 'Bills and income on Recurring, loan payments and debts you owe by a date land on their days, and your usual week of spending is spread over the rest. It also finds pay in what you’ve logged, like a salary that comes on the 15th and 30th.',
      },
      { shot: 'forecast' },
      {
        p: 'The page leads with Left to spend, the same figure as Home, and shows what it adds up from. The line under it shows your tightest day, and warns if money could run out or drop below your floor. Coming up lists what lands, by date.',
      },
      {
        steps: [
          'Press the sliders button for Forecast settings.',
          'Under Pay, choose Recurring, History or Both.',
          'Under Everyday spending, choose Usual, Cautious, or Set to type your own amount a day.',
          'Under Balance, choose whether savings count, and set a Floor: the least you want to keep.',
        ],
      },
      { tip: 'If a payment it found isn’t really pay, open it under Found in your history and press This isn’t pay.' },
      { go: '/insights/forecast', label: 'Open Forecast' },
    ],
    related: ['safe-to-spend', 'add-payday', 'notifications'],
  },
  {
    // Its first name, kept: links to the article already use it.
    id: 'safe-to-spend',
    topic: 'insights',
    title: 'What does Left to spend mean?',
    summary:
      'What is still yours until your next payday, after the bills due before it and what your cards already owe. Cash and card purchases both come off it.',
    keywords: [
      'safe to spend',
      'how much can i spend',
      'how much do i have left',
      'a day',
      'before payday',
      'spending money',
      'allowance',
      'petsa de peligro',
    ],
    body: [
      {
        p: 'Left to spend is on Home. It’s one number until your next payday, with what that comes to a day under it.',
      },
      {
        p: 'It starts from the money in the accounts you spend from: cash, e-wallets, and banks set to spending. Then it takes off the bills, loan payments and debts due before payday, and what each credit card owes. What’s left is yours to spend. Savings and investments are left alone.',
      },
      {
        p: 'A card purchase comes off the day you buy it, so paying the card later doesn’t change the number. Marking a bill as paid doesn’t either: it was already taken off. Pay isn’t counted until it lands.',
      },
      {
        p: 'Press it to see what it adds up from, or to plan this payday: how much of a card to pay, and what to save.',
      },
      {
        p: 'With no payday to count to, it looks at the next 2 weeks. If more is due than you have, it says how much you’re short by.',
      },
      {
        tip: 'Does your salary go to a bank that counts as savings? The list says so. Press Count it, or open the account, press Edit and choose Spending.',
      },
      {
        tip: 'A floor in Forecast settings is kept out of the number too, unless your savings already cover it.',
      },
    ],
    related: ['plan-payday', 'forecast', 'add-payday', 'add-bill'],
  },
  {
    id: 'plan-payday',
    topic: 'insights',
    title: 'How do I plan a payday?',
    summary:
      'Press Left to spend on Home, then Plan this payday. Check what comes off your pay before the next one, and press Use this plan.',
    keywords: [
      'salary',
      'sahod',
      'sweldo',
      'plan',
      'set aside',
      'half of the card',
      'pay card in two paydays',
      'minimum payment',
      'envelope',
      'budget my salary',
    ],
    body: [
      {
        p: 'When your pay comes in, Spendr offers to plan it, once, and the offer stays in the bell. You can also open it any time from Left to spend.',
      },
      {
        p: 'Every line is already filled in: your bills until the next payday, your credit cards, savings, and what’s left to spend. If it looks right, press Use this plan. The next payday starts from the one before.',
      },
      {
        steps: [
          'Press a card to choose All of it, Half now, half next payday, Only the minimum, or Another amount.',
          'Press Savings to say how much of this pay you want to put away.',
          'Press Add another line for anything else, like groceries or money for family.',
          'Press the date if your next payday is another day.',
        ],
      },
      {
        p: 'Half now, half next payday still pays the bill by its due date. When the due date comes before your next payday it can’t, and the row says so.',
      },
      {
        p: 'Name a line after a category and what you spend there comes off the line first, so it isn’t counted twice.',
      },
      {
        tip: 'A plan doesn’t move money or log anything. It only decides what Left to spend says. Move the savings and pay the card yourself, and log it as you always do.',
      },
      { go: '/?plan=payday', label: 'Plan this payday' },
    ],
    related: ['safe-to-spend', 'add-payday', 'pay-credit-card'],
  },
  {
    id: 'wrapped',
    topic: 'insights',
    title: 'What is Wrapped?',
    summary:
      'A story of last month, ready on the 1st: what you spent and kept, where it went, your busiest day and your money personality.',
    keywords: ['recap', 'monthly review', 'story', 'share', 'money personality', 'month in review'],
    body: [
      {
        p: 'On the 1st, once a month has something logged in it, Spendr makes a full-screen story of it, and the bell says “Your August Wrapped is ready”. For the first three days of the month it’s a card on Home. After that, find it at the foot of Insights, or as the Wrapped tile on Insights on a computer.',
      },
      {
        p: 'Tap the right side for the next slide and the left to go back, or swipe. Hold to pause, and drag down to close.',
      },
      { shot: 'wrapped-summary' },
      {
        p: 'Press the share button in the corner of any slide. The summary comes in four looks to swipe between: Colour, Dark, Light and Lights out. Turn on Hide amounts to share the story without a single figure.',
      },
      {
        tip: 'To see an earlier month, open Insights on 1M, step back with the arrows, and press the Wrapped row at the foot.',
      },
    ],
    related: ['insights-overview', 'achievements', 'year-wrapped'],
  },
  {
    id: 'year-wrapped',
    topic: 'insights',
    title: 'What is the yearly Wrapped and the game plan?',
    summary:
      'From December 26, a story of your year, ending with a plan for the next one: up to three moves worked out from your own numbers.',
    keywords: ['year in review', 'annual', 'yearly', 'game plan', 'resolutions', 'new year', 'personality'],
    body: [
      {
        p: 'It opens on December 26, once the year has something logged in it. The first time you open Home after that, a pop-up says so: press Watch it, or Later. It’s a card on Home until January 14, and all year it’s a row at the foot of Insights.',
      },
      {
        p: 'Until the year ends it says “So far” at the top and counts everything up to the moment you open it. Averages, your lightest month and the plan leave December out until it’s over. On January 1 it has the whole year, and the bell says “Your 2026 Wrapped is ready” in place of December’s. December’s own story is still there too.',
      },
      {
        p: 'It shows what you spent and kept, your biggest month, your top categories, your biggest buy and go-to place, the days you logged, your budgets and net worth across the year, your badges, and one of fourteen year personalities. If something else about your year stands out, like a new favorite place or a longer run of logging, one more line says so.',
      },
      {
        p: 'Near the end comes your game plan: up to three moves picked from your year, like a limit on a category that grew, or putting a little aside for your heaviest month. Each says why, in your own figures.',
      },
      {
        p: 'From January 1, press Use this plan, switch off any move you don’t want, and Spendr sets up the rest: a budget for the category, or a goal for the money to put aside. Each monthly Wrapped of the new year then ends with how the plan is going.',
      },
      {
        p: 'It ends on three cards to share: your year, your money personality and your top categories. Swipe to pick one, then press Share this card. Hide amounts turns the amount into a share of what came in.',
      },
      {
        p: 'It plays with music, a track for each part of the year. It starts on your first tap; the speaker button at the top turns it off, and Spendr remembers.',
      },
      {
        tip: 'Change the plan’s budget or goal any time where they live, in Budget and Goals. The plan only remembers which moves you took.',
      },
    ],
    related: ['wrapped', 'insights-overview'],
  },
  {
    id: 'achievements',
    topic: 'insights',
    title: 'How do achievements and streaks work?',
    summary:
      'Milestones climb as you go, badges mark big moments, and challenges are short goals you take on. Streaks count days logged and days without spending.',
    keywords: ['badges', 'streak', 'challenges', 'milestones', 'no-spend', 'rewards'],
    body: [
      { p: 'Open Settings and press the Achievements card at the top. On a computer, Achievements is in the sidebar.' },
      {
        p: 'Two streaks lead the page. Logging streak counts days in a row with anything logged, and No-spend streak counts days in a row without an expense.',
      },
      {
        p: 'Milestones are levels that keep climbing, like First entry or a 7-day streak. Badges are 15 one-off moments, like paying off a debt you owe (Debt cleared), being paid back in full (All squared) or splitting a bill. Milestones starts with the three you’re closest to; press one to see every level. Badges lists how to earn each one you don’t have yet.',
      },
      { shot: 'achievements' },
      {
        p: 'Challenges are short goals you choose, like a no-spend weekend or keeping a category under a cap for a week. Picked for you suggests up to two from your own spending, like a cap on a category that’s over its limit. Press Take it on to start one. Up to three can run at a time.',
      },
      {
        tip: 'A day counts once the next one is over, so there is time to log yesterday. A quiet day counts toward the no-spend streak if you opened Spendr that day or the next.',
      },
      { go: '/achievements', label: 'Open Achievements' },
    ],
    related: ['wrapped', 'daily-check-in'],
  },
]
