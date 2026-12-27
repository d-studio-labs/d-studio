// Shared terminal bits for `d-studio dirt` and `d-studio play`: colors, fitting a
// status line to the terminal, and one live line at the bottom with single-key input.
//
// Interactive means a real terminal and not CI. NO_COLOR keeps the layout and drops the colors.

export const interactive = !!process.stdout.isTTY && process.env.CI == null
const color = interactive && process.env.NO_COLOR == null

export const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s)
export const dim = (s) => paint(2, s)
export const green = (s) => paint(32, s)
export const yellow = (s) => paint(33, s)
export const red = (s) => paint(31, s)
export const bold = (s) => paint(1, s)

export const CLEAR_LINE = '\r\x1b[2K'

// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*m/g
export const visibleLength = (s) => s.replace(ANSI, '').length

/**
 * Join segments with a separator, dropping from the end what does not fit: a status line
 * that wraps cannot be redrawn in place. Put the least important segment last.
 *
 * @param {string[]} segments
 * @param {number} [cols]
 * @returns {string}
 */
export const fit = (segments, cols = process.stdout.columns || 80) => {
  const sep = dim(' · ')
  const sepWidth = 3
  let width = 0
  const kept = []
  for (const segment of segments) {
    const next = width + visibleLength(segment) + (kept.length ? sepWidth : 0)
    if (next > cols - 2) break
    kept.push(segment)
    width = next
  }
  return kept.join(sep)
}

/**
 * A live line at the bottom of the terminal. console.log/error/warn print above it; keys go to
 * `onKey` as 'left', 'right', 'space', 'enter' or the character itself. Returns null when
 * there is no terminal to draw on, so callers keep plain output.
 *
 * @param {() => string} render the line, already fitted
 * @param {(key: string) => void} onKey
 * @returns {{ stop: () => void, draw: () => void } | null}
 */
export function liveLine(render, onKey) {
  if (!interactive || !process.stdin.isTTY) return null
  const write = (s) => process.stdout.write(s)
  let drawn = false
  const draw = () => {
    write(CLEAR_LINE + render())
    drawn = true
  }
  const erase = () => {
    if (drawn) write(CLEAR_LINE)
    drawn = false
  }
  const originals = {}
  for (const method of ['log', 'error', 'warn']) {
    const original = (originals[method] = console[method])
    console[method] = (...args) => {
      erase()
      original.apply(console, args)
      draw()
    }
  }
  const KEYS = { '\x1b[C': 'right', '\x1b[D': 'left', '\x1b[A': 'up', '\x1b[B': 'down', ' ': 'space', '\r': 'enter' }
  process.stdin.setRawMode(true)
  process.stdin.setEncoding('utf8')
  process.stdin.resume()
  process.stdin.on('data', (chunk) => onKey(KEYS[chunk] ?? chunk))
  const timer = setInterval(draw, 250)
  const stop = () => {
    clearInterval(timer)
    erase()
    Object.assign(console, originals)
    if (process.stdin.isRaw) process.stdin.setRawMode(false)
  }
  process.on('exit', stop)
  draw()
  return { stop, draw }
}
