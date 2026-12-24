import { describe, expect, it } from 'vitest'

import { micTrouble } from './mic'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/19.0 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 Chrome/148.0.0.0 Mobile Safari/537.36'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/148.0.0.0 Safari/537.36'
const refused = { name: 'NotAllowedError' }

describe('why the microphone would not open', () => {
  it.each([
    ['an iPhone', IPHONE, true, /open it again and tap Allow/],
    ['an iPad, which says it is a Mac', IPAD, true, /open it again and tap Allow/],
    ['a Mac', IPAD, false, /beside the web address/],
    ['Android', ANDROID, true, /Site settings/],
    ['a computer with a touch screen', WINDOWS, true, /beside the web address/],
  ])('refused on %s: how to allow it there', (_, agent, touch, says) => {
    expect(micTrouble(refused, agent, touch)).toMatch(says)
  })

  it('none there, in use, and anything else', () => {
    expect(micTrouble({ name: 'NotFoundError' }, WINDOWS, false)).toMatch(/no microphone here/)
    expect(micTrouble({ name: 'NotReadableError' }, WINDOWS, false)).toMatch(/Something else is using/)
    expect(micTrouble(new Error('?'), WINDOWS, false)).toMatch(/didn’t start/)
  })
})
