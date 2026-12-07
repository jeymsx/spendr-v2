import { useEffect, useState } from 'react'

/**
 * The year's cards as pictures: an object URL by the card's id, once it is
 * drawn, and let go of when the cards change.
 *
 * @param cards  the cards, each with the way to draw it
 */
export function useCardPictures(cards: Array<{ id: string; render: () => Promise<Blob> }>) {
  const [urls, setUrls] = useState<Record<string, string>>({})
  // Each card drawn once, as the picture that will be shared.
  useEffect(() => {
    let alive = true
    const made: string[] = []
    for (const c of cards) {
      c.render()
        .then(blob => {
          const url = URL.createObjectURL(blob)
          made.push(url)
          if (alive) setUrls(s => ({ ...s, [c.id]: url }))
        })
        .catch(() => {
          /* the slot stays an empty card */
        })
    }
    return () => {
      alive = false
      made.forEach(u => URL.revokeObjectURL(u))
    }
  }, [cards])
  return urls
}
