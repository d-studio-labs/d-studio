// Where the playhead is while the engine's last sent notes play out after a pause, like a record slowing down.
//
// The audio runs at the song's speed to the end of what was sent. The playhead starts out the same, and only the
// last DECEL_S seconds of that run ease to a stop (a steady slowing: speed goes from the song's to nothing). It
// cannot do that and arrive when the audio does, so it stops up to DECEL_S after the last note: that is the price of
// a stop that is not dead flat.

/** The seconds of the run to the end that slow down. */
export const DECEL_S = 0.3

/**
 * @typedef {object} Line which cycle sounds when, as the engine's anchor says, and the cycle the stretch it belongs
 *   to started on (the playhead waited there until the stretch's first notes sounded)
 * @property {number} cycle
 * @property {number} at unix seconds
 * @property {number} cps
 * @property {number | null} [floor]
 */

/**
 * The cycle the playhead shows at unix time `t`, for notes that end at cycle `end`.
 * @param {Line} line
 * @param {number} end the cycle the last sent note ends on
 * @param {number} t
 */
export function follow(line, end, t) {
  const lo = line.floor ?? -Infinity
  const raw = Math.max(line.cycle + (t - line.at) * line.cps, lo)
  const start = Math.max(end - DECEL_S * line.cps, lo) // where the slowing begins
  if (raw <= start) return raw
  const span = end - start
  if (span <= 0) return Math.min(raw, end)
  const entered = line.at + (start - line.cycle) / line.cps // when the line passes `start`
  const s = Math.min(((t - entered) * line.cps) / span, 2) // the span's length, in the time the audio takes for it
  return start + span * (s - (s * s) / 4)
}
