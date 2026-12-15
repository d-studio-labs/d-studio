// ── Bass: a held sub under a driven sixteenth sequence, and a solo ──
// The sub (dsub) holds each chord root for its length (song.js) from the build on (bar 16). The
// sequence, from bar 24, is the machine: dbass (saw and pulse with the sub sine under it) on the
// root, every sixteenth, no octave jumps, the downbeats stronger, the filter snapping open on
// each note (`.lpenv`) and closing (`.lpdecay`), then the orbit's drive (superdirt/drive.scd) on
// the whole sound: grit. Both on orbit 2, ducked by the kick.
//
// The solo, bars 96–104: the machine breaks loose. Everything else steps out (song.js) except the
// kick and the drone, and the bass plays a riff on the chord's low tones instead of the root:
// leaps, syncopation and a few holds, the same voice and the same drive. Its notes stay on the
// root and below it, never climbing: five tones a chord (root, a third above, two notes below,
// and the fifth) and a different pattern for most bars. The filter opens over the eight bars
// (`.lpf` 400 to 2200 Hz) while the EQ's mid peak (eq.js) sweeps with it, and the last bar settles
// back onto the root before the groove returns at 104.
import { stack } from '@strudel/core'
import { chord, during, env, roots, WHEN } from './song.js'

const sub = roots(1)
  .sound('dsub')
  .voice(0.3)
  .legato(1)
  .gain(0.2)
  .orbit(2)
  .apply(during(...WHEN.sub))

const sequence = roots(2)
  .struct('x*16')
  .sound('dbass')
  .voice(1)
  .legato(0.45)
  .lpf(380)
  .lpq(5)
  .lpenv(2.5)
  .lpdecay(0.08)
  .gain('[0.26 0.15 0.19 0.15]*4')
  .orbit(2)
  .apply(during(...WHEN.sequence))

// the solo's tones, per chord: only the chord's root and its fifth, as everywhere else in the track
// (no thirds): the root, the fifth below it, the octave above the root, and the fifth above it
const TONES = [
  ['f2', 'c2', 'f3', 'c3'],
  ['eb2', 'bb1', 'eb3', 'bb2'],
  ['db2', 'ab1', 'db3', 'ab2'],
]
const tones = chord(TONES)

// the riffs, sixteen steps each, as indices into the chord's tones: one to anchor, one with more
// movement, one syncopated, and a last one that dies away onto the root
const RIFF = {
  anchor: '0 0 ~ 0 1 ~ 0 3 ~ 0 0 ~ 2 ~ 3 0',
  moving: '0 ~ 1 0 ~ 2 0 ~ 3 ~ 0 1 ~ 3 1 ~',
  synco: '0 ~ ~ 0 ~ 2 ~ 0 1 ~ 0 ~ 3 ~ 2 ~',
  settle: '0 ~ 1 ~ 3 ~ 2 ~ 3 ~ 0 ~ ~ ~ 0 ~',
}

const solo = tones
  .arp(
    `<${[RIFF.anchor, RIFF.moving, RIFF.anchor, RIFF.synco, RIFF.anchor, RIFF.moving, RIFF.synco, RIFF.settle].map((r) => `[${r}]`).join(' ')}>`,
  )
  .sound('dbass')
  .voice(1)
  .legato(0.55)
  .lpf(env([96, 400], [104, 2200]))
  .lpq(8)
  .lpenv(3)
  .lpdecay(0.1)
  .gain('[0.36 0.22 0.3 0.22]*4')
  .orbit(2)
  .apply(during(...WHEN.solo))

// The soft bass, the first 16 bars: the same roots and the same sub, but undriven and rounder
// (`.voice(0.5)` for a second harmonic that still shows on small speakers), swelling in and out
// of each chord. The kick brings in the held sub above (16).
const soft = roots(1)
  .sound('dsub')
  .voice(0.5)
  .legato(1)
  .attack(1)
  .release(1.2)
  .gain(0.16)
  .orbit(2)
  .apply(during(...WHEN.softbass))

export const bass = stack(stack(sub, sequence, solo).drive(0.45), soft)
