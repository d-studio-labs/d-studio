// ── Soft pad: the drone's upper voice ──
// dpadmain (synths/d-studio.scd): two saws and a breath of pink noise, chorused, through a
// slow 24 dB low-pass kept low so it stays round and soft. It sings the root, the fourth and the
// fifth of each chord (softChords in song.js): suspended, no third, so the harmony stays bare
// fifths and the saw sequence's notes (the root, its half step, the fourth, the fifth) all sit
// inside it. It swells in and out of each chord, sits in the octave above the drone, and is ducked
// by the kick. Placed round your head (space.js). Plays from the first bar to the end, except the
// bass solo (96–104).
import { createParam } from '@strudel/core'
import { softChords, during, WHEN } from './song.js'
import { around } from './space.js'

// dpadmain's own controls (synths/d-studio.scd); its cutoff is `.lpf`
for (const name of ['noise', 'vibrato', 'chorus', 'lfohz', 'lfodepth']) createParam(name)

export const softpad = around(
  softChords
    .sound('dpadmain')
    .detune(0.12)
    .noise(0.08)
    .lpf(700)
    .lfohz(0.05)
    .lfodepth(0.5)
    .vibrato(0.04)
    .chorus(0.7)
    .legato(1)
    .attack(1.5)
    .release(2)
    .hpf(180)
    .gain(0.12)
    .room(0.4)
    .roomsize(3)
    .orbit(9)
    .apply(during(...WHEN.softpad)),
)
