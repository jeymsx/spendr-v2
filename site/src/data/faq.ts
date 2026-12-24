import { APP_HOST } from '../config'
import { banks, holdings } from './app'

/**
 * The questions people ask first. Every answer is something the app does
 * today; the policy text and the changelog are where each one comes from.
 * `a` is HTML, for the occasional link.
 */
export const FAQ: { q: string; a: string }[] = [
  {
    q: 'Is Spendr free?',
    a: 'Yes. There’s nothing to buy, no subscription and no ads.',
  },
  {
    q: 'Do I need an account?',
    a: 'No. Spendr works on your phone from the first tap, with nothing to sign up for. Sign in with Google only if you want your phone and your computer to stay in step.',
  },
  {
    q: 'Is it on the App Store or Google Play?',
    a: `No. Spendr is a web app: open <strong>${APP_HOST}</strong> and add it to your home screen, and it opens full screen like any other app, even offline. <a href="/install">Here’s how</a>.`,
  },
  {
    q: 'Does it connect to my bank?',
    a: `No, and it never asks for a bank login. You log what you spend, and quick log and templates make that quick. It knows ${banks.length} banks and e-wallets and ${holdings.length} kinds of investments and loans by name, but it isn’t affiliated with any of them.`,
  },
  {
    q: 'Where is my data kept?',
    a: 'On your device. If you turn on sync, a copy is kept in a database that no other user can read, so it can reach your other devices. If you turn on smart reading, the note lines, short recording or question you give it are sent to Cloudflare to be read. If you turn on advice, your question goes with only the totals it needs. The <a href="/privacy">privacy policy</a> lists everything the app ever contacts.',
  },
  {
    q: 'Does it use AI?',
    a: 'Only if you turn it on. Ask Spendr works out most answers on your device. Smart reading adds AI for voice, for messy notes and for questions it can’t work out alone. Advice sends your question with only the totals it needs, like what you usually spend on food. Each is off until you say yes, needs you to be signed in, and counts toward 50 uses a day. Your transactions are never sent.',
  },
  {
    q: 'Does it work offline?',
    a: 'Yes. Everything is stored on your phone, so logging, budgets and Insights work without a connection. Only syncing, reminders, exchange rates, smart reading and advice need one.',
  },
  {
    q: 'Can I use it on my computer?',
    a: 'Yes. On a wide screen it spreads out into a desktop app, with a sidebar and a key for every kind of entry. Sign in on both to keep them in sync.',
  },
  {
    q: 'Can I get my data out?',
    a: 'Any time: export to CSV, get one spreadsheet of everything, back up everything as one file you can restore, or download a monthly PDF report.',
  },
  {
    q: 'Can I delete my account?',
    a: 'Yes, from inside the app: Settings › Cloud sync › Delete my account. It removes your account and everything synced to it, and clears the device too.',
  },
  {
    q: 'Does it handle other currencies?',
    a: 'Yes. Give an account its own currency and Spendr converts it at daily rates, or shows each currency on a line of its own.',
  },
  {
    q: 'Who makes Spendr?',
    a: 'James Sablay. Questions and ideas are welcome: send one from Settings › Report a bug in the app, or write to <a href="mailto:jamesandgen111@gmail.com">jamesandgen111@gmail.com</a>.',
  },
]
