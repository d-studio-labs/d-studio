// @ts-nocheck — legacy, typed when it is ported to the React display (#35-#37)
// ── Timeline model: where each part sounds across the song, and its notes ──
// Pure (no DOM), so the display and a Node script can both run it.
import { keyOf } from './key-of.js'

/**
 * @typedef {{ begin: number, end: number, key: number | string }} Note
 * @typedef {{
 *   name: string,
 *   notes: Note[],
 *   clips: [number, number][],
 *   pitched: boolean,
 *   min: number,
 *   max: number,
 *   cats: string[],
 *   lo: Float32Array,
 *   hi: Float32Array,
 *   error: string | null,
 *   ready: boolean,
 * }} Row
 */

/** The 0..1 height of a key in its row (1 is the top): pitch by range, sample names by order. */
export const rise = (row, key) => {
  if (row.pitched) return row.max > row.min ? (key - row.min) / (row.max - row.min) : 0.5
  const n = row.cats.length
  return n > 1 ? 1 - row.cats.indexOf(String(key)) / (n - 1) : 0.5
}

const CHUNK = 4 // bars per query

const blank = (name, bars) => ({
  name,
  notes: [],
  clips: [],
  pitched: false,
  min: Infinity,
  max: -Infinity,
  cats: [],
  lo: new Float32Array(bars).fill(NaN),
  hi: new Float32Array(bars).fill(NaN),
  error: null,
  ready: false,
})

/** Everything derived from a row's notes, once all its bars are queried. */
function finish(row, bars) {
  row.pitched = row.notes.length > 0 && row.notes.every((n) => typeof n.key === 'number')
  for (const n of row.notes) {
    if (row.pitched) {
      row.min = Math.min(row.min, n.key)
      row.max = Math.max(row.max, n.key)
    } else if (!row.cats.includes(String(n.key))) row.cats.push(String(n.key))
  }
  if (!row.pitched) row.cats.sort()

  const covered = new Uint8Array(bars)
  for (const n of row.notes) {
    const first = Math.max(0, Math.floor(n.begin))
    const last = Math.min(bars - 1, Math.max(first, Math.ceil(n.end) - 1))
    for (let b = first; b <= last; b++) covered[b] = 1
    const r = rise(row, n.key)
    if (first < bars) {
      row.lo[first] = Number.isNaN(row.lo[first]) ? r : Math.min(row.lo[first], r)
      row.hi[first] = Number.isNaN(row.hi[first]) ? r : Math.max(row.hi[first], r)
    }
  }
  for (let b = 0; b < bars;) {
    if (!covered[b]) b++
    else {
      const from = b
      while (b < bars && covered[b]) b++
      row.clips.push([from, b])
    }
  }
  row.ready = true
}

/**
 * Query every part over bars [0, bars), a few bars at a time, so a big song never stalls a
 * frame: call `step(ms)` until `done`. A part's row fills in once all its bars are queried.
 * A clip is a run of contiguous bars that hold an event; a note spanning bars marks each bar
 * it covers. Every event counts, gain 0 included. `lo`/`hi` are per-bar min and max of
 * `rise` (NaN where empty), for a zoomed-out summary.
 *
 * @param {[string, import('@strudel/core').Pattern][]} lanes
 * @param {number} bars
 * @returns {{ rows: Row[], done: boolean, step: (ms: number) => void }}
 */
export function createScan(lanes, bars) {
  const rows = lanes.map(([name]) => blank(name, bars))
  let part = 0
  let from = 0
  return {
    rows,
    get done() {
      return part >= rows.length
    },
    step(ms) {
      const stop = performance.now() + ms
      while (part < rows.length && performance.now() < stop) {
        const row = rows[part]
        try {
          for (const h of lanes[part][1].queryArc(from, Math.min(from + CHUNK, bars))) {
            if (!h.whole || !h.hasOnset()) continue
            row.notes.push({ begin: Number(h.whole.begin), end: Number(h.whole.end), key: keyOf(h.value) })
          }
          from += CHUNK
        } catch (err) {
          row.notes = []
          row.error = err.message
          from = bars
        }
        if (from >= bars) {
          if (!row.error) finish(row, bars)
          else row.ready = true
          part++
          from = 0
        }
      }
    },
  }
}

/** All of it at once (scripts, tests). */
export function scan(lanes, bars) {
  const s = createScan(lanes, bars)
  s.step(Infinity)
  return s.rows
}
