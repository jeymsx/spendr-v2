import { useEffect } from 'react'

/**
 * On a phone, Return on a field of one line says Done and puts the keyboard
 * away, as it does in every app that came with the phone. In a web page it
 * says "return" and does nothing at all, so the only way out of the keyboard
 * was to find somewhere empty to tap.
 *
 * A field that wants the key for itself says so with an `enterKeyHint` of its
 * own (search, next, go) and is left alone.
 */

/** Inputs with one line of words or figures and a Return key under them. */
const ONE_LINE = new Set(['', 'text', 'url', 'tel', 'email', 'number', 'password'])
/** Marks the ones this gave its word to, so only those are closed by it. */
const OURS = 'data-done-key'

function plainField(el: EventTarget | null): HTMLInputElement | null {
  if (!(el instanceof HTMLInputElement) || !ONE_LINE.has(el.type)) return null
  return el
}

export function useDoneKey() {
  useEffect(() => {
    // Before the focus, because the keyboard reads the word as it opens.
    const name = (e: Event) => {
      const field = plainField(e.target)
      if (!field || field.hasAttribute('enterkeyhint')) return
      field.setAttribute('enterkeyhint', 'done')
      field.setAttribute(OURS, '')
    }
    const close = (e: KeyboardEvent) => {
      // Return while a word is still being composed picks the word.
      if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing) return
      const field = plainField(e.target)
      if (field?.hasAttribute(OURS)) field.blur()
    }
    document.addEventListener('pointerdown', name, true)
    document.addEventListener('focusin', name)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', name, true)
      document.removeEventListener('focusin', name)
      document.removeEventListener('keydown', close)
    }
  }, [])
}
