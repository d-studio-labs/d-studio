// ── Timeline: the whole song at once, one row per part, read-only, drawn with OGL ──
// Clips are the bars where a part sounds; its notes are drawn inside them. Fit to width, or zoomed
// to a stretch of the song that scrolls and can follow the playhead. The clips,
// notes, grid and the dimming outside a loop are quads in one draw call, rebuilt only when
// something they show changes. The text (track headers, rulers, clip names), the loop
// markers and the playhead are DOM (timeline-overlay.js), placed with the same constants.
import { createLevels } from '../../../../../engine/levels.js'
import { mmss } from '../../../../../engine/time.js'
import { createLoop, createQuads, createSurface, cssColor, mix, parseColor, toCss } from '../../../webgl'
import { createLabels } from './labels.js'
import {
  AHEAD,
  BAR_STEPS,
  BODY_TINT,
  BOTTOM,
  CLIPS,
  DENSE,
  EDGE,
  MARGIN,
  DRAG_PX,
  MARKER_GRAB,
  RULER,
  SCRUB_MS,
  MINOR_BAR,
  MIN_ROW,
  METER_TAIL,
  MIN_SPAN,
  MUTED,
  NOTE_LIFT,
  NAME_W,
  SEC_STEPS,
  STEP_MS,
  TITLE,
  TOP,
  ZOOM,
} from './timeline.constants.js'
import { createScan, rise } from './timeline-model.js'
import { timelineView } from './timeline-view.js'

/**
 * @typedef {object} TimelineFrame
 * @property {[string, import('../../../store/store.types.js').Pattern][]} lanes
 * @property {string | null} track
 * @property {number} now the song bar
 * @property {ArrayLike<number> | null} field SuperCollider's measured sound field, or null when none is arriving
 * @property {number | null} bars the track's BARS, if it has one
 * @property {number} cps
 * @property {{ from: number, to: number } | null} loop
 * @property {string | null} muted the part only the keys play
 * @property {(name: string, error: string | null) => void} onError
 * @property {(bar: number) => void} onSeek ask the engine to move to this song bar (a click on the ruler)
 * @property {(from: number, to: number) => void} onRegion ask the engine to loop these bars (a drag on the ruler)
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

const WHITE = /** @type {[number, number, number]} */ ([1, 1, 1])
const LINE_OVER = WHITE // the bar lines over a clip, faint: a clip's body is dark
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) =>
  Math.max(lo, Math.min(hi, v))
// the first of these that leaves labels `gap` px apart
const niceStep = (/** @type {number[]} */ steps, /** @type {number} */ perUnit, /** @type {number} */ gap) =>
  steps.find((s) => s * perUnit >= gap) ?? steps[steps.length - 1]

/**
 * Draw every part's clips and notes across the song (or the stretch of it in view), with the
 * playhead, every animation frame. Zoom (ctrl/cmd + wheel, pinch, + and - keys), scroll sideways
 * (shift + wheel) and follow (f) are on the view; the buttons reach it through timeline-view.js.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {() => TimelineFrame} getState read once per frame
 * @param {TimelineEls} els
 * @returns {{ start: () => void, stop: () => void }} nothing draws (and no key is heard) until `start()`
 */
