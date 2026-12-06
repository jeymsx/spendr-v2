// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { showsRealScreen, dismissSplash } from './splash'

describe('showsRealScreen', () => {
  /** @type {HTMLDivElement} */
  let root
  beforeEach(() => { root = document.createElement('div') })

  it('is false for an empty root', () => {
    expect(showsRealScreen(root)).toBe(false)
    expect(showsRealScreen(null)).toBe(false)
  })

  it('is false while a boot spinner is showing', () => {
    root.innerHTML = '<div><div data-booting="true"></div></div>'
    expect(showsRealScreen(root)).toBe(false)
  })

  it('is true once a real screen replaces the spinner', () => {
    root.innerHTML = '<main>Home</main>'
    expect(showsRealScreen(root)).toBe(true)
  })
})

describe('dismissSplash', () => {
  it('does nothing when there is no splash', () => {
    document.body.innerHTML = ''
    expect(() => dismissSplash()).not.toThrow()
  })

  it('starts the fade once, however often it is called', () => {
    document.body.innerHTML = '<div id="boot-splash"></div>'
    dismissSplash()
    dismissSplash()
    const el = document.getElementById('boot-splash')
    // Either faded (normal) or already removed (Reduce Motion).
    expect(el === null || el.classList.contains('is-leaving')).toBe(true)
  })
})
