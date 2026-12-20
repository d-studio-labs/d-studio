// ── ab: four sections, 2 bars each, then it loops (8 bars) ──
//   A  dsaw  + .lpf   (RLPF, the current sound)
//   B  dsawx + .lpf   (the oscillator tricks, same filter: B vs A is the oscillator)
//   C  dsawx + .mlpf  (the same oscillator, Moog-ladder filter: C vs B is the filter)
//   D  Ableton reference (Wavetable, Drift or Analog: your pick), bounced (samples/ref_bass, samples/ref_stabs: recipe below)
// The cue (one separate click part) tells you where you are: 1 click at the start of a
// section = A, 2 = B, 3 = C, 4 = D. Delete `cue` from `parts` for a blind test.
// Change one knob at a time (see synths/ab.scd) and save: `d-studio play` hot-swaps it.
// Match levels by ear first; headphones.
//
// ── D: the Ableton reference ──────────────────────────────────────────────
// Make a 1-bar MIDI clip per part at 120 BPM, the instrument you choose (Wavetable, Drift or Analog) on a MIDI track, with
// NOTHING else on the track (no reverb/delay/compressor, sends off, track volume 0 dB):
//   ref_bass   C1  beat 1 (0.8 beat long) · C1 beat 2.5 (0.4) · Eb1 beat 3 (0.8) · G1 beat 4 (0.4)
//             (MIDI 36 / 36 / 39 / 43 — Strudel calls them c2 eb2 g2)
//   ref_stabs  C2 Eb2 G2 Bb2 together on beat 1, 1.2 beats long (MIDI 48 51 55 58)
// Patch: Osc 1 = Basic Shapes → Saw, Unison Classic 5 voices (amount to taste, ~20 %),
// Filter 1 low-pass at ≈500 Hz (bass) / 700 Hz (stabs), resonance low, filter envelope
// amount to match the sweep you hear in A. Try its default patch first: it is Ableton's
// own idea of a good sound for it. Then export audio: loop = exactly 1 bar, 44.1/48 kHz WAV.
// Save as  samples/ref_bass/ref_bass.wav  and  samples/ref_stabs/ref_stabs.wav,
// then restart `npm run dirt` (samples load at boot). Missing files: D is just silent.
import { cat, note, s, silence, createParam } from '@strudel/core'

// SuperDirt takes any SynthDef argument as a control; Strudel only knows its own names
for (const n of ['stereo', 'sat', 'snap', 'noise', 'shelf', 'mlpf', 'mlpq', 'mlpdrive', 'mlpenv', 'mlpdecay']) {
  createParam(n)
}

const line = note('c2 [~ c2] eb2 [g2 ~]').legato(0.8)
const chords = note('[c3,eb3,g3,bb3]').legato(0.3)

const lpf = (p, hz, up) => p.lpf(hz).lpq(2).lpenv(up).lpdecay(0.15)
const mlpf = (p, hz, up) => p.mlpf(hz).mlpq(0.3).mlpdrive(2).mlpenv(up).mlpdecay(0.15)
const a = (p) => p.sound('dsaw')
const b = (p) => p.sound('dsawx').stereo(1).sat(0.4).snap(0.5).noise(0.02).shelf(3)

// the same echo and reverb on every variant (D too), so they stay comparable.
// Edit here: delay = level, delaytime in cycles (3/16 = dotted eighth), room = reverb level
const fx = (p) =>
  p
    .delay(0.35)
    .delaytime(3 / 16)
    .delayfeedback(0.5)
    .room(0.4)
    .size(0.8)

// gains measured with `npm test ab --from N` (LUFS per section) so A, B and C land within ~1 dB
const bass = [lpf(a(line), 500, 3), lpf(b(line), 500, 3).gain(2.2), mlpf(b(line), 500, 3).gain(1.8), s('ref_bass')]
const stabs = [
  lpf(a(chords), 700, 2),
  lpf(b(chords), 700, 2).gain(1.85),
  mlpf(b(chords), 700, 2).gain(1.3),
  s('ref_stabs'),
]
const twice = (ps) => cat(...ps.map(fx).flatMap((p) => [p, p]))

// n clicks at the start of a section (eighth-note steps), nothing in its second bar
const clicks = (n) =>
  note(['c7 ~ ~ ~ ~ ~ ~ ~', 'c7 ~ c7 ~ ~ ~ ~ ~', 'c7 ~ c7 ~ c7 ~ ~ ~', 'c7 ~ c7 ~ c7 ~ c7 ~'][n - 1]).sound('dclick')

export const BARS = 8
export const BPM = 120

export const parts = {
  cue: cat(clicks(1), silence, clicks(2), silence, clicks(3), silence, clicks(4), silence).gain(0.3),
  bass: twice(bass),
  stabs: twice(stabs),
}
