// ── Timeline model: where each part sounds across the song, and its notes ──
// Pure (no DOM): the view reads `rows` as they fill in.
import { keyOf } from '../../../../../engine/key-of.js'

/**
 * @typedef {{ begin: number, end: number, key: number | string }} Note
 *
 * @typedef {object} Row
 * @property {string} name
 * @property {Note[]} notes
 * @property {[number, number][]} clips runs of contiguous bars that hold an event
 * @property {boolean} pitched every key is a pitch (else sample names)
 * @property {number} min lowest pitch
 * @property {number} max highest pitch
 * @property {string[]} cats sample names, sorted
 * @property {Float32Array} lo per bar, the lowest `rise` (NaN where empty)
 * @property {Float32Array} hi per bar, the highest `rise` (NaN where empty)
 * @property {number[]} orbits the SuperDirt orbits its events play on: its sound is measured there
 * @property {string | null} error why the part could not be queried
 * @property {boolean} ready every bar is queried (or it failed)
 */

/**
 * The 0..1 height of a key in its row (1 is the top): pitch by range, sample names by order.
 *
 * @param {Row} row
 * @param {number | string} key
 * @returns {number}
 */
export const rise = (row, key) => {
  if (row.pitched) return row.max > row.min ? (Number(key) - row.min) / (row.max - row.min) : 0.5
  const n = row.cats.length
  return n > 1 ? 1 - row.cats.indexOf(String(key)) / (n - 1) : 0.5
}

const CHUNK = 4 // bars per query

/** @param {string} name @param {number} bars @returns {Row} */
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
  orbits: [],
  error: null,
  ready: false,
})

/**
 * Everything derived from a row's notes, once all its bars are queried.
 *
 * @param {Row} row
 * @param {number} bars
 */
function finish(row, bars) {
  row.pitched = row.notes.length > 0 && row.notes.every((n) => typeof n.key === 'number')
  for (const n of row.notes) {
    if (row.pitched) {
      row.min = Math.min(row.min, /** @type {number} */ (n.key))
      row.max = Math.max(row.max, /** @type {number} */ (n.key))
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
 * @param {[string, import('../../../store/store.types.js').Pattern][]} lanes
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
            const orbit = Number(h.value?.orbit ?? 0)
            if (!row.orbits.includes(orbit)) row.orbits.push(orbit)
          }
          from += CHUNK
        } catch (err) {
          row.notes = []
          row.error = /** @type {Error} */ (err).message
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
