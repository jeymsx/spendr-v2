import { describe, expect, it } from 'vitest'

import { yearCards } from './yearPicture'

import type { YearWrapped } from './yearData'

// Only what yearCards reads: whether the year was kept, what was spent, and the categories.
const year = (net: number, spent: number, categories = [{ name: 'Food', share: 0.3 }]) =>
  ({ recap: { net, spent, categories } }) as unknown as YearWrapped

describe('yearCards', () => {
  it('gives a kept year a card for what it cost, after the first', () => {
    expect(yearCards(year(1000, 5000)).map(c => c.id)).toEqual(['summary', 'spent', 'personality', 'top'])
  })

  it('leaves the spent card out when the first card already leads with spending', () => {
    expect(yearCards(year(-200, 5000)).map(c => c.id)).toEqual(['summary', 'personality', 'top'])
    expect(yearCards(year(0, 5000)).map(c => c.id)).toEqual(['summary', 'personality', 'top'])
  })

  it('leaves it out when nothing was spent, and the top card when there are no categories', () => {
    expect(yearCards(year(1000, 0, [])).map(c => c.id)).toEqual(['summary', 'personality'])
  })
})
