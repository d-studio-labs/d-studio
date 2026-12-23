/**
 * A hex colour ("#c98a45" or "#fff") as [r, g, b] in 0..1. Magenta if it is not one.
 *
 * @param {string} css
 * @returns {[number, number, number]}
 */
export function parseColor(css) {
  let hex = css.trim().replace('#', '')
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join('')
  if (!/^[0-9a-f]{6}$/i.test(hex)) return [1, 0, 1]
  const n = parseInt(hex, 16)
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/**
 * A custom property of the page (app.styles.js) as a colour.
 *
 * @param {string} name e.g. '--accent'
 * @returns {[number, number, number]}
 */
export const cssColor = (name) => parseColor(getComputedStyle(document.documentElement).getPropertyValue(name))

/**
 * A comma-separated list of colours in a custom property, e.g. `--lanes`.
 *
 * @param {string} name
 * @returns {[number, number, number][]}
 */
export const cssColors = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).split(',').map(parseColor)
