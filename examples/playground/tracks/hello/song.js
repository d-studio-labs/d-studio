// ── The song map: 128 bars at 124 BPM (~4:07), then it loops ──
// Dark Italo-EBM: a rigid four on the floor, a driven sixteenth bass sequence, a dry saw
// sequence, a cold drone. Nothing lush, nothing sweet. The EQ (eq.js) is the story, the
// binaural placement (space.js) is the room. Eight-bar phrases, six scenes:
//   fog       0–16    the drone behind a wall, the top end closed, dust round your head; the
//                     clicks start at bar 16
//   build    16–32    the kick and the sub come in (16), the bass sequence at 24, and the EQ
//                     opens like a door
//   groove   32–64    hats, snare and clap, the saw sequence (whose echoes circle you), the
//                     brass from 48; the mid peak sweeps up the spectrum (48–64)
//   phone    64–80    the kick drops out and the whole mix is squeezed down to a telephone
//                     band; the snare comes back at 72 and in the last two bars it opens up
//   return   80–112   everything open and heavy, the brass back at 88, a second sweep (96–112);
//                     the bass solo, 96–104: the kick, the drone and the bass, nothing else
//   outro   112–128   the kick goes at 120 and the mix fades into the loop
// Key F minor, an 8-bar loop (sixteen laps) that only walks down: F at home for four bars, then E♭
// for two (a whole tone below), then D♭ for two (another whole tone below), then back to the F.
// The chords are bare fifths, no third, so it is dark; the ear hears a slow descent, never a
// climb, and the one step up is the return home, a major third.
import { arrangement } from '@d-studio-labs/core/arrange'
import { note } from '@strudel/core'

export const BPM = 124
export const BARS = 128

export const { during, env } = arrangement(BARS)

// where each part plays, as [from, to) bar ranges: the whole arrangement in one table
export const WHEN = {
  kick: [
    [16, 64],
    [80, 120],
  ],
  softbass: [[0, 16]],
  sub: [
    [16, 64],
    [80, 120],
  ],
  sequence: [
    [24, 64],
    [80, 96],
    [104, 120],
  ],
  solo: [[96, 104]],
  hats: [
    [32, 78],
    [80, 96],
    [104, 124],
  ],
  roll: [[78, 80]],
  snare: [
    [32, 64],
    [72, 96],
    [104, 124],
  ],
  clapRoll: [
    [32, 96],
    [104, 128],
  ],
  fill: [[16, 128]],
  lead: [[32, 96]],
  leadDeep: [[96, 128]],
  brass: [
    [48, 64],
    [88, 96],
    [104, 120],
  ],
  ticks: [[16, 128]],
  softpad: [
    [0, 96],
    [104, 120],
  ],
  dust: [[0, 80]],
}

// the chords of the loop: how many bars each lasts, then its voicings. The loop is 8 bars.
const LENGTHS = [4, 2, 2]
// the roots: F, E♭, D♭
const ROOTS = ['f', 'eb', 'db']
// the notes the saw sequence walks through, four a chord: the root, the half step above it (each
// chord's own Phrygian second, the colour of the first version), and two notes below it, the fourth
// and the fifth. None is a third or a sixth, so none says major or minor: the harmony is bare fifths
// and a lead that sang a third would be a tune laid over it. Nothing climbs more than a half step
// above the root. Over the F: F, G♭, B♭, C; over the E♭: E♭, E, A♭, B♭; over the D♭: D♭, D, G♭, A♭
const SEQ = [
  ['f4', 'gb4', 'bb3', 'c4'],
  ['eb4', 'e4', 'ab3', 'bb3'],
  ['db4', 'd4', 'gb3', 'ab3'],
]
// bare fifths with the octave, low for the drone and in a voice's range for the brass and the voice
const DRONE = [
  ['f2', 'c3'],
  ['eb2', 'bb2'],
  ['db2', 'ab2'],
]
const FIFTHS = [
  ['f3', 'c4', 'f4'],
  ['eb3', 'bb3', 'eb4'],
  ['db3', 'ab3', 'db4'],
]
// the soft pad: the root, the fourth and the fifth (a suspended chord, no third, no sixth), in the
// octave between the drone and the saw sequence. The fourth is a note the sequence already plays
// (B♭, A♭, G♭), so the two agree; over the E♭ the sequence's E is its half step above the root,
// a passing colour the pad holds against
const SOFT = [
  ['f3', 'bb3', 'c4'],
  ['eb3', 'ab3', 'bb3'],
  ['db3', 'gb3', 'ab3'],
]
// the loop as one 8-bar pattern, each chord weighted by its length in bars
const loop = (items) => note(items.map((item, i) => `${item}@${LENGTHS[i]}`).join(' ')).slow(8)
export const chord = (voicings) => loop(voicings.map((c) => `[${c.join(',')}]`))

export const droneChords = chord(DRONE)
export const fifths = chord(FIFTHS)
export const softChords = chord(SOFT)
export const seqChords = chord(SEQ)
// the same sequence an octave down, for the darker lead of the return
export const seqChordsLow = chord(SEQ.map((c) => c.map((n) => n.replace(/\d+$/, (o) => o - 1))))

// the chord roots on their own, in the given octave
export const roots = (octave) => loop(ROOTS.map((r) => `${r}${octave}`))

// the bars (within the 8-bar loop) where a chord starts
export const CHORD_STARTS = LENGTHS.map((_, i) => LENGTHS.slice(0, i).reduce((a, b) => a + b, 0))
