import { useEffect } from 'react'

/**
 * A mouse's wheel, over a rail, moves it sideways - a computer has no swipe,
 * and a row that only scrolls to a shift-wheel is a row nobody finds the end
 * of. Only until the rail is at its end: then the page takes the wheel again.
 */
export function useWheelAcross(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || !document.documentElement.classList.contains('web')) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
      const max = el.scrollWidth - el.clientWidth
      if (max <= 1) return
      const next = Math.max(0, Math.min(max, el.scrollLeft + e.deltaY))
      if (next === el.scrollLeft) return
      e.preventDefault()
      el.scrollLeft = next
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [ref])
}
