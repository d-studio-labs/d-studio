// ── Brass: one hit on the one ──
// Not a disco stab: a single heavy hit on the first beat of each new chord (CHORD_STARTS in
// song.js: three a loop), bare fifths with the octave. A brass section is a swell, not a pluck:
// the filter opens over about 30 ms (`.lpattack`), then closes (`.lpdecay`) while the note is
// already gone. dsaw (five detuned saws, no filter of its own) through that envelope. No synth of
// its own: the filter envelope is d-modules.scd's. In the late groove (48–64) and the return.
import { gate } from '@d-studio-labs/core/mod'
import { CHORD_STARTS, fifths, during, WHEN } from './song.js'

export const brass = fifths
  .struct('x')
  .apply(gate((cycle) => CHORD_STARTS.includes(cycle % 8)))
  .sound('dsaw')
  .detune(0.12)
  .legato(0.3)
  .lpf(600)
  .lpq(2)
  .lpenv(4)
  .lpattack(0.03)
  .lpdecay(0.3)
  .hpf(150)
  .pan(0.6)
  .gain(0.12)
  .room(0.2)
  .roomsize(2)
  .orbit(10)
  .apply(during(...WHEN.brass))
