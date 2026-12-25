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
 * A colour a share of the way from `a` to `b`: 0 is `a`, 1 is `b`.
 *
 * @param {readonly number[]} a [r, g, b] in 0..1
 * @param {readonly number[]} b
 * @param {number} t
 * @returns {[number, number, number]}
 */
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/**
 * A colour as CSS, for the text the quads cannot draw.
 *
 * @param {readonly number[]} c [r, g, b] in 0..1
 * @returns {string}
 */
export const toCss = (c) => `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)})`

/**
 * A custom property of the page (app.styles.js) as a colour.
 *
 * @param {string} name e.g. '--accent'
 * @returns {[number, number, number]}
 */
export const cssColor = (name) => parseColor(getComputedStyle(document.documentElement).getPropertyValue(name))
