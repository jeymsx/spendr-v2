/**
 * Change the theme in one frame.
 *
 * Every element with a colour transition (a card, a chip, the page itself)
 * would otherwise fade to the new theme at its own speed, and for a moment
 * the screen is half light and half dark. So transitions are switched off
 * for the frame the classes change in, and come back on the next one.
 *
 * @param {() => void} apply - the class changes that make the new theme
 */
export function switchThemeInOneFrame(apply) {
  const root = document.documentElement
  root.classList.add('theme-switching')
  apply()
  // Reading a style makes the new colours land before transitions return.
  void getComputedStyle(root).color
  requestAnimationFrame(() => root.classList.remove('theme-switching'))
}
