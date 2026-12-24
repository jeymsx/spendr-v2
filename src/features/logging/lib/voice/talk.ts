/**
 * Talking to quick log, step by step (hooks/useVoice.ts moves through them).
 *
 *   typing      the box, as it always was
 *   holding     the + is still held, and it is not listening yet
 *   asking      turn on smart reading?
 *   starting    waiting for the microphone, and for a yes to it the first time
 *   listening   recording
 *   reading     being read into words
 *   heard       "Got it", and the words
 *   list        the list to log them from
 *
 * `full` is that the time ran out, so there may have been more to say.
 */
export type Talk =
  | { at: 'typing'; trouble?: string; full?: true }
  | { at: 'holding' }
  | { at: 'asking' }
  | { at: 'starting'; by: By; prompt: boolean }
  | { at: 'listening'; by: By; away: boolean }
  | { at: 'reading' }
  | { at: 'heard'; words: string; full?: true }
  | { at: 'list'; words: string }

/** Held down, or tapped once to start and once to stop. */
export type By = 'hold' | 'tap'

/** The finger on the +, from when it opened quick log. The + keeps it true (app/phone/Navbar.tsx). */
export interface Hold {
  down: boolean
  /** When it lifted, by performance.now(). */
  upAt: number
  /** Where it went down, for telling when it slides away. */
  fromX: number
  fromY: number
  /** The middle of the +, where the microphone goes. */
  x: number
  y: number
}

/** After quick log opens, how much longer the + is held before it listens. */
export const TALK_MS = 530
/** Further than a thumb shifts while somebody talks. */
export const AWAY_PX = 90
/** Long enough to read what was heard, before the list takes its place. */
export const HEARD_MS = 950
/** And that the time ran out, as well. */
export const FULL_MS = 2400
/** The last of the time there is, counted out loud. */
export const COUNT_FROM = 10

/** The click a phone sends after a finger lifts, which belongs to the +, not to what has opened over it. */
export const trailsHold = (h: Hold | null, now = performance.now()) => !!h && (h.down || now - h.upAt < 400)

export const isAway = (h: Hold, x: number, y: number) => Math.hypot(x - h.fromX, y - h.fromY) > AWAY_PX

export const SILENT = 'I didn’t hear anything. Try again, or type it.'
export const LEFT = 'That stopped when you left Spendr. Try again, or type it.'
/** It stopped listening by itself, which nobody talking would have noticed. */
export const FULL = 'That’s 60 seconds'
export const LOST = 'The microphone stopped. Try again, or type it.'

/** What the screen says at each step: the big line, and the one under it. */
export function wordsFor(talk: Talk, left: number): [string, string] {
  switch (talk.at) {
    case 'holding':
      return ['What do you want to log?', 'Keep holding to talk']
    case 'starting':
      return talk.prompt
        ? ['Allow the microphone', 'So you can say it instead']
        : ['What do you want to log?', talk.by === 'hold' ? 'Keep holding to talk' : '']
    case 'listening': {
      if (talk.away) return ['Let go to cancel', '']
      const done = talk.by === 'hold' ? 'Let go when you’re done' : 'Tap when you’re done'
      return ['I’m listening', left <= COUNT_FROM ? `${left} second${left === 1 ? '' : 's'} left` : done]
    }
    case 'reading':
      return ['Reading that', '']
    case 'heard':
      return [talk.full ? FULL : 'Got it', talk.words]
    case 'list':
      return ['Got it', talk.words]
    default:
      return ['What do you want to log?', '']
  }
}
