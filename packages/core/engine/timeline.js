// @ts-nocheck — legacy, typed when it is ported to the React display (#35-#37)
// ── Timeline: the whole song at once, one row per part, read-only ──
// Clips are the bars where a part sounds; its notes are drawn inside them. Fit-to-width.
import { createScan, rise } from './timeline-model.js'
import { mmss, position } from './time.js'

const HEAD = 44 // the toolbar: song, time, position, BPM, key
const NAME_W = 190 // the track headers
const RULER = 26 // the bar numbers
const FOOT = 26 // the minutes and seconds
const TOP = HEAD + RULER
const MARGIN = 14
const MIN_ROW = 56
const TITLE = 17 // a clip's name, above its notes
// clips are solid, as in a DAW; the first is the purple of the design
const CLIPS = ['#6f5bde', '#2f9bb5', '#d1783c', '#4f9d69', '#b5538f', '#9a8a2f', '#5a74d6', '#8a6f5a']
const PANEL = '#161616'
const INK = '#e8e6e1'
const DIM = '#8a8780'
const BLUE = '#3f7cff'
const AHEAD = 32 // a track without BARS: bars shown past the playhead
const DENSE = 6 // under this many px a bar, draw each bar's pitch range instead of its notes
const STEP_MS = 8 // query time per frame while a song is being read

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

// the first of these that leaves labels `gap` px apart
const niceStep = (steps, perUnit, gap) => steps.find((s) => s * perUnit >= gap) ?? steps[steps.length - 1]
const BAR_STEPS = [1, 2, 4, 8, 16, 32, 64, 128]
const SEC_STEPS = [5, 10, 15, 30, 60, 120, 300, 600]

/**
 * Draw every part's clips and notes across the song, with the playhead, every animation frame.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {() => {
 *   lanes: [string, import('@strudel/core').Pattern][],
 *   track: string | null,
 *   title: string,
 *   time: string,
 *   bpm: number | null,
 *   key: string | null,
 *   now: number,
 *   bars: number | null,
 *   cps: number,
 *   loop: { from: number, to: number } | null,
 *   muted: string | null,
 *   onPosition: (position: string) => void,
 * }} getState read once per frame; `now` is the song bar
 * @returns {{ start: () => void, stop: () => void }}
 */
