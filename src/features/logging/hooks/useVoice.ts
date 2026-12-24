import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { askToHear, smartTrouble } from '@/features/logging/lib/smart/askSmart'
import { canRecord, LONGEST_MS, micAllowed, micTrouble, openMic } from '@/features/logging/lib/voice/mic'
import { FULL_MS, HEARD_MS, isAway, LEFT, LOST, SILENT, TALK_MS } from '@/features/logging/lib/voice/talk'
import { isSilent, toBase64, toWav } from '@/features/logging/lib/voice/wav'

import type { SmartLogging } from './useSmartLogging'
import type { Mic } from '@/features/logging/lib/voice/mic'
import type { By, Hold, Talk } from '@/features/logging/lib/voice/talk'

/** The server gives up at 20 seconds. This is for one that never answers. */
const PATIENCE_MS = 45_000

export interface VoiceOptions {
  /** The finger still on the +; null when quick log was opened some other way. */
  hold: Hold | null
  smart: SmartLogging
  /** Back to the box, for typing. */
  onType: () => void
  /** The words that were said. False when there is nothing in them to log, which goes back to typing. */
  onHeard: (words: string) => boolean
}

export interface Voice {
  talk: Talk
  /** Whole seconds left to talk. */
  left: number
  /** This phone can record, and there is a server to read it. */
  possible: boolean
  /** How loud it is now, 0 to 1. */
  level: () => number
  /** The microphone beside the box: start listening, asking first if it has to. */
  tap: () => void
  /** Smart reading was just turned on: carry on. */
  carryOn: () => void
  /** What was said is all of it: read it. */
  done: () => void
  /** Stop, throw away whatever there is, and go back to typing. */
  cancel: () => void
  /** The same, with quick log on its way out. */
  hush: () => void
}

/**
 * Saying it instead of typing it.
 *
 * The microphone is on only in `listening`. Every way out of there - letting
 * go, sliding away, Cancel, closing quick log, a call, another app - stops it
 * first and decides what to do with the recording second. Only letting go (or
 * tapping, or running out of time) sends it; the rest throw it away.
 *
 * Each attempt has a number. Whatever comes back late - a microphone allowed
 * after the finger has gone, an answer after Cancel - finds that the number
 * has moved on, and is dropped.
 */
