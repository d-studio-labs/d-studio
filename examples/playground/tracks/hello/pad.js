// ── Drone: the chords as a cold drone ──
// dbasspad (synths/d-studio.scd): five saws through a slowly moving 24 dB low-pass and a soft
// clip, on bare fifths, no third: dark, not sad. It swells in and out of each chord (`.attack`,
// `.release`) with no shimmer, no chorus, no phaser, and little room. High-passed at 100 Hz, above
// the sub. Round your head (space.js); the kick ducks it (drums.js).
import { createParam } from '@strudel/core'
import { droneChords } from './song.js'
import { around } from './space.js'

// dbasspad's own controls (synths/d-studio.scd)
createParam('bright')
createParam('lfohz')
createParam('lfodepth')

export const pad = around(
  droneChords
    .sound('dbasspad')
    .detune(0.1)
    .bright(320)
    .lfohz(0.04)
    .lfodepth(0.6)
    .legato(1)
    .attack(1.2)
    .release(1.5)
    .hpf(100)
    .gain(0.2)
    .room(0.25)
    .roomsize(2)
    .orbit(1),
)
