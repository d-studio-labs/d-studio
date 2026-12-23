// ── Lanes: a multi-track punchcard, one row per part, drawn with OGL ──
// The notes, grid and playhead are quads in one draw call. The text (bar numbers, part names) is
// DOM (lane-names.js and the bar labels below), laid out to match.
import { keyOf } from '../../../../../engine/key-of.js'
import { HEADER } from './lanes.constants.js'
import { createLoop, createQuads, createSurface, cssColor, cssColors } from '../../../webgl'

const LOOKBEHIND = 1
const LOOKAHEAD = 2

/**
 * @typedef {object} LanesFrame
 * @property {[string, import('../../../store/store.types.js').Pattern][]} lanes
 * @property {number} now the song bar
 * @property {boolean} playing
 * @property {(bar: string) => void} onBar
 * @property {(name: string, error: string | null) => void} onError
 */

/**
 * Draw every part as a punchcard lane around the playhead, every animation frame.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {() => LanesFrame} getState read once per frame
 * @param {{ bars: HTMLElement }} labels where the bar numbers go
 * @returns {{ start: () => void, stop: () => void }} nothing draws until `start()`
 */
export function createLanes(canvas, getState, labels) {
  const surface = createSurface(canvas)
  const quads = createQuads(surface)
  surface.onResize(quads.resize)

  const bg = cssColor('--bg')
  const grid = cssColor('--grid')
  const accent = cssColor('--accent')
  const colors = cssColors('--lanes')
  surface.setBackground(bg)

  /** @type {HTMLElement[]} */
  const barLabels = []
  /** @type {Set<string>} */
  const failing = new Set()

  /** @param {number} i @param {string} text @param {number} px */
  function placeBar(i, text, px) {
    let el = barLabels[i]
    if (!el) {
      el = barLabels[i] = document.createElement('span')
      labels.bars.append(el)
    }
    if (el.textContent !== text) el.textContent = text
    el.style.transform = `translateX(${px}px)`
    el.hidden = false
  }

  const loop = createLoop(() => {
    const { lanes, now, playing, onBar, onError } = getState()
    const { width: W, height: H } = surface.size
    if (!W) return
    const from = now - LOOKBEHIND
    const to = now + LOOKAHEAD
    const x = (/** @type {number} */ t) => ((t - from) / (to - from)) * W

    quads.begin()

    // bar grid, and the bar numbers
    let label = 0
    for (let b = Math.floor(from); b <= to; b++) {
      for (let q = 0; q < 4; q++) quads.rect(x(b + q / 4), 0, 1, H, grid, q === 0 ? 1 : 0.4)
      placeBar(label++, String(b + 1), x(b) + 5)
    }
    for (; label < barLabels.length; label++) barLabels[label].hidden = true

    const laneH = lanes.length ? (H - HEADER) / lanes.length : 0
    lanes.forEach(([name, pat], i) => {
      const top = HEADER + i * laneH
      const color = colors[i % colors.length]
      quads.rect(0, top, W, 1, grid)

      let haps = []
      try {
        haps = pat.queryArc(from, to).filter((h) => h.hasOnset())
        if (failing.delete(name)) onError(name, null)
      } catch (err) {
        if (!failing.has(name)) {
          failing.add(name)
          onError(name, /** @type {Error} */ (err).message)
        }
        return
      }

      // rows: distinct pitches (or sample names) inside this window
      const keys = [...new Set(haps.map((h) => keyOf(h.value)))].sort((a, b) =>
        typeof a === 'number' && typeof b === 'number' ? b - a : String(a).localeCompare(String(b)),
      )
      const pad = 22
      const rowH = Math.max(2, Math.min(14, (laneH - pad - 6) / Math.max(keys.length, 1)))

      for (const h of haps) {
        const begin = Number(h.whole.begin)
        const end = Number(h.whole.end)
        const row = keys.indexOf(keyOf(h.value))
        const active = playing && begin <= now && now < end
        quads.rect(
          x(begin) + 1,
          top + pad + row * rowH,
          Math.max(2, x(end) - x(begin) - 2),
          rowH - 1,
          active ? accent : color,
          active ? 1 : begin > now ? 0.55 : 0.22,
        )
      }
    })

    // playhead
    quads.rect(x(now), 0, 1.5, H, accent)
    quads.end()
    surface.render()

    onBar(`bar ${Math.floor(now) + 1} · ${Math.floor((now % 1) * 4) + 1}/4`)
  })

  return loop
}