export function createTimeline(canvas, getState, els) {
  const surface = createSurface(canvas)
  const quads = createQuads(surface, { capacity: 4096 })
  surface.onResize(quads.resize)

  const bg = cssColor('--bg')
  const grid = cssColor('--grid')
  const line = cssColor('--line')
  // what a part is drawn with, whole and muted: the outline, the dark body, and the notes and name
  const tones = CLIPS.map(parseColor).map((edge) => {
    const note = mix(edge, WHITE, NOTE_LIFT)
    const part = (/** @type {number} */ share) => ({
      edge: mix(bg, edge, share),
      body: mix(bg, mix(bg, edge, BODY_TINT), share),
      note: mix(bg, note, share),
      title: toCss(mix(bg, note, share)),
    })
    return { on: part(1), muted: part(MUTED) }
  })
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

  // what is in view: `span` bars from bar `from`. 0 asks for the whole song, which is the start
  let spanWant = 0
  let from = 0
  let follow = false
  /** @type {string | null} */
  let viewTrack = null
  let bars = 0 // of the song shown, and where its playhead is: set each frame, read by the controls
  let at = 0
  /** @type {Set<string>} parts whose error the store knows */
  const reported = new Set()

  // a click on the bar ruler moves the engine there. Not on the track names, not past the song, and not outside
  // a loop (the transport follows the loop). The ruler is DOM over the canvas that lets the pointer through,
  // so the wheel and the pinch keep working over it: the canvas takes the click and checks how high it is.
  /** @type {TimelineFrame | null} */
  let latest = null
  /** @param {{ clientX: number, clientY: number }} e whether the pointer is over the ruler, across the song */
  const overRuler = (e) => {
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left - NAME_W
    return !!latest && e.clientY - rect.top <= RULER && x >= 0 && x <= trackWidth()
  }
  /** @param {number} clientX @returns {number} the song bar under the pointer, kept inside the song */
  const barAt = (clientX) => {
    const x = clientX - canvas.getBoundingClientRect().left - NAME_W
    return clamp(Math.floor(from + (x / trackWidth()) * spanNow()), 0, Math.max(0, bars - 1))
  }
  /** @param {{ clientX: number, clientY: number }} e @returns {number | null} the bar under the pointer on the ruler */
  const rulerBar = (e) => {
    if (!overRuler(e)) return null
    const bar = barAt(e.clientX)
    const loop = latest?.loop
    // the transport follows the loop: not outside it. (A pointer past the song's end is no bar either.)
    if (bar >= bars || (loop && (bar < loop.from || bar >= loop.to))) return null
    return bar
  }

  // A drag across the ruler picks the loop's bars: the one under the press through the one under the release,
  // either way round. It only does that while the loop is on (`picks`), so with the loop off the ruler is just for
  // moving the playhead; and on a song that has a known length: the ruler of a track with no BARS is a window, not
  // the song, so there is nothing to pick there. A move under DRAG_PX is a click, and seeks, and so is a drag that
  // picks nothing: the browser's click lands where the pointer is let go. After a drag that does pick, that click
  // is dropped, so such a drag never also seeks.
  // A drag that does not pick (`picks` off) scrubs: the playhead follows the pointer bar by bar and the engine is
  // asked to seek there (`scrub`), at most every SCRUB_MS with the latest bar sent last, and once more where the
  // pointer is let go. That drag's own click is dropped: a second seek to the same bar would restart the sound.
  // A press on one of the loop's markers takes hold of it instead (`grab`): the marker follows the pointer to the
  // nearest bar line, and the other marker stays where it is (`anchor`). Past the other marker the range turns
  // round, as a drag does, and the two never meet: a range is at least one bar. The marker keeps the distance
  // between its bar line and where it was grabbed (`off`), so it moves exactly as far as the pointer does.
  /** @type {{ x: number, bar: number, x1: number, lo: number, hi: number, moved: boolean, cancelled: boolean, picks: boolean, grab: 'from' | 'to' | null, anchor: number, off: number, scrub: number | null, sent: number | null, sentAt: number, timer: ReturnType<typeof setTimeout> | 0 } | null} */
  let drag = null
  let dropClick = false
  /** the drag that is being shown, if there is one */
  const dragging = () => (drag?.moved && !drag.cancelled && drag.picks ? drag : null)

  /** @param {number} bar @returns {number} where a bar line is, in client pixels */
  const lineX = (bar) => {
    const rect = canvas.getBoundingClientRect()
    return rect.left + NAME_W + ((bar - from) / spanNow()) * trackWidth()
  }
  /** @param {{ clientX: number, clientY: number }} e @returns {'from' | 'to' | null} the loop marker under the pointer */
  const markerAt = (e) => {
    const loop = latest?.loop
    // a track with no BARS has no song to pick bars from: its markers (from --from/--to) stay put
    if (!loop || latest?.bars == null || !overRuler(e)) return null
    // a marker hangs off its bar line: `from` to the right of it, `to` to the left
    const near = (/** @type {number} */ centre) => Math.abs(e.clientX - centre) <= 4.5 + MARKER_GRAB / 2
    const a = lineX(loop.from) + 4.5
    const b = lineX(loop.to) - 4.5
    const hitA = near(a)
    const hitB = near(b)
    if (hitA && hitB) return Math.abs(e.clientX - a) <= Math.abs(e.clientX - b) ? 'from' : 'to'
    return hitA ? 'from' : hitB ? 'to' : null
  }
  /** @param {number} clientX @returns {number} the bar line nearest the pointer, kept inside the song */
  const lineAt = (clientX) => {
    const x = clientX - canvas.getBoundingClientRect().left - NAME_W
    return clamp(Math.round(from + (x / trackWidth()) * spanNow()), 0, bars)
  }
  /** the bars a drag shows and sends, for the pointer at `clientX`
   * @param {NonNullable<typeof drag>} d @param {number} clientX @returns {{ lo: number, hi: number }} */
  const dragBars = (d, clientX) => {
    if (!d.grab) {
      const bar = barAt(clientX)
      return { lo: Math.min(d.bar, bar), hi: Math.max(d.bar, bar) + 1 }
    }
    let line = lineAt(clientX - d.off)
    // never an empty range: on the other marker, the grabbed one stays on the side it came from
    if (line === d.anchor) line = d.grab === 'from' ? d.anchor - 1 : d.anchor + 1
    return { lo: Math.min(line, d.anchor), hi: Math.max(line, d.anchor) }
  }

  /** @param {number} clientX @returns {number} the bar a scrub shows and seeks to: under the pointer, inside the loop */
  const scrubBar = (clientX) => {
    const loop = latest?.loop
    return clamp(barAt(clientX), loop?.from ?? 0, (loop?.to ?? bars) - 1)
  }
  /** @param {NonNullable<typeof drag>} d ask for the bar the scrub is on, now if it is long enough since the last */
  const scrubSend = (d) => {
    if (d.timer) return // one is waiting: it sends whatever bar the scrub is on by then
    const wait = d.sentAt + SCRUB_MS - performance.now()
    const send = () => {
      d.timer = 0
      if (drag !== d || d.scrub === null || d.scrub === d.sent) return
      d.sent = d.scrub
      d.sentAt = performance.now()
      latest?.onSeek(d.scrub)
    }
    if (wait <= 0) send()
    else d.timer = setTimeout(send, wait)
  }
  /** @param {MouseEvent} e */
  const onRulerClick = (e) => {
    if (dropClick) return
    const bar = rulerBar(e)
    if (bar !== null) latest?.onSeek(bar)
  }
  /** @param {PointerEvent} e */
  const onPointerDown = (e) => {
    if (e.button !== 0 || !overRuler(e)) return
    const picks = latest?.bars != null && !!latest.loop
    const grab = markerAt(e)
    const loop = latest?.loop
    const anchor = loop && grab ? (grab === 'from' ? loop.to : loop.from) : 0
    const off = loop && grab ? e.clientX - lineX(grab === 'from' ? loop.from : loop.to) : 0
    drag = {
      x: e.clientX,
      bar: barAt(e.clientX),
      x1: e.clientX,
      lo: 0,
      hi: 0,
      moved: false,
      cancelled: false,
      picks,
      grab,
      anchor,
      off,
      scrub: null,
      sent: null,
      sentAt: 0,
      timer: 0,
    }
    canvas.setPointerCapture(e.pointerId)
  }
  /** @param {PointerEvent} e */
  const onPointerMove = (e) => {
    if (drag) {
      drag.x1 = e.clientX
      if (Math.abs(e.clientX - drag.x) >= DRAG_PX) drag.moved = true
      if (drag.moved && !drag.picks) {
        const bar = scrubBar(e.clientX)
        if (bar !== drag.scrub) {
          drag.scrub = bar
          scrubSend(drag)
        }
      }
    }
    canvas.style.cursor = dragging() || (!drag && markerAt(e)) ? 'ew-resize' : rulerBar(e) === null ? '' : 'pointer'
  }
  const onPointerCancel = () => {
    if (drag?.timer) clearTimeout(drag.timer)
    drag = null // a scrub keeps the seek it made last
  }
  const onPointerUp = () => {
    const d = drag
    drag = null
    if (d?.timer) clearTimeout(d.timer)
    if (d?.moved && !d.picks) {
      // a scrub ends where it is let go; its click would seek there a second time
      dropClick = true
      setTimeout(() => (dropClick = false))
      if (d.scrub !== null && d.scrub !== d.sent) latest?.onSeek(d.scrub)
      return
    }
    if (!d?.moved || !d.picks) return // no range to pick: the click that follows seeks, where the pointer is let go
    dropClick = true
    setTimeout(() => (dropClick = false)) // the click comes in this same dispatch: gone before the next task
    if (d.cancelled) return
    // a marker let go where it was: nothing changed, and each change re-applies the patterns
    const loop = latest?.loop
    if (d.grab && loop && d.lo === loop.from && d.hi === loop.to) return
    latest?.onRegion(d.lo, d.hi)
  }
  /** @param {KeyboardEvent} e */
  const onEscape = (e) => {
    if (e.key !== 'Escape' || !drag) return
    drag.cancelled = true // heard before the app's own Escape (capture), which leaves the dragged bars alone
    e.preventDefault()
  }

  // a resized canvas is blank until it is drawn again (also when it is shown after being hidden)
  surface.onResize(() => {
    drawn = ''
  })

  // each part's level, in its track header: from the measured field, on the orbit the part plays on
  const levels = createLevels()
  let lastTime = 0
  /** @type {Map<string, HTMLElement>} */
  let meterEls = new Map()
  /** @type {TimelineFrame['lanes'] | null} */
  let metersFor = null
  /** @type {Map<string, number>} what each meter shows now, in 64ths; -1 when it is hidden */
  const meterShown = new Map()

  /**
   * @param {import('./timeline-model.js').Row[]} rows
   * @param {TimelineFrame} s
   * @param {number} time
   */
  function paintMeters(rows, s, time) {
    const dt = Math.min(0.1, Math.max(0, (time - lastTime) / 1000))
    lastTime = time
    const orbits = s.field ? levels.update(s.field, dt) : 0
    if (metersFor !== s.lanes || rows.some((r) => !meterEls.get(r.name)?.isConnected)) {
      metersFor = s.lanes
      meterEls = new Map()
      meterShown.clear()
      for (const el of /** @type {NodeListOf<HTMLElement>} */ (els.root.querySelectorAll('[data-meter]'))) {
        meterEls.set(el.dataset.meter ?? '', el)
      }
    }
    for (const row of rows) {
      const el = meterEls.get(row.name)
      if (!el) continue
      // The loudest of the part's orbits. No field, or none of its orbits in it: no meter. The field is
      // measured per orbit, so on an orbit other parts play on too, a part reads its own level there
      // only while it sounds itself
      const sounding = row.clips.some(([begin, end]) => at >= begin && at < end + METER_TAIL)
      let q = -1
      for (const orbit of row.orbits) {
        if (orbit >= orbits) continue
        if (!sounding && rows.some((r) => r !== row && r.orbits.includes(orbit))) continue
        q = Math.max(q, Math.round(levels.level(orbit) * 64))
      }
      if (meterShown.get(row.name) === q) continue
      meterShown.set(row.name, q)
      el.hidden = q < 0
      if (q >= 0) /** @type {HTMLElement} */ (el.firstElementChild).style.transform = `scaleX(${q / 64})`
    }
  }

  const minSpan = () => Math.min(MIN_SPAN, bars)
  const spanNow = () => (spanWant ? clamp(spanWant, minSpan(), bars) : bars)
  const trackWidth = () => surface.size.width - NAME_W - MARGIN

  /**
   * @param {number} start
   * @param {number} span
   */
  function setView(start, span) {
    const sp = clamp(span, minSpan(), bars)
    spanWant = sp >= bars ? 0 : sp
    from = clamp(start, 0, bars - sp)
  }

  /**
   * Scale the span, keeping the bar at `anchor` (0 to 1 across the tracks) where it is.
   *
   * @param {number} factor over 1 shows more of the song
   * @param {number} anchor
   */
  function zoomAt(factor, anchor) {
    const span = spanNow()
    const next = clamp(span * factor, minSpan(), bars)
    setView(from + anchor * (span - next), next)
  }

  /** @param {number} clientX the pointer, as a 0 to 1 position across the tracks */
  const anchorAt = (clientX) => clamp((clientX - canvas.getBoundingClientRect().left - NAME_W) / trackWidth(), 0, 1)
  // from a button or key: round the playhead if it is in view, else the middle
  const anchorPlayhead = () => {
    const a = (at - from) / spanNow()
    return a >= 0 && a <= 1 ? a : 0.5
  }

  /** @param {number} dBars */
  function pan(dBars) {
    follow = false // moving by hand ends following
    setView(from + dBars, spanNow())
  }

  /** @type {import('./timeline-view.js').Commands} */
  const commands = {
    zoomIn: () => zoomAt(1 / ZOOM, anchorPlayhead()),
    zoomOut: () => zoomAt(ZOOM, anchorPlayhead()),
    fit: () => setView(0, bars),
    toggleFollow: () => {
      follow = !follow
    },
  }

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        // a pinch on a trackpad arrives as ctrl + wheel in most browsers
        e.preventDefault()
        zoomAt(Math.exp(e.deltaY * 0.005), anchorAt(e.clientX))
        return
      }
      const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0)
      if (dx && (e.shiftKey || Math.abs(dx) > Math.abs(e.deltaY))) {
        e.preventDefault()
        pan((dx / trackWidth()) * spanNow())
        return
      }
      if (maxScroll <= 0) return
      e.preventDefault()
      scrollY = clamp(scrollY + e.deltaY, 0, maxScroll)
    },
    { passive: false },
  )

  // Safari sends a pinch as gesture events, not as a wheel
  let gestureSpan = 0
  canvas.addEventListener('gesturestart', (/** @type {any} */ e) => {
    e.preventDefault()
    gestureSpan = spanNow()
  })
  canvas.addEventListener('gesturechange', (/** @type {any} */ e) => {
    e.preventDefault()
    if (e.scale > 0) zoomAt(gestureSpan / e.scale / spanNow(), anchorAt(e.clientX))
  })

  /** @param {KeyboardEvent} e */
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === '+' || e.key === '=') commands.zoomIn()
    else if (e.key === '-') commands.zoomOut()
    else if (e.key === '0') commands.fit()
    else if (e.key === 'f') commands.toggleFollow()
  }

  /**
   * @param {import('./timeline-model.js').Row[]} rows
   * @param {number} nParts
   * @param {TimelineFrame} s
   * @param {number} span the bars in view
   */
  function paint(rows, nParts, s, span) {
    const { width: W, height: H } = surface.size
    const left = NAME_W
    const right = W - MARGIN
    const trackW = right - left
    const x = (/** @type {number} */ bar) => left + ((bar - from) / span) * trackW
    const perBar = trackW / span
    const area = H - TOP - BOTTOM
    const rowH = Math.max(MIN_ROW, nParts ? area / nParts : area)
    maxScroll = Math.max(0, rowH * nParts - area)
    scrollY = clamp(scrollY, 0, maxScroll)
    els.root.style.setProperty('--row-h', `${rowH}px`)
    els.root.style.setProperty('--scroll', `${scrollY}px`)

    const last = from + span
    const first = Math.floor(from)
    quads.begin()

    // bar grid, under everything
    const barStep = niceStep(BAR_STEPS, perBar, 36)
    const firstStep = Math.ceil(from / barStep) * barStep
    for (let b = firstStep; b <= last; b += barStep) quads.rect(x(b), TOP, 1, area, grid)

    /** @type {import('./labels.js').Label[]} */
    const titles = []
    rows.forEach((row, i) => {
      const top = i * rowH - scrollY // from the top of the tracks
      if (top + rowH < 0 || top > area) return
      quads.rect(left, TOP + top + rowH - 1, W - left, 1, line)
      if (row.error || !row.ready) return

      const tone = tones[i % tones.length][row.name === s.muted ? 'muted' : 'on']
      const clipTop = TOP + top + 4
      const clipH = rowH - 9
      const inTop = clipTop + TITLE + 3
      const inH = clipH - TITLE - 8

      /** @type {([number, number] | null)[]} each clip's inside, where its notes may go: within the outline, a pixel clear of it */
      const inner = []
      for (const [k, [begin, end]] of row.clips.entries()) {
        // what shows of the clip, cut to the tracks
        const x0 = Math.max(left, x(begin))
        const x1 = Math.min(right, x(end))
        if (x1 <= x0) continue
        const cw = Math.max(2, x1 - x0 - 1)
        inner[k] = [x0 + 0.5 + EDGE + 1, x0 + 0.5 + cw - EDGE - 1]
        // the outline, and the body inside it (a clip too narrow for both is all outline)
        quads.rect(x0 + 0.5, clipTop, cw, clipH, tone.edge, 1, 4)
        if (cw > 2 * EDGE + 1)
          quads.rect(x0 + 0.5 + EDGE, clipTop + EDGE, cw - 2 * EDGE, clipH - 2 * EDGE, tone.body, 1, 4 - EDGE)
        // the bar lines, only inside the clip: a bar at the label step, and each bar when they are far enough apart
        for (let b = Math.floor(begin) + 1; b < end && b <= last; b++) {
          if (b < from) continue
          const labelled = b % barStep === 0
          if (labelled || (perBar >= MINOR_BAR && barStep > 1)) {
            quads.rect(x(b), clipTop + EDGE, 1, clipH - 2 * EDGE, LINE_OVER, labelled ? 0.09 : 0.04)
          }
        }
        if (cw > 56) titles.push({ text: row.name, x: x0 + 6, y: top + 4 + 2, width: cw - 12, color: tone.title })
      }

      // the notation, in the part's own light colour on the dark body, never over the outline
      const within = (/** @type {number} */ b0, /** @type {number} */ b1) =>
        inner[row.clips.findIndex(([begin, end]) => b0 < end && b1 > begin)] ?? null
      if (perBar < DENSE) {
        for (let b = first; b < last && b < row.hi.length; b++) {
          if (Number.isNaN(row.hi[b])) continue
          const room = within(b, b + 1)
          if (!room) continue
          const x0 = Math.max(room[0], x(b))
          const x1 = Math.min(room[1], x(b) + Math.ceil(perBar))
          if (x1 <= x0) continue
          const y1 = inTop + (1 - row.hi[b]) * (inH - 2)
          const y2 = inTop + (1 - row.lo[b]) * (inH - 2)
          quads.rect(x0, y1, x1 - x0, Math.max(2, y2 - y1 + 2), tone.note, 0.6)
        }
      } else {
        const h = row.pitched ? 3 : clamp(inH / Math.max(1, row.cats.length) - 1, 1.5, 5)
        for (const n of row.notes) {
          if (n.end < from || n.begin > last) continue
          const room = within(n.begin, n.end)
          if (!room) continue
          const x0 = Math.max(room[0], x(n.begin))
          const x1 = Math.min(room[1], x(Math.min(n.end, bars)))
          if (x1 <= x0) continue
          const y = inTop + (1 - rise(row, n.key)) * (inH - h)
          quads.rect(x0, y, Math.max(1, x1 - x0 - 0.5), h, tone.note, 0.95)
        }
      }
    })

    // looped play: what is outside the loop is dimmed
    // while a drag is on, its bars show as the loop would
    const live = dragging()
    const loop = live ? { from: live.lo, to: live.hi } : s.loop
    if (loop) {
      const dim = (/** @type {number} */ a, /** @type {number} */ b) => {
        const x0 = Math.max(left, x(a))
        const x1 = Math.min(right, x(b))
        if (x1 > x0) quads.rect(x0, TOP, x1 - x0, area, bg, 0.6)
      }
      dim(0, loop.from)
      dim(loop.to, bars)
    }
    quads.end()
    surface.render()

    titleLabels.set(titles)
    /** @type {import('./labels.js').Label[]} */
    const numbers = []
    for (let b = firstStep; b <= last && b < bars; b += barStep)
      numbers.push({ text: String(Math.round(b) + 1), x: x(b) + 4 })
    barLabels.set(numbers)
    /** @type {import('./labels.js').Label[]} */
    const seconds = []
    if (s.cps) {
      const secStep = niceStep(SEC_STEPS, trackW / (span / s.cps), 64)
      for (let t = Math.ceil(from / s.cps / secStep) * secStep; t * s.cps <= last; t += secStep) {
        seconds.push({ text: mmss(t).padStart(5, '0:'), x: x(t * s.cps) + 4 })
      }
    }
    timeLabels.set(seconds)

    // the loop's markers, when their bar is in view
    els.loopFrom.hidden = !loop || loop.from < from || loop.from > last
    els.loopTo.hidden = !loop || loop.to < from || loop.to > last
    if (loop) {
      els.loopFrom.style.transform = `translateX(${x(loop.from)}px)`
      els.loopTo.style.transform = `translateX(${x(loop.to) - 9}px)`
    }
  }

  const frameLoop = createLoop((time) => {
    const { width: W, height: H } = surface.size
    if (!W) return // not laid out yet (the canvas was just shown)
    const s = getState()
    latest = s
    // a track without BARS shows the playhead and a little past it, in steps
    bars = s.bars ?? Math.max(AHEAD, Math.ceil((s.now + AHEAD) / AHEAD) * AHEAD)
    at = s.bars ? s.now % s.bars : s.now

    if (s.track !== viewTrack) {
      viewTrack = s.track // another song starts from the whole of it
      spanWant = 0
      from = 0
    }
    const span = spanNow()
    // following: when the playhead runs out of the view (or the loop sends it back), the view moves to it
    if (follow && span < bars && (at < from || at > from + span * 0.9)) from = at - span * 0.1
    from = clamp(from, 0, bars - span)
    // a drag past the edge of the tracks scrolls the view (by hand, so it ends following) and the bars follow it
    const live = dragging()
    if (live) {
      const edge = canvas.getBoundingClientRect().left + NAME_W
      const over = live.x1 < edge ? live.x1 - edge : Math.max(0, live.x1 - (edge + trackWidth()))
      if (over) pan((over / trackWidth()) * span * 0.1)
      const picked = dragBars(live, live.x1)
      live.lo = picked.lo
      live.hi = picked.hi
    }
    timelineView.publish({ follow, zoomed: spanWant > 0, deep: span <= minSpan() })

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
      from,
      span,
      s.loop?.from,
      s.loop?.to,
      dragging()?.lo,
      dragging()?.hi,
      s.muted,
      s.cps,
    ].join('|')
    if (key !== drawn) {
      drawn = key
      paint(rows, s.lanes.length, s, span)
    }

    paintMeters(rows, s, time)

    // a scrub shows the playhead where the pointer has taken it, without waiting for the engine's next clock
    const head = drag?.scrub != null && !drag.picks ? drag.scrub : at
    const visible = !!shown && head <= shown.bars && head >= from && head <= from + span
    els.playhead.hidden = !visible
    if (visible)
      els.playhead.style.transform = `translateX(${NAME_W + ((head - from) / span) * (W - NAME_W - MARGIN)}px)`
  })

  let detach = () => {}
  return {
    start() {
      canvas.addEventListener('click', onRulerClick)
      canvas.addEventListener('pointerdown', onPointerDown)
      canvas.addEventListener('pointermove', onPointerMove)
      canvas.addEventListener('pointerup', onPointerUp)
      canvas.addEventListener('pointercancel', onPointerCancel)
      addEventListener('keydown', onEscape, true)
      addEventListener('keydown', onKey)
      detach = timelineView.attach(commands)
      frameLoop.start()
    },
    stop() {
      canvas.removeEventListener('click', onRulerClick)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.style.cursor = ''
      if (drag?.timer) clearTimeout(drag.timer)
      drag = null
      removeEventListener('keydown', onEscape, true)
      removeEventListener('keydown', onKey)
      detach()
      frameLoop.stop()
    },
  }
}
