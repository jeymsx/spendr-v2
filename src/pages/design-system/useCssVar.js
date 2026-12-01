import { useEffect, useState } from 'react'

/**
 * A custom property's value as the page has it right now.
 *
 * The design system shows the numbers the app actually uses, read from the
 * stylesheet, so a change to index.css or pro.css shows up here without
 * anyone remembering to update the docs. Read again when the theme or the
 * accent changes (both rewrite the root's class or style).
 *
 * @param {string} name  e.g. '--ease-out'
 * @param {Element|null} [el]  where to read it; the root by default
 * @returns {string}
 */
export function useCssVar(name, el = null) {
  const [value, setValue] = useState('')
  useEffect(() => {
    const target = el ?? document.documentElement
    const read = () => setValue(getComputedStyle(target).getPropertyValue(name).trim())
    read()
    const watch = new MutationObserver(read)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] })
    return () => watch.disconnect()
  }, [name, el])
  return value
}
