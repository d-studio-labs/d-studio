// ── Lead: a saw sequence, its echoes circling your head ──
// The Moroder machine, cold: the first version's sixteen-step sequence, every sixteenth, mostly the
// root with the half step above it and two notes below (never a third: the harmony is bare fifths,
// and a third would say major or minor). Short, the filter snapping open on each note (`.lpenv`)
// and its cutoff drifting open over 64 bars. Dry: the notes sit in front (`.pan(0.5)`);
// `.space(1)` moves the echoes into the sphere and `.spin(1 / 8)` turns them once round every
// 8 bars, so each note is followed by a ghost of itself that travels round you. It plays from the
// groove to bar 96, including through the telephone breakdown, where it is the voice on the line;
// from the return (104) it comes back an octave down, darker and deeper (`deep`).
import { stack } from '@strudel/core'
import '@d-studio-labs/core/space'
import { sweep } from '@d-studio-labs/core/mod'
import { BPM, during, seqChords, seqChordsLow, WHEN } from './song.js'

const STEPS = '0 0 0 1 0 0 2 0 0 3 0 0 1 0 2 0'
const melody = seqChords.arp(STEPS)
const melodyLow = seqChordsLow.arp(STEPS)

// the shared voice: the echoes circling the head, on orbit 3
const room = (p) =>
  p
    .pan(0.5)
    .delay(0.35)
    .delaytime((60 / BPM) * 0.75)
    .delayfeedback(0.35)
    .space(1)
    .spin(1 / 8)
    .room(0.1)
    .roomsize(1.5)
    .orbit(3)

const main = room(
  melody
    .sound('dsaw')
    .detune(0.05)
    .legato(0.5)
    .lpf(sweep(500, 2200, 64))
    .lpq(8)
    .lpenv(3)
    .lpdecay(0.12)
    .hpf(180)
    .gain(0.09),
).apply(during(...WHEN.lead))

// From bar 96 (the bass solo, then the return to the end): the same sixteen steps an octave down
// on a plucked string (dpluck), darker and deeper. The filter stays low (250 to 1100 Hz), the
// high-pass drops to 90 Hz to let the low octave through, and it is louder to make up for the
// ear's lower sensitivity down there.
const deep = room(
  melodyLow
    .sound('dpluck')
    .voice(0.45)
    .legato(0.6)
    .lpf(sweep(250, 1100, 64))
    .lpq(2)
    .hpf(90)
    .gain(0.2),
).apply(during(...WHEN.leadDeep))

export const lead = stack(main, deep)