export function useVoice({ hold, smart, onType, onHeard }: VoiceOptions): Voice {
  const possible = smart.possible && canRecord()
  // Somebody who said Not now is not asked again by holding a moment too long. The microphone still asks.
  const holding = !!hold && possible && (smart.on || !smart.answered)

  const [talk, setTalk] = useState<Talk>(() => (holding ? { at: 'holding' } : { at: 'typing' }))
  const [left, setLeft] = useState(LONGEST_MS / 1000)
  const now = useRef(talk)
  const attempt = useRef(0)
  const mic = useRef<Mic | null>(null)
  const sending = useRef<AbortController | null>(null)
  const allowed = useRef<PermissionState | 'unknown'>('unknown')

  const latest = useRef({ onType, onHeard })
  useLayoutEffect(() => {
    latest.current = { onType, onHeard }
  })

  const go = useCallback((next: Talk) => {
    now.current = next
    setTalk(next)
  }, [])

  const hush = useCallback(() => {
    attempt.current++
    mic.current?.cancel()
    mic.current = null
    sending.current?.abort()
    sending.current = null
  }, [])

  const type = useCallback(
    (trouble?: string, full = false) => {
      hush()
      go({ at: 'typing', ...(trouble ? { trouble } : {}), ...(full ? { full } : {}) })
      latest.current.onType()
    },
    [hush, go],
  )

  const start = useCallback(
    async (by: By) => {
      hush()
      if (navigator.onLine === false) {
        type(`${smartTrouble('offline')}. Type it for now.`)
        return
      }
      const mine = attempt.current
      go({ at: 'starting', by, prompt: allowed.current === 'prompt' })
      let opened: Mic
      try {
        opened = await openMic(() => type(LOST))
      } catch (e) {
        if (mine === attempt.current) type(micTrouble(e))
        return
      }
      allowed.current = 'granted'
      if (mine !== attempt.current) {
        opened.cancel()
        return
      }
      if (document.visibilityState === 'hidden') {
        opened.cancel()
        type(LEFT)
        return
      }
      mic.current = opened
      setLeft(Math.ceil(LONGEST_MS / 1000))
      // The finger that was holding may have gone to tap Allow.
      go({ at: 'listening', by: hold?.down ? by : 'tap', away: false })
      try {
        navigator.vibrate?.(10)
      } catch {
        /* unsupported, or denied */
      }
    },
    [hold, hush, go, type],
  )

  const done = useCallback(
    async (full = false) => {
      const recording = mic.current
      if (!recording) return
      mic.current = null
      const mine = attempt.current
      go({ at: 'reading' })
      let samples: Float32Array
      try {
        samples = await recording.finish()
      } catch (e) {
        console.error('[useVoice] could not read the recording:', e)
        if (mine === attempt.current) type(micTrouble(null))
        return
      }
      if (mine !== attempt.current) return
      if (isSilent(samples)) {
        type(SILENT)
        return
      }
      const wait = (sending.current = new AbortController())
      const late = setTimeout(() => wait.abort(), PATIENCE_MS)
      const reply = await askToHear(toBase64(toWav(samples)), wait.signal)
      clearTimeout(late)
      if (mine !== attempt.current) return
      if (!reply.ok) {
        type(`${smartTrouble(reply.code)}.`)
        return
      }
      const words = reply.text.trim()
      if (!words) type(SILENT)
      else if (latest.current.onHeard(words)) go({ at: 'heard', words, ...(full ? { full } : {}) })
      else type(undefined, full)
    },
    [go, type],
  )

  const begin = useCallback(
    (by: By) => {
      if (smart.on) void start(by)
      else go({ at: 'asking' })
    },
    [smart.on, start, go],
  )

  // Asked ahead of time: by the time a finger lifts it is too late to find out.
  useEffect(() => {
    if (possible) void micAllowed().then(state => (allowed.current = state))
  }, [possible])

  // Whatever is on when this goes away stops with it.
  useEffect(() => hush, [hush])

  // ── The finger on the + ──
  const at = talk.at
  useEffect(() => {
    if (at !== 'holding') return
    if (!hold?.down) {
      // It lifted before this was on screen.
      const t = setTimeout(() => type(), 0)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => begin('hold'), TALK_MS)
    return () => clearTimeout(t)
  }, [at, hold, begin, type])

  useEffect(() => {
    if (!hold) return
    const lift = (e: PointerEvent) => {
      const was = now.current
      if (was.at === 'holding') type()
      else if (was.at === 'starting' && was.by === 'hold') {
        // The phone's own question took the finger, or the finger has gone to answer it.
        if (e.type === 'pointercancel' || allowed.current === 'prompt') go({ ...was, by: 'tap', prompt: true })
        else type()
      } else if (was.at === 'listening' && was.by === 'hold') {
        if (was.away) type()
        else void done()
      }
    }
    const move = (e: PointerEvent) => {
      const was = now.current
      if (was.at !== 'listening' || was.by !== 'hold') return
      const away = isAway(hold, e.clientX, e.clientY)
      if (away !== was.away) go({ ...was, away })
    }
    window.addEventListener('pointerup', lift)
    window.addEventListener('pointercancel', lift)
    window.addEventListener('pointermove', move)
    return () => {
      window.removeEventListener('pointerup', lift)
      window.removeEventListener('pointercancel', lift)
      window.removeEventListener('pointermove', move)
    }
  }, [hold, type, go, done])

  // ── While it listens: the time there is, and being interrupted ──
  const listening = at === 'listening'
  useEffect(() => {
    if (!listening) return
    const end = Date.now() + LONGEST_MS
    const tick = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 250)
    const full = setTimeout(() => void done(true), LONGEST_MS)
    const gone = () => {
      if (document.visibilityState === 'hidden') type(LEFT)
    }
    const leave = () => type(LEFT)
    document.addEventListener('visibilitychange', gone)
    window.addEventListener('pagehide', leave)
    return () => {
      clearInterval(tick)
      clearTimeout(full)
      document.removeEventListener('visibilitychange', gone)
      window.removeEventListener('pagehide', leave)
    }
  }, [listening, done, type])

  useEffect(() => {
    if (talk.at !== 'heard') return
    const t = setTimeout(() => go({ at: 'list', words: talk.words }), talk.full ? FULL_MS : HEARD_MS)
    return () => clearTimeout(t)
  }, [talk, go])

  return {
    talk,
    left,
    possible,
    level: useCallback(() => mic.current?.level() ?? 0, []),
    tap: useCallback(() => begin('tap'), [begin]),
    carryOn: useCallback(() => void start('tap'), [start]),
    done: useCallback(() => void done(), [done]),
    cancel: useCallback(() => type(), [type]),
    hush,
  }
}
