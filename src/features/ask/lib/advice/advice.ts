/**
 * Advice: Ask Spendr putting your totals into words.
 *
 * ── Who does what ──
 *
 *   the phone   works out every figure (facts.ts), and checks that no other
 *               figure is in what comes back (reply.ts)
 *   the AI      says which totals a question needs, and then what they mean
 *
 * ── What is sent ──
 *
 * The question, and only the totals it needs: "Food, usually ₱7,500 a month".
 * Never an entry, never the accounts one by one, and a goal goes as "goal 1"
 * with what is left to go. With a single card, what is owed on cards is what is
 * owed on that one, and the policy says so. It is a promise of its own, so it has a switch of
 * its own, off until it is turned on, and kept on this device alone: another
 * phone asks again.
 *
 * ADVICE_SENDS says so wherever it is asked, and the long version is in
 * features/settings/lib/policy.ts. Change what facts.ts sends and both change.
 */

/** The meta key: true, false, or no row for never asked. Not synced, and not in a backup. */
export const ADVICE_KEY = 'askAdvice'

export const ADVICE_DOES =
  'Answers questions like “How do I pay off my card sooner?” from your own numbers, and offers the next step. Nothing changes until you tap it.'

export const ADVICE_SENDS =
  'Your question and only the totals it needs, like “Food, usually ₱7,500 a month” or what you owe on cards, go to Cloudflare’s AI. Your entries are never sent, your goals go without their names, and Spendr doesn’t keep any of it. This turns smart reading on too, which sends the names of your categories, accounts and tags.'

/** The totals there are to ask for. The server's own list has the same names (supabase/functions/spendr-ai). */
export const LOOKS = ['left', 'income', 'spending', 'bills', 'cards', 'goals', 'limits', 'debts'] as const
export type Look = (typeof LOOKS)[number]

/** What most questions need, for one that did not say. */
export const USUAL_LOOKS: Look[] = ['left', 'income', 'spending', 'bills']

const WANTS =
  /\b(advice|advise|payo|tips?|should i|what if|how (can|do|should|would) i|help me|what (would|do) you (think|suggest)|suggest|recommend|prioriti[sz]e|which (one )?first|worth it|better (to|if)|plan|paano|pano|dapat|mas (okay|maganda))\b/

/** Whether a question nobody here could answer sounds like it wants advice. `text` is lower case. */
export const wantsAdvice = (text: string): boolean => WANTS.test(text)