export function createTimeline(canvas, getState) {
  const ctx = canvas.getContext('2d')
  const layer = document.createElement('canvas') // everything but the playhead, redrawn only when it changes
  const lctx = layer.getContext('2d')
  let dpr = 1
  let W = 0
  let H = 0
  let job = null // the song being read: { id, track, lanes, bars, scan }
  let jobs = 0
  let shown = null // the last song read in full (or the first one, while it is read)
  let scrollY = 0
  let maxScroll = 0
  let drawn = ''
  let raf = 0

  function resize() {
    dpr = window.devicePixelRatio || 1
    const r = canvas.getBoundingClientRect()
    W = r.width
    H = r.height
    for (const c of [canvas, layer]) {
      c.width = Math.round(W * dpr)
      c.height = Math.round(H * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  new ResizeObserver(resize).observe(canvas)

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (maxScroll <= 0) return
      e.preventDefault()
      scrollY = clamp(scrollY + e.deltaY, 0, maxScroll)
    },
    { passive: false },
  )

  const FONT = '11px ui-monospace, SFMono-Regular, Menlo, monospace'

  function paint(rows, bars, s) {
    const c = lctx
    const grid = css('--grid')
    const line = '#232323'
    const trackW = W - NAME_W - MARGIN
    const x = (bar) => NAME_W + (bar / bars) * trackW
    const perBar = trackW / bars
    const area = H - TOP - FOOT
    const rowH = Math.max(MIN_ROW, rows.length ? area / rows.length : area)
    maxScroll = Math.max(0, rowH * rows.length - area)
    scrollY = clamp(scrollY, 0, maxScroll)

    c.clearRect(0, 0, W, H)
    c.font = FONT
    c.textBaseline = 'alphabetic'

    // bar grid, under everything
    const barStep = niceStep(BAR_STEPS, perBar, 36)
    c.fillStyle = grid
    for (let b = 0; b <= bars; b += barStep) c.fillRect(x(b), TOP, 1, area)

    // rows
    c.save()
    c.beginPath()
    c.rect(0, TOP, W, area)
    c.clip()
    rows.forEach((row, i) => {
      const top = TOP + i * rowH - scrollY
      if (top + rowH < TOP || top > TOP + area) return
      const color = CLIPS[i % CLIPS.length]
      const muted = row.name === s.muted
      const fade = muted ? 0.4 : 1

      // the track header
      c.fillStyle = PANEL
      c.fillRect(0, top, NAME_W, rowH)
      c.fillStyle = line
      c.fillRect(0, top + rowH - 1, W, 1)
      c.fillStyle = color
      c.fillRect(0, top, 3, rowH - 1)
      c.globalAlpha = fade
      c.fillStyle = DIM
      c.fillText(String(i + 1), 14, top + 22)
      c.fillStyle = INK
      c.font = `12px ${FONT.slice(5)}`
      c.fillText(row.name.slice(0, 18), 32, top + 22)
      c.font = FONT
      if (muted) {
        c.fillStyle = DIM
        c.fillText('live keys', 32, top + 38)
      }
      c.globalAlpha = 1

      if (row.error || !row.ready) {
        c.fillStyle = row.error ? css('--error') : DIM
        c.fillText(row.error ?? 'reading…', NAME_W + 10, top + 24)
        return
      }

      const clipTop = top + 4
      const clipH = rowH - 9
      const inTop = clipTop + TITLE + 3
      const inH = clipH - TITLE - 8
      c.globalAlpha = fade
      for (const [from, to] of row.clips) {
        const cx = x(from) + 0.5
        const cw = Math.max(2, x(to) - x(from) - 1)
        c.beginPath()
        c.roundRect(cx, clipTop, cw, clipH, 4)
        c.fillStyle = color
        c.fill()
        c.strokeStyle = 'rgb(255 255 255 / 0.85)'
        c.lineWidth = 1
        c.stroke()
        if (cw > 56) {
          c.fillStyle = '#fff'
          c.fillText(row.name.slice(0, Math.floor((cw - 12) / 7)), cx + 6, clipTop + 13)
        }
      }

      // the notation, dark on the clip
      c.fillStyle = 'rgb(10 8 30 / 0.55)'
      if (perBar < DENSE) {
        for (let b = 0; b < bars; b++) {
          if (Number.isNaN(row.hi[b])) continue
          const y1 = inTop + (1 - row.hi[b]) * (inH - 2)
          const y2 = inTop + (1 - row.lo[b]) * (inH - 2)
          c.fillRect(x(b), y1, Math.ceil(perBar), Math.max(2, y2 - y1 + 2))
        }
      } else {
        const h = row.pitched ? 3 : clamp(inH / Math.max(1, row.cats.length) - 1, 1.5, 5)
        for (const n of row.notes) {
          const y = inTop + (1 - rise(row, n.key)) * (inH - h)
          c.fillRect(x(n.begin), y, Math.max(1, x(Math.min(n.end, bars)) - x(n.begin) - 0.5), h)
        }
      }
      c.globalAlpha = 1
    })
    c.restore()

    // looped play: what is outside the loop is dimmed
    const loop = s.loop
    if (loop) {
      c.fillStyle = 'rgb(10 10 10 / 0.6)'
      c.fillRect(x(0), TOP, Math.max(0, x(loop.from) - x(0)), area)
      c.fillRect(x(loop.to), TOP, Math.max(0, x(bars) - x(loop.to)), area)
    }

    // the bar ruler: numbers with a tick under each
    c.fillStyle = DIM
    for (let b = 0; b < bars; b += barStep) {
      c.fillText(String(b + 1), x(b) + 4, HEAD + 17)
      c.fillRect(x(b), HEAD + RULER - 8, 1, 8)
    }
    if (loop) {
      c.fillStyle = BLUE
      for (const [bar, dir] of [
        [loop.from, 1],
        [loop.to, -1],
      ]) {
        const px = x(bar)
        c.beginPath()
        c.moveTo(px, HEAD + 3)
        c.lineTo(px + dir * 9, HEAD + 3)
        c.lineTo(px, HEAD + 14)
        c.fill()
      }
    }

    // the time ruler
    c.fillStyle = PANEL
    c.fillRect(0, H - FOOT, W, FOOT)
    if (s.cps) {
      const total = bars / s.cps
      const secStep = niceStep(SEC_STEPS, trackW / total, 64)
      c.fillStyle = DIM
      for (let t = 0; t <= total; t += secStep) {
        const px = NAME_W + (t / total) * trackW
        c.fillRect(px, H - FOOT, 1, 5)
        c.fillText(mmss(t).padStart(5, '0:'), px + 4, H - 9)
      }
    }
  }

  // the toolbar, every frame: the song, then the clock, then the tempo
  function toolbar(s, pos) {
    ctx.fillStyle = PANEL
    ctx.fillRect(0, 0, W, HEAD)
    ctx.fillStyle = '#232323'
    ctx.fillRect(0, HEAD - 1, W, 1)
    ctx.textBaseline = 'middle'
    ctx.font = `600 13px ${FONT.slice(5)}`
    ctx.fillStyle = INK
    ctx.fillText('D-Studio', 18, HEAD / 2)
    ctx.font = `12px ${FONT.slice(5)}`
    ctx.fillStyle = DIM
    ctx.fillText(s.title, 108, HEAD / 2)
    // centre: time and position
    ctx.fillStyle = INK
    ctx.textAlign = 'center'
    ctx.fillText(s.time, W / 2 - 70, HEAD / 2)
    ctx.fillText(pos, W / 2 + 70, HEAD / 2)
    // right: tempo, signature, key
    ctx.textAlign = 'right'
    const right = [s.bpm ? `${s.bpm} BPM` : '', '4/4', s.key ?? ''].filter(Boolean)
    let rx = W - 18
    for (const part of right.reverse()) {
      ctx.fillText(part, rx, HEAD / 2)
      rx -= ctx.measureText(part).width + 24
    }
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
  }

  function frame() {
    if (!W) {
      // not laid out yet (the canvas was just shown): nothing to draw, try again
      raf = requestAnimationFrame(frame)
      return
    }
    const s = getState()
    // a track without BARS shows the playhead and a little past it, in steps
    const bars = s.bars ?? Math.max(AHEAD, Math.ceil((s.now + AHEAD) / AHEAD) * AHEAD)

    if (shown && shown.track !== s.track) shown = null // another song: don't show the old one while it is read
    if (!job || job.lanes !== s.lanes || job.bars !== bars) {
      job = { id: ++jobs, track: s.track, lanes: s.lanes, bars, scan: createScan(s.lanes, bars) }
    }
    if (!job.scan.done) job.scan.step(STEP_MS)
    if (job.scan.done || !shown) shown = job

    const rows = shown?.scan.rows ?? []
    const readyRows = rows.reduce((n, r) => n + (r.ready ? 1 : 0), 0)
    const key = [W, H, dpr, shown?.id, readyRows, shown?.bars, scrollY, s.loop?.from, s.loop?.to, s.muted, s.cps].join(
      '|',
    )
    if (shown && key !== drawn) {
      drawn = key
      paint(rows, shown.bars, s)
    }

    const at = s.bars ? s.now % s.bars : s.now
    const pos = position(at)
    ctx.clearRect(0, 0, W, H)
    ctx.drawImage(layer, 0, 0, W, H)
    if (shown && at <= shown.bars) {
      const px = NAME_W + (at / shown.bars) * (W - NAME_W - MARGIN)
      ctx.fillStyle = '#fff'
      ctx.fillRect(px, HEAD + 4, 1.5, H - HEAD - FOOT - 4)
      ctx.beginPath()
      ctx.arc(px + 0.75, HEAD + 7, 5, 0, Math.PI * 2)
      ctx.fill()
    }
    toolbar(s, pos)
    s.onPosition(pos)
    raf = requestAnimationFrame(frame)
  }

  return {
    start() {
      if (!raf) raf = requestAnimationFrame(frame)
    },
    stop() {
      cancelAnimationFrame(raf)
      raf = 0
    },
  }
}
