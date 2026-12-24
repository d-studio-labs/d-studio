// ── The master bus's peak and loudness, from SuperCollider's /meter ──
// superdirt/master.scd sends a few times a second: the sample peak before the limiter and after it (the
// loudest sample since the last message), and the K-weighted loudness, an estimate over about 3 s without
// gating (that is what short-term LUFS is). This keeps the peak for a few seconds, which is what a person
// reads, and says what the header's pill shows.

/** ms the loudest peak is held */
const HOLD_MS = 3000
/** ms without a message after which there is no meter (dirt stopped, or never ran) */
const STALE_MS = 1000
/** ms a limiter reduction stays lit after the message that carried it */
const LIMITING_MS = 500
/** the limiter's ceiling in dB (master.scd) */
const CEILING_DB = -1
/** a reduction smaller than this is the limiter resting its hand on the signal, not working */
const REDUCTION_MIN_DB = 0.1
/** dB: a peak below this, or a loudness below −70 LUFS (the gate EBU R128 uses), reads as silence */
const PEAK_FLOOR = -90
const LUFS_FLOOR = -70
/** ms: the pill is recomputed at most this often; the frame loop asks 60 times a second */
const REFRESH_MS = 100

/**
 * @typedef {object} MeterReadout what the header's pill shows
 * @property {boolean} live a message arrived lately
 * @property {string} peak sample peak over the last 3 s in dBFS, e.g. '-3.1'
 * @property {string} lufs short-term loudness, e.g. '-14.2'
 * @property {boolean} limiting the limiter is reducing the signal
 * @property {string} detail the pill's tooltip: headroom, and the limiter's reduction when it works
 */

/** @type {MeterReadout} */
const OFF = Object.freeze({ live: false, peak: '', lufs: '', limiting: false, detail: '' })

/** @param {number} amplitude @returns {number} */
const db = (amplitude) => (amplitude > 0 ? 20 * Math.log10(amplitude) : -Infinity)
/** @param {number} v dB @param {number} floor @returns {string} */
const shown = (v, floor) => (v <= floor ? '-∞' : v.toFixed(1))

/**
 * @typedef {object} Meter
 * @property {(pre: number, post: number, lufs: number, now: number) => void} push one /meter message:
 *   peaks as amplitudes (0 to 1), loudness in LUFS, `now` in ms
 * @property {(now: number) => MeterReadout} readout what to show at `now` (ms); the same object until
 *   something it says changes, so a caller can compare by value
 */

/** @returns {Meter} */
export function createMeter() {
  /** @type {{ t: number, pre: number, post: number }[]} */
  let blocks = []
  let lufs = -Infinity
  let heard = -Infinity
  let made = -Infinity
  let last = OFF

  /** @param {number} now @returns {MeterReadout} */
  function compute(now) {
    if (now - heard > STALE_MS) return OFF
    let post = 0
    let pre = 0
    for (const b of blocks) {
      if (now - b.t >= HOLD_MS) continue
      if (b.post > post) post = b.post
      if (now - b.t < LIMITING_MS && b.pre > pre) pre = b.pre
    }
    const peakDb = db(post)
    const reduction = db(pre) - CEILING_DB
    const limiting = reduction > REDUCTION_MIN_DB
    const detail = [
      'sample peak, held 3 s',
      peakDb > PEAK_FLOOR ? `headroom ${(-peakDb).toFixed(1)} dB` : null,
      'loudness: short-term estimate, K-weighted over about 3 s',
      limiting ? `limiter reducing ${reduction.toFixed(1)} dB` : null,
    ]
      .filter(Boolean)
      .join(' · ')
    const next = { live: true, peak: shown(peakDb, PEAK_FLOOR), lufs: shown(lufs, LUFS_FLOOR), limiting, detail }
    // keep the identity while nothing it says has changed
    return last.live &&
      last.peak === next.peak &&
      last.lufs === next.lufs &&
      last.limiting === next.limiting &&
      last.detail === next.detail
      ? last
      : next
  }

  return {
    push(pre, post, loudness, now) {
      blocks = blocks.filter((b) => now - b.t < HOLD_MS)
      blocks.push({ t: now, pre, post })
      lufs = loudness
      heard = now
      made = -Infinity // say what this message says on the next frame
    },
    readout(now) {
      if (now - made >= REFRESH_MS) {
        last = compute(now)
        made = now
      }
      return last
    },
  }
}
