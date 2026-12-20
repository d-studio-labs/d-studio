// ── abpad: dpad, four sections of 2 bars, 8 bars loop. Cue clicks: 1 A, 2 B, 3 C, 4 D ──
//   A  dpad                          (the current pad)
//   B  dpadx  stereo + sat + noise + shelf   (the oscillator/air tricks, same 12 dB filter)
//   C  dpadx  the same + ladder=1    (MoogFF inside: C vs B is the filter)
//   D  Ableton reference pad (Wavetable, Drift or Analog: your pick), bounced (samples/ref_pad/ref_pad.wav)
// Echo and reverb on all four. Delete `cue` from `parts` for a blind test.
//
// ── D: the Ableton reference ──────────────────────────────────────────────
// The instrument you choose on its own MIDI track, nothing else (no effects, sends off, 0 dB), 120 BPM.
// 1-bar clip: C2 Eb2 G2 Bb2 together (MIDI 48 51 55 58), 4 beats long. Patch: Saw,
// Unison Classic 4 voices, low-pass ≈ 6 x the note (about 800 Hz here), amp attack
// ≈ 0.3 s, release short (the tail would be cut at the bar). Bounce exactly 1 bar to
//   samples/ref_pad/ref_pad.wav     and restart `npm run dirt`.
import { cat, note, s, silence, createParam } from '@strudel/core'

for (const n of ['stereo', 'sat', 'noise', 'shelf', 'ladder', 'ladderq']) createParam(n)

const chord = note('[c3,eb3,g3,bb3]').legato(1).attack(0.3).release(0.3)
const fx = (p) =>
  p
    .delay(0.35)
    .delaytime(3 / 16)
    .delayfeedback(0.5)
    .room(0.4)
    .size(0.8)

const a = chord.sound('dpad')
// gains measured with `npm test abpad --from N` so A, B and C land within ~1 dB
const b = chord.sound('dpadx').stereo(1).sat(0.3).noise(0.02).shelf(3).gain(1.8)
const c = b.ladder(1).ladderq(0.25).gain(1.0)
const d = s('ref_pad')

const clicks = (n) =>
  note(['c7 ~ ~ ~ ~ ~ ~ ~', 'c7 ~ c7 ~ ~ ~ ~ ~', 'c7 ~ c7 ~ c7 ~ ~ ~', 'c7 ~ c7 ~ c7 ~ c7 ~'][n - 1]).sound('dclick')

export const BARS = 8
export const BPM = 120

export const parts = {
  cue: cat(clicks(1), silence, clicks(2), silence, clicks(3), silence, clicks(4), silence).gain(0.3),
  pad: cat(...[a, b, c, d].map(fx).flatMap((p) => [p, p])),
}
