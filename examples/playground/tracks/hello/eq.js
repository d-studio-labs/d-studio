// ── The EQ, chained on top of the whole mix ──
// `master(p)` puts the same four-band EQ (superdirt/eq.scd) on a part. The values are
// signals that follow the song (song.js), so the EQ moves as the arrangement does.
// Every part carries it, and `conductor` is a silent tick on every orbit that keeps them
// all in step: an orbit keeps the last value it was sent, and a drone that plays once in four
// bars would otherwise leave its orbit on a stale EQ between its notes.
//
//   low   low shelf at 120 Hz     mud  250 Hz peak     mid  peak that moves (midfreq/midq)
//   air   high shelf at 8 kHz
import { gain, sound, stack } from '@strudel/core'
import '@d-studio-labs/core/fx'
import { env } from './song.js'

// a frequency envelope: points are [bar, Hz], moved in octaves so a sweep sounds even
const hz = (...points) => env(...points.map(([bar, f]) => [bar, Math.log2(f)])).fmap((x) => 2 ** x)

// a step is two points a hair apart; the EQ's own 0.1 s lag rounds it off
const step = (bar, from, to) => [
  [bar - 0.02, from],
  [bar, to],
]

// the shape of it, in dB: closed and dark in the fog, opening through the build and the groove,
// squeezed down to a telephone for the breakdown (64–80), then open and heavy, and out
const low = env([0, -8], [16, -2], [32, 2], ...step(64, 2, -24), [78, -24], [80, 3], [88, 4], [112, 4], [128, -8])
const mud = env([0, 0], [16, 0], [20, -3], [128, -3])
const air = env(
  [0, -16],
  [16, -10],
  [32, -4],
  [48, -4],
  ...step(64, -4, -24),
  [78, -24],
  [80, -3],
  [112, -3],
  [128, -16],
)

// the mid peak: off until the late groove, then a narrow bump that rises through the spectrum (a
// wah) over bars 48–64; in the breakdown it is the telephone's honk, and it relaxes as the mix
// opens (80). A second, shorter sweep in the return (96–112).
const mid = env([0, 0], [48, 0], [50, 6], ...step(64, 6, 9), [78, 9], [80, 0], [96, 0], [98, 5], ...step(112, 5, 0))
const midfreq = hz([0, 400], [48, 400], [64, 3500], [64.02, 1100], [78, 1100], [80, 1000], [96, 400], [112, 3500])
const midq = env([0, 1], [48, 3], ...step(64, 3, 1.5), [80, 1], [96, 3], [112, 3])

// the whole mix breathes in over the first eight bars and out over the last eight. It starts above
// zero: a note is given the level where it starts, and the drone's first note is four bars long
const fade = env([0, 0.35], [8, 1], [120, 1], [128, 0])

/**
 * The song's EQ, and its fade in and out, on one part. A steady bed (the tape hiss) takes the
 * EQ without the fade: a level that is read once per note would step it every bar.
 *
 * @param {import('@strudel/core').Pattern} p
 * @param {{ fades?: boolean }} [options]
 */
export const master = (p, { fades = true } = {}) => {
  const eq = p.eqlow(low).eqmud(mud).eqmid(mid).eqmidfreq(midfreq).eqmidq(midq).eqair(air)
  return fades ? eq.mul(gain(fade)) : eq
}

/** One silent tick, eight a bar, on every orbit the song uses. */
export const conductor = (orbits) => stack(...orbits.map((o) => master(sound('dclick*8').gain(0).orbit(o))))
