/**
 * Smart reading's switch, and the words that go with it.
 *
 * Off until somebody turns it on. While it is off nothing is sent anywhere
 * and logging from a note still works, on what the phone can read by itself
 * (features/logging/lib/quickParse.ts).
 *
 * It is called smart reading on screen, since it reads questions as well now;
 * the code and the column keep the name it was built under.
 *
 * The choice is the person's rather than the device's: one row in meta,
 * synced through user_preferences.smart_logging (043) like the other
 * preferences, so turning it off on the phone turns it off on the laptop.
 * Before 043 has run it stays on the device that chose.
 *
 * SENDS is the promise, said in the same words everywhere it is made: in
 * Preferences, and in the question asked the first time something needs it.
 * The long version is in features/settings/lib/policy.ts. Change what is sent
 * (lib/smart/askSmart.ts, supabase/functions/spendr-ai) and both change too.
 */

/** The meta key: true, false, or no row for never asked. */
export const SMART_LOGGING_KEY = 'smartLogging'

/** The choice as another device sent it, or null for anything that is not one. */
export function readSmartChoice(v: unknown): { on: boolean; at: string } | null {
  const { on, at } = (v ?? {}) as { on?: unknown; at?: unknown }
  return typeof on === 'boolean' && typeof at === 'string' && !Number.isNaN(Date.parse(at)) ? { on, at } : null
}

export const SMART_DOES =
  'Turns lines in a note, or what you say, into expenses for you to check, and reads the questions Ask Spendr can’t work out by itself.'

export const SMART_SENDS =
  'Those lines, that question, or a recording of up to 30 seconds go to Cloudflare to be read, with the names of your categories, accounts and tags. Spendr doesn’t keep them, and your balances and transactions are never sent.'
