import { useSyncExternalStore } from 'react'

import { holdUpdateWhile } from '@/shared/lib/holdUpdate'

import type { Undo } from './act'
import type { Answer } from './answer'
import type { Intent } from './intent'

/**
 * The conversation with Ask Spendr.
 *
 * Kept for as long as the app is open and no longer: it is still there after
 * a look at another page, on the phone and in the computer's pane, and it is
 * never written down or synced. A question about money is not a record.
 */

/** Something in an answer that was done: the way back, and what was ticked. */
export interface Done {
  undo: Undo | null
  /** For a card with ticks, the ones that went through. */
  kept?: string[]
  /** What the card says instead, once done. */
  said?: string
}

export interface Mine {
  id: number
  who: 'me'
  text: string
}
export interface Spendrs {
  id: number
  who: 'spendr'
  intent: Intent | null
  answer: Answer
  /** By the offer's id; a card that is done as one thing is under 'card'. */
  done: Partial<Record<string, Done>>
}
export type Message = Mine | Spendrs

export interface Talk {
  said: Message[]
  /** A question is being worked out. */
  thinking: boolean
}

let talk: Talk = { said: [], thinking: false }
let nth = 0
let lastAt = 0
const listeners = new Set<() => void>()
const set = (next: Talk) => {
  talk = next
  lastAt = Date.now()
  for (const l of listeners) l()
}

/** A new version would clear it, so it waits while the conversation is still a fresh one. */
const FRESH_MS = 30 * 60 * 1000
holdUpdateWhile(() => talk.thinking || (talk.said.length > 0 && Date.now() - lastAt < FRESH_MS))

export const readTalk = (): Talk => talk
export const useTalk = (): Talk =>
  useSyncExternalStore(
    fn => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    readTalk,
    readTalk,
  )

export function sayMine(text: string) {
  set({ said: [...talk.said, { id: ++nth, who: 'me', text }], thinking: true })
}

export function sayBack(answer: Answer, intent: Intent | null) {
  set({ said: [...talk.said, { id: ++nth, who: 'spendr', answer, intent, done: {} }], thinking: false })
}

export function setDone(id: number, key: string, done: Done | null) {
  set({
    ...talk,
    said: talk.said.map(m => {
      if (m.id !== id || m.who !== 'spendr') return m
      const { [key]: _was, ...rest } = m.done
      return { ...m, done: done ? { ...rest, [key]: done } : rest }
    }),
  })
}

/** An answer that a better one is about to take the place of, and the question it was to. */
export function takeBack(id: number) {
  const at = talk.said.findIndex(m => m.id === id)
  if (at < 0) return
  const from = talk.said[at - 1]?.who === 'me' ? at - 1 : at
  set({ ...talk, said: [...talk.said.slice(0, from), ...talk.said.slice(at + 1)] })
}

export const clearTalk = () => set({ said: [], thinking: false })

/** What the last answer was to, for a question that leans on it. */
export function lastIntent(said: readonly Message[] = talk.said): Intent | null {
  const last = [...said].reverse().find(m => m.who === 'spendr')
  return last?.who === 'spendr' ? last.intent : null
}
