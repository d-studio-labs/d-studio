// ── Timeline: the whole song at once, one row per part, read-only, drawn with OGL ──
// Clips are the bars where a part sounds; its notes are drawn inside them. Fit to width. The clips,
// notes, grid and the dimming outside a loop are quads in one draw call, rebuilt only when
// something they show changes. The text (toolbar, track headers, rulers, clip names), the loop
// markers and the playhead are DOM (timeline-overlay.js), placed with the same constants.
import { mmss, position } from '../../../../../engine/time.js'
import { createLoop, createQuads, createSurface, cssColor, parseColor } from '../../../webgl'
import { createLabels } from './labels.js'
import {
  AHEAD,
  BAR_STEPS,
  CLIPS,
  DENSE,
  FOOT,
  MARGIN,
  MINOR_BAR,
  MIN_ROW,
  NAME_W,
  SEC_STEPS,
  STEP_MS,
  TITLE,
  TOP,
} from './timeline.constants.js'
import { createScan, rise } from './timeline-model.js'

/**
 * @typedef {object} TimelineFrame
 * @property {[string, import('../../../store/store.types.js').Pattern][]} lanes
 * @property {string | null} track
 * @property {number} now the song bar
 * @property {number | null} bars the track's BARS, if it has one
 * @property {number} cps
 * @property {{ from: number, to: number } | null} loop
 * @property {string | null} muted the part only the keys play
 * @property {(position: string) => void} onPosition
 * @property {(name: string, error: string | null) => void} onError
 *
 * @typedef {object} TimelineEls the DOM the view writes into (timeline-overlay.js)
 * @property {HTMLElement} root gets `--row-h` and `--scroll`
 * @property {HTMLElement} bars the bar numbers
 * @property {HTMLElement} time the minutes and seconds
 * @property {HTMLElement} titles the clip names, scrolled with the rows
 * @property {HTMLElement} playhead
 * @property {HTMLElement} loopFrom
 * @property {HTMLElement} loopTo
 */

/** @typedef {{ id: number, track: string | null, lanes: TimelineFrame['lanes'], bars: number, scan: ReturnType<typeof createScan> }} Job */

const INK_LINE = /** @type {[number, number, number]} */ ([0, 0, 0]) // the bar lines over a clip
const NOTATION = /** @type {[number, number, number]} */ ([10 / 255, 8 / 255, 30 / 255]) // dark on the clip
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) =>
  Math.max(lo, Math.min(hi, v))
// the first of these that leaves labels `gap` px apart
const niceStep = (/** @type {number[]} */ steps, /** @type {number} */ perUnit, /** @type {number} */ gap) =>
  steps.find((s) => s * perUnit >= gap) ?? steps[steps.length - 1]

/**
 * Draw every part's clips and notes across the song, with the playhead, every animation frame.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {() => TimelineFrame} getState read once per frame
 * @param {TimelineEls} els
 * @returns {{ start: () => void, stop: () => void }} nothing draws until `start()`
 */
