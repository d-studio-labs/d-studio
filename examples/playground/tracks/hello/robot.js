// ── Robot: five words, at five moments ──
// A vocoded voice (superdirt/vocoder.scd, from macOS's `say`: `npm run voice` makes the bank
// "voice") that speaks only where the song turns, quietly, a word you half catch:
//   bar 32   "obey"       the groove starts (on the F)
//   bar 60   "no escape"  the last bars before the breakdown (on the E♭)
//   bar 70   "dance"      inside the breakdown, as the kick is still gone (on the D♭)
//   bar 88   "machine"    the return, as the brass comes back (on the F)
//   bar 108  "no escape"  the last stretch before the outro (on the E♭)
// Each word is the modulator of a vocoder whose carrier is a chord tone, so it is sung on the
// chord: one event per tone, the three of them together. `.vocnote` is a MIDI number, so each
// tone's note name goes through noteToMidi. Behind and a little above the listener
// (`.azim(0.5)`), through a room, and well under the rest of the mix. Needs the `voice` samples,
// and a restart of `npm run dirt` after `npm run voice`.
import { noteToMidi, stack } from '@strudel/core'
import '@d-studio-labs/core/fx'
import '@d-studio-labs/core/space'
import { fifths, during } from './song.js'

// [bar, the word's sample number in the bank "voice"]
const MOMENTS = [
  [32, 0],
  [60, 1],
  [70, 2],
  [88, 3],
  [108, 1],
]

const word = (bar, n) =>
  fifths
    .struct('x')
    .sound('voice')
    .n(n)
    .apply(during([bar, bar + 1]))

export const robot = stack(...MOMENTS.map(([bar, n]) => word(bar, n)))
  .fmap(({ note, ...value }) => ({ ...value, vocnote: noteToMidi(note) }))
  .vocoder(1)
  .hpf(150)
  .lpf(3500)
  .gain(0.05)
  .room(0.35)
  .roomsize(3)
  .sphere(1)
  .width(0.12)
  .azim(0.5)
  .elev(0.1)
  .orbit(11)
