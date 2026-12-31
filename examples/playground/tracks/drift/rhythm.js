// ── Rhythm: three lanes on the machines (packages/synths/machines.scd), keyed to the pad's C and B♭ ──
// C and B♭ are in all three chords (Cm9, A♭maj9, B♭maj9), so these can't clash with the pad however it
// moves. They follow the sub's dynamics (sub.js): in with the groove, thinning out as the pad swings
// behind and overhead, back with the second lap at bar 32
//   pulse: dsid, a pulse whose width sweeps, on the off-beats, a step above the sub's root
//   tick:  dsid's noise as a hat, 16ths with a little accent; the pitch sets how fast it clocks
//   bell:  dfm plucks that open bright and settle, in the dotted-8th echo the pad uses
import { note, gain } from '@strudel/core'
import '@d-studio-labs/core/machines'
import { arrangement } from '@d-studio-labs/core/arrange'

const BPM = 112
const BARS = 40
const { env } = arrangement(BARS)

// out until bar 4, in by 8, thinning with the pad (16–24), a trace overhead (24–32), back at 32
const level = env([0, 0], [4, 0], [8, 1], [16, 1], [24, 0.15], [32, 0.15], [36, 1.2], [40, 1])

export const pulse = note('<c2 eb2 bb1 c2>')
  .slow(2)
  .struct('~ x ~ x ~ x ~ x')
  .sound('dsid')
  .wave(2)
  .pw(0.5)
  .pwrate(0.4)
  .lpf(520)
  .clip(0.2)
  .gain(0.28)
  .mul(gain(level))
  .pan(0.5)
  .orbit(6)

export const tick = note('c7*16')
  .sound('dsid')
  .wave(4)
  .hpf(5500)
  .clip(0.04)
  .gain('[0.32 0.1 0.18 0.1]*4')
  .mul(gain(level))
  .pan(0.6)
  .orbit(7)

export const bell = note('[c4 ~ bb3 ~ ~ c5 ~ bb4]')
  .sound('dfm')
  .fm(3)
  .fmh(3.5)
  .fmdecay(0.35)
  .clip(0.5)
  .gain(0.09)
  .mul(gain(level))
  .delay(0.5)
  .delaytime((60 / BPM) * 0.75)
  .delayfeedback(0.4)
  .room(0.3)
  .roomsize(0.9)
  .pan(0.4)
  .orbit(8)