export function createTimeline(canvas, getState, els) {
  const surface = createSurface(canvas)
  const quads = createQuads(surface, { capacity: 4096 })
  surface.onResize(quads.resize)

  const bg = cssColor('--bg')
  const grid = cssColor('--grid')
  const line = cssColor('--line')
  const clips = CLIPS.map(parseColor)
  surface.setBackground(bg)

  const barLabels = createLabels(els.bars)
  const timeLabels = createLabels(els.time)
  const titleLabels = createLabels(els.titles)

  /** @type {Job | null} */
  let job = null // the song being read
  let jobs = 0
  /** @type {Job | null} */
  let shown = null // the last song read in full (or the first one, while it is read)
  let scrollY = 0
  let maxScroll = 0
  let drawn = ''
  /** @type {Set<string>} parts whose error the store knows */
  const reported = new Set()

  // a resized canvas is blank until it is drawn again (also when it is shown after being hidden)
  surface.onResize(() => {
    drawn = ''
  })

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (maxScroll <= 0) return
      e.preventDefault()
      scrollY = clamp(scrollY + e.deltaY, 0, maxScroll)
    },
    { passive: false },
  )

  /**
   * @param {import('./timeline-model.js').Row[]} rows
   * @param {number} nParts
   * @param {number} bars
   * @param {TimelineFrame} s
   */
  function paint(rows, nParts, bars, s) {
    const { width: W, height: H } = surface.size
    const trackW = W - NAME_W - MARGIN
    const x = (/** @type {number} */ bar) => NAME_W + (bar / bars) * trackW
    const perBar = trackW / bars
    const area = H - TOP - FOOT
    const rowH = Math.max(MIN_ROW, nParts ? area / nParts : area)
    maxScroll = Math.max(0, rowH * nParts - area)
    scrollY = clamp(scrollY, 0, maxScroll)
    els.root.style.setProperty('--row-h', `${rowH}px`)
    els.root.style.setProperty('--scroll', `${scrollY}px`)

    quads.begin()

    // bar grid, under everything
    const barStep = niceStep(BAR_STEPS, perBar, 36)
    for (let b = 0; b <= bars; b += barStep) quads.rect(x(b), TOP, 1, area, grid)

    /** @type {import('./labels.js').Label[]} */
    const titles = []
    rows.forEach((row, i) => {
      const top = i * rowH - scrollY // from the top of the tracks
      if (top + rowH < 0 || top > area) return
      quads.rect(NAME_W, TOP + top + rowH - 1, W - NAME_W, 1, line)
      if (row.error || !row.ready) return

      const color = clips[i % clips.length]
      const fade = row.name === s.muted ? 0.4 : 1
      const clipTop = TOP + top + 4
      const clipH = rowH - 9
      const inTop = clipTop + TITLE + 3
      const inH = clipH - TITLE - 8

      for (const [from, to] of row.clips) {
        const cw = Math.max(2, x(to) - x(from) - 1)
        quads.rect(x(from) + 0.5, clipTop, cw, clipH, color, fade, 4, 1)
        if (cw > 56) titles.push({ text: row.name, x: x(from) + 6, y: top + 4 + 2, width: cw - 12 })
      }

      // the notation, dark on the clip
      if (perBar < DENSE) {
        for (let b = 0; b < bars; b++) {
          if (Number.isNaN(row.hi[b])) continue
          const y1 = inTop + (1 - row.hi[b]) * (inH - 2)
          const y2 = inTop + (1 - row.lo[b]) * (inH - 2)
          quads.rect(x(b), y1, Math.ceil(perBar), Math.max(2, y2 - y1 + 2), NOTATION, 0.55 * fade)
        }
      } else {
        const h = row.pitched ? 3 : clamp(inH / Math.max(1, row.cats.length) - 1, 1.5, 5)
        for (const n of row.notes) {
          const y = inTop + (1 - rise(row, n.key)) * (inH - h)
          quads.rect(x(n.begin), y, Math.max(1, x(Math.min(n.end, bars)) - x(n.begin) - 0.5), h, NOTATION, 0.55 * fade)
        }
      }
    })

    // the bar lines again, over the clips: a bar at the label step, and each bar when they are far enough apart
    for (let b = 0; b <= bars; b += barStep) quads.rect(x(b), TOP, 1, area, INK_LINE, 0.28)
    if (perBar >= MINOR_BAR && barStep > 1) {
      for (let b = 0; b <= bars; b++) if (b % barStep) quads.rect(x(b), TOP, 1, area, INK_LINE, 0.1)
    }

    // looped play: what is outside the loop is dimmed
    const loop = s.loop
    if (loop) {
      quads.rect(x(0), TOP, Math.max(0, x(loop.from) - x(0)), area, bg, 0.6)
      quads.rect(x(loop.to), TOP, Math.max(0, x(bars) - x(loop.to)), area, bg, 0.6)
    }
    quads.end()
    surface.render()

    titleLabels.set(titles)
    barLabels.set(
      Array.from({ length: Math.ceil(bars / barStep) }, (_, k) => ({
        text: String(k * barStep + 1),
        x: x(k * barStep) + 4,
      })),
    )
    /** @type {import('./labels.js').Label[]} */
    const seconds = []
    if (s.cps) {
      const total = bars / s.cps
      const secStep = niceStep(SEC_STEPS, trackW / total, 64)
      for (let t = 0; t <= total; t += secStep) {
        seconds.push({ text: mmss(t).padStart(5, '0:'), x: NAME_W + (t / total) * trackW + 4 })
      }
    }
    timeLabels.set(seconds)

    els.loopFrom.hidden = els.loopTo.hidden = !loop
    if (loop) {
      els.loopFrom.style.transform = `translateX(${x(loop.from)}px)`
      els.loopTo.style.transform = `translateX(${x(loop.to) - 9}px)`
    }
  }

  const frameLoop = createLoop(() => {
    const { width: W, height: H } = surface.size
    if (!W) return // not laid out yet (the canvas was just shown)
    const s = getState()
    // a track without BARS shows the playhead and a little past it, in steps
    const bars = s.bars ?? Math.max(AHEAD, Math.ceil((s.now + AHEAD) / AHEAD) * AHEAD)

    if (shown && shown.track !== s.track) shown = null // another song: don't show the old one while it is read
    if (!job || job.lanes !== s.lanes || job.bars !== bars) {
      job = { id: ++jobs, track: s.track, lanes: s.lanes, bars, scan: createScan(s.lanes, bars) }
    }
    if (!job.scan.done) job.scan.step(STEP_MS)
    if (job.scan.done || !shown) shown = job

    // a part that cannot be queried is named in its header
    for (const row of job.scan.rows) {
      if (!row.ready) continue
      if (row.error && !reported.has(row.name)) {
        reported.add(row.name)
        s.onError(row.name, row.error)
      } else if (!row.error && reported.delete(row.name)) s.onError(row.name, null)
    }

    const rows = shown?.scan.rows ?? []
    const readyRows = rows.reduce((n, r) => n + (r.ready ? 1 : 0), 0)
    const key = [
      W,
      H,
      shown?.id,
      readyRows,
      shown?.bars ?? bars,
      s.lanes.length,
      scrollY,
      s.loop?.from,
      s.loop?.to,
      s.muted,
      s.cps,
    ].join('|')
    if (key !== drawn) {
      drawn = key
      paint(rows, s.lanes.length, shown?.bars ?? bars, s)
    }

    const at = s.bars ? s.now % s.bars : s.now
    const pos = position(at)
    const visible = !!shown && at <= shown.bars
    els.playhead.hidden = !visible
    if (visible && shown) {
      els.playhead.style.transform = `translateX(${NAME_W + (at / shown.bars) * (W - NAME_W - MARGIN)}px)`
    }
    s.onPosition(pos)
  })

  return frameLoop
}
