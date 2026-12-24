/**
 * Help articles for the 'settings' topic. Part of features/help/lib/help.ts: the shape of an
 * article and how one is written are documented there. Imports nothing, so
 * the website can read it (the one import below is a type, gone once built).
 */
import type { HelpArticle } from '@/features/help/lib/help'

export const SETTINGS: HelpArticle[] = [
  // ── Settings and security ───────────────────────────────────────────────────
  {
    id: 'notifications',
    topic: 'settings',
    title: 'What shows up in notifications?',
    summary:
      'The bell on Home collects due dates, budget alerts, forecast warnings, backup reminders, new badges and your monthly Wrapped, by day.',
    keywords: ['bell', 'alerts', 'due dates', 'unread', 'red dot', 'inbox'],
    body: [
      {
        p: 'Press the bell at the top of Home to see your notifications, newest first and grouped by day. Badges and milestones earned on the same day share one line. On a computer the bell opens a panel with the latest ones, and See all opens the full list.',
      },
      { p: 'While you are still setting up, the Getting started list is pinned at the top of them, above the news.' },
      {
        p: 'Spendr works them out on your device from what you have logged, so they appear even without an account. Press one to go straight to what it is about.',
      },
      {
        p: 'Credit cards and loans: three days before the due date, on the day, and the day after if the statement is still unpaid. A card needs its due day set for these.',
      },
      { p: 'Bills: on the day they are due, and the day after if you have not posted them yet.' },
      { p: 'Paydays: when your pay comes in, once, with a way to plan it.' },
      { p: 'Your week: a short look at the one that just ended, on Monday morning.' },
      { p: 'Budgets: when a category reaches 80% of its limit, and again when it goes over.' },
      { p: 'The forecast: once a month, if money could run short or drop below your floor in the next 30 days.' },
      { p: 'Backups: when your last backup file is two weeks old, once you have logged at least 10 entries.' },
      {
        p: 'And the good news: new badges, milestones, challenges won, “Your August Wrapped is ready” on the 1st, and what changed after Spendr updates. An investment whose value is more than 45 days old asks to be updated, too.',
      },
      {
        tip: 'These live inside Spendr. To have due dates and bills reach your phone while Spendr is closed, turn on Reminders.',
      },
      { go: '/notifications', label: 'Open notifications' },
    ],
    related: ['reminders', 'weekly-summary', 'budget-alerts', 'backup-restore'],
  },
  {
    id: 'weekly-summary',
    topic: 'settings',
    title: 'What is the weekly summary?',
    summary:
      'On Monday morning the bell has a short look at the week that just ended: what you spent next to a usual week, and what made the difference.',
    keywords: ['week', 'weekly', 'monday', 'summary', 'usual week', 'try this week', 'recap'],
    body: [
      {
        p: 'It compares your everyday spending from Monday to Sunday with a usual week of yours, and names the one or two categories that made the difference. An ordinary week just says so.',
      },
      {
        p: 'A usual week is the average of up to eight weeks before it. When there are enough of them, the most and the least expensive are left out, so one big purchase does not change it. It needs three full weeks of entries to start.',
      },
      {
        p: 'Bills, installments and trips kept out of your limits are not part of the comparison. They are listed under the figure instead.',
      },
      {
        p: 'When something you buy often came to more than usual, it may suggest one thing to try, such as keeping it within a usual week. Press Try it and the next summary says how it went, or Not this week to leave that category alone for a month.',
      },
      {
        p: 'If your pay comes in that Monday, the summary waits a day.',
      },
      {
        tip: 'To turn it off, open Settings › Reminders and switch off Weekly summary. That is set on each device.',
      },
      { go: '/notifications', label: 'Open notifications' },
    ],
    related: ['notifications', 'reminders'],
  },
  {
    id: 'reminders',
    topic: 'settings',
    title: 'How do I get reminders when Spendr is closed?',
    summary:
      'Turn on Reminders to get a notification on your phone before card, loan and bill due dates. It needs you signed in with Google.',
    keywords: [
      'push notifications',
      'notify me',
      'trip',
      'due date reminder',
      'alarm',
      'remind me',
      'phone notification',
    ],
    body: [
      {
        p: 'Reminders put a notification on your phone before card payments and bills are due, even when Spendr is closed. A server sends them, so they need you signed in with Google.',
      },
      {
        steps: [
          'Open Settings › Reminders.',
          'Turn on Remind me.',
          'Allow notifications when your phone asks.',
          'Press Send a test to check one arrives.',
        ],
      },
      {
        p: 'Cards and loans are reminded three days before and on the due day, and bills and recurring transfers on the day, all at 9:00 AM. You also get one on the 1st when your Wrapped is ready. During a trip with a budget, one says what’s left of it at 9:00 PM each night, in place of the daily check-in.',
      },
      {
        p: 'Remind me is set on each device, so turn it on on every phone that should get them. Budget alerts, forecast warnings and backup reminders stay in the bell inside Spendr.',
      },
      {
        tip: 'On an iPhone, reminders need iOS 16.4 or later, with Spendr opened from your Home Screen rather than a Safari tab.',
      },
      { p: 'On a computer, Reminders is in Settings, under This device.' },
      { go: '/settings', label: 'Open Settings' },
    ],
    related: ['reminders-not-arriving', 'daily-check-in', 'install-home-screen'],
  },
  {
    id: 'reminders-not-arriving',
    topic: 'settings',
    title: 'Why aren’t my reminders arriving?',
    summary:
      'Check that you are signed in, that Spendr is opened from your Home Screen on an iPhone, and that notifications are allowed for Spendr.',
    keywords: ['not working', 'no notification', 'troubleshoot', 'push', 'blocked', 'iphone'],
    body: [
      {
        p: 'Open Settings › Reminders. If something is in the way, a line under the switches says what it is and what to do.',
      },
      { p: 'Sign in to get them: reminders need an account. Sign in from Settings › Cloud sync.' },
      {
        p: 'Add Spendr to your Home Screen first: on an iPhone, only the Home Screen app can show notifications. In Safari, tap Share, then Add to Home Screen. Open Spendr from the new icon and come back to Reminders.',
      },
      { p: 'Needs iOS 16.4 or later: update your iPhone in its Settings, under General, Software Update.' },
      {
        p: 'Notifications are off for Spendr: on an iPhone, turn them on in Settings, then Notifications, then Spendr. On Android or a computer, allow them in your browser’s site settings.',
      },
      {
        p: 'If Remind me is on and nothing comes, press Send a test. If the test arrives, your reminders will too. They come at 9:00 AM, and only for cards and loans with a due day, and bills on Recurring.',
      },
      {
        tip: 'Your devices keep the list of upcoming reminders up to date. After changing a due date or adding a bill, open Spendr once while online so the change reaches the server.',
      },
    ],
    related: ['reminders', 'install-home-screen', 'cloud-sync'],
  },
  {
    id: 'daily-check-in',
    topic: 'settings',
    title: 'What is the daily check-in?',
    summary: 'A nudge at a time you choose to log what you spent. It skips any day you have already logged something.',
    keywords: ['nudge', 'daily reminder', 'habit', 'log every day', 'evening reminder', 'anything to log today'],
    body: [
      {
        p: 'The daily check-in is a notification that asks “Anything to log today?” at a time you pick. Press it and the quick log opens, ready to type.',
      },
      { steps: ['Open Settings › Reminders.', 'Turn on Daily check-in.', 'Pick a Check-in time.'] },
      {
        p: 'It starts at 8:00 PM and can be any quarter hour. Once anything dated today is logged, on any of your devices, that day’s check-in is skipped.',
      },
      {
        tip: 'The check-in and its time follow you to your other devices. Remind me, which lets a device show notifications at all, is set on each one.',
      },
    ],
    related: ['reminders', 'quick-log', 'achievements'],
  },
  {
    id: 'app-lock',
    topic: 'settings',
    title: 'How do I lock Spendr with Face ID or a PIN?',
    summary:
      'Turn on App lock and Spendr asks for Face ID, your fingerprint or Windows Hello when you open it, with a six-digit PIN as a backup.',
    keywords: ['face id', 'fingerprint', 'touch id', 'passcode', 'security', 'biometrics', 'windows hello'],
    body: [
      {
        p: 'App lock keeps Spendr closed to anyone holding your phone. It uses what your device already unlocks with: Face ID on an iPhone, your fingerprint on Android, Touch ID on a Mac, or Windows Hello on a Windows computer.',
      },
      {
        steps: [
          'Open Settings › App lock.',
          'Turn on App lock.',
          'Press Continue and confirm with Face ID.',
          'Choose a six-digit backup PIN, then enter it again.',
        ],
      },
      {
        p: 'Under Lock after, choose Immediately, 1 min or 5 min: how long Spendr can be away before it asks again. Either way, Spendr is hidden in the app switcher.',
      },
      {
        p: 'Turning the lock off, or changing or removing the PIN, asks for Face ID first, so nobody borrowing your phone can leave themselves a way in.',
      },
      {
        tip: 'A lock on the screen, not encryption. It keeps Spendr closed to anyone holding your phone, but doesn’t encrypt what’s saved on it.',
      },
      { p: 'On a computer, App lock is under Security, at the foot of Settings › Preferences.' },
      { go: '/settings/app-lock', label: 'Open App lock' },
    ],
    related: ['forgot-pin', 'privacy'],
  },
  {
    id: 'forgot-pin',
    topic: 'settings',
    title: 'What if Face ID doesn’t work or I forget my PIN?',
    summary:
      'Use your backup PIN on the lock screen. If you forget that too, sign in again with Google to turn the lock off.',
    keywords: ['locked out', 'forgot pin', 'face id not working', 'cannot open', 'reset lock'],
    body: [
      {
        p: 'On the lock screen, press Use PIN and enter your six-digit backup PIN. After five wrong tries, Spendr makes you wait before the next one, a little longer each time.',
      },
      {
        p: 'Forgot the PIN as well? Press Forgot? Sign in again (on the PIN pad it reads Forgot your PIN? Sign in again). Signing in with the same Google account turns the lock off, and you can turn it back on in Settings › App lock.',
      },
      {
        tip: 'Signing in again only works if you were signed in when you turned the lock on. If you weren’t, the PIN is the only way back in, so keep it somewhere safe.',
      },
    ],
    related: ['app-lock', 'cloud-sync'],
  },
  {
    id: 'other-currency',
    topic: 'settings',
    title: 'Can I keep an account in dollars or another currency?',
    summary:
      'Yes. Give the account its own currency and Spendr keeps it in that currency, converting to your main one at the day’s rate.',
    keywords: ['usd', 'dollar account', 'foreign currency', 'exchange rate', 'forex', 'remittance', 'yen'],
    body: [
      {
        p: 'Your main currency is the one everything adds up in. Any account except a credit card can have a currency of its own, set under Currency when you add it. Its balance and transactions stay in that currency, and totals like net worth convert it to your main one.',
      },
      {
        p: 'Rates are mid-market rates, downloaded once a day while you are online. Once you hold an account in another currency, Settings › Exchange rates shows the rates and a converter for what something abroad costs you.',
      },
      {
        p: 'Moving money between accounts in different currencies asks what actually arrived, so both balances are right.',
      },
      {
        p: 'With more than one currency, Settings › Preferences › Net worth chooses Combined, one figure at today’s rate, or Separate, one line per currency with nothing converted.',
      },
      {
        tip: 'Your bank will give you slightly less than the mid-market rate when you actually convert, so treat converted figures as estimates.',
      },
    ],
    related: ['profile', 'transfer-money', 'net-worth'],
  },
  {
    id: 'appearance',
    topic: 'settings',
    title: 'How do I change how Spendr looks?',
    summary:
      'Pick light or dark, the Vivid or Clean style, an accent colour, and whether Spendr animates, in Settings › Preferences.',
    keywords: ['dark mode', 'light mode', 'theme', 'color', 'accent', 'lights out', 'reduce motion', 'animations'],
    body: [
      { p: 'Open Settings › Preferences. Under Appearance:' },
      { p: 'Light or Dark switches the theme.' },
      {
        p: 'Vivid washes the app in your accent colour. Clean is flat and neutral, and in dark mode it becomes Lights out, with a true black background.',
      },
      {
        p: 'Accent colour has eight to choose from: Azure (the default), Cosmos, Blush, Sage, Lagoon, Amber, Ember and Honey. Each shows the app wearing it before you pick.',
      },
      {
        p: 'Reduce motion turns off Spendr’s animations: sheets appear instead of sliding, and charts are drawn already drawn. If Reduce Motion is on in your phone’s own settings, Spendr follows it.',
      },
      {
        tip: 'On a computer, the menu under your initial at the top right switches between light and dark in one click.',
      },
      { go: '/settings/preferences', label: 'Open Preferences' },
    ],
    related: ['use-on-computer', 'profile'],
  },
  {
    id: 'profile',
    topic: 'settings',
    title: 'How do I change my name or main currency?',
    summary:
      'Tap your name at the top of Settings to change what Spendr calls you and the currency your totals add up in.',
    keywords: ['display name', 'nickname', 'rename me', 'main currency', 'peso', 'php'],
    body: [
      {
        steps: ['Open Settings.', 'Tap your name at the top.', 'Change Display name or Currency.', 'Press Save.'],
      },
      {
        p: 'Your main currency is the mark on every figure that isn’t tied to a particular account. Changing it does not convert anything you have already recorded.',
      },
      {
        tip: 'Holding money in another currency? Give that account its own currency instead, so it converts properly.',
      },
      { go: '/settings/profile', label: 'Edit profile' },
    ],
    related: ['other-currency', 'appearance'],
  },
  {
    id: 'privacy',
    topic: 'settings',
    title: 'What does Spendr do with my data?',
    summary:
      'It stays on your device unless you sign in to sync, or turn on smart reading or advice. No analytics, no ads, no tracking, and no connection to your bank.',
    keywords: ['privacy policy', 'safe', 'secure', 'data', 'tracking', 'terms', 'delete my data'],
    body: [
      {
        p: 'What you enter is stored on your device. Spendr collects no analytics, does no usage tracking and shows no ads. It never connects to your bank, and never asks for a bank password.',
      },
      {
        p: 'A few features reach out, and only when you use them. Cloud sync keeps a copy of your data in Spendr’s database so it can reach your other devices, and no other user can read it. Reminders store a short note for each one, such as a card’s due date and amount. Exchange rates are downloaded only if you hold an account in another currency, and the request carries nothing but your main currency’s code.',
      },
      {
        p: 'Smart reading is off until you turn it on. When you log from a note or by voice, or ask Ask Spendr something it can’t work out by itself, it sends the lines, the recording or the question to Cloudflare to be read, with the names of your categories, accounts and tags. Spendr doesn’t keep them, and smart reading never sends your balances or transactions.',
      },
      {
        p: 'Advice in Ask Spendr has its own switch, and is off until you turn it on too. It sends your question with only the totals it needs, like what you usually spend on food. Your entries are never sent, and your goals go without their names.',
      },
      {
        p: 'If Spendr ever crashes, a short description of the error stays on your device. It is only sent if you include it in a bug report.',
      },
      {
        p: 'A bug report or idea you send goes to the person who makes Spendr with your name, the app version and your device. None of your money is included.',
      },
      {
        p: 'To erase everything on this device, use Settings › Backup and restore › Reset app. To delete your account and its cloud copy too, use Settings › Cloud sync › Delete my account.',
      },
      {
        tip: 'The full privacy policy and terms of use are under Privacy & terms, at the foot of Settings. On a computer, it is Settings › Privacy & terms.',
      },
    ],
    related: ['app-lock', 'cloud-sync', 'reset-app'],
  },
  {
    id: 'whats-new',
    topic: 'settings',
    title: 'Where do I see what’s new in Spendr?',
    summary:
      'After an update, What’s new opens once with the changes. Every release is listed under What’s new at the foot of Settings.',
    keywords: ['changelog', 'update', 'version', 'release notes', 'new features'],
    body: [
      {
        p: 'When Spendr updates, a sheet opens once to say what changed. Press Got it to close it. The same news sits in your notifications.',
      },
      {
        p: 'To read it again, or any earlier release, scroll to the foot of Settings and press What’s new, beside the version number. On a computer, it is Settings › What’s new.',
      },
      { go: '/settings/changelog', label: 'Open What’s new' },
    ],
    related: ['notifications', 'install-home-screen'],
  },
  {
    id: 'report-a-bug',
    topic: 'settings',
    title: 'How do I report a bug or suggest an idea?',
    summary: 'Settings › Report a bug sends it straight to the person who makes Spendr, from inside the app.',
    keywords: [
      'bug',
      'problem',
      'broken',
      'not working',
      'feedback',
      'idea',
      'suggestion',
      'feature request',
      'contact',
      'support',
    ],
    body: [
      {
        steps: [
          'Open Settings.',
          'Press Report a bug, under Help & about.',
          'Choose Bug, Idea or Other, and write what happened or what you would like.',
          'Press Send.',
        ],
      },
      {
        p: 'It goes with your name, the app version and your device, so the answer can reach you and the problem can be found. None of your money is included.',
      },
      {
        p: 'If Spendr noticed errors on your device, a bug report can include them too. Leave Include the error log on to send them, or turn it off.',
      },
      { tip: 'You need to be signed in to send from the app. Signed out, the same report opens as an email instead.' },
    ],
    related: ['privacy', 'whats-new'],
  },
]
