// ── abbass: the kick and the bass as one thing. Four versions, 2 bars each, then it loops (8 bars) ──
//   A  as drift now: four on the floor, two root notes a bar, a plain round sub bass
//   B  as A, the bass brighter and dirtier (more body, more drive, filter at 260 Hz):
//      B vs A is the bass tone, nothing else
//   C  locked: the bass plays every kick, short and pumping, and the kick ducks it harder
//      (about 61%): bass and kick are one pulse
//   D  one drop: the reggae way. The kick plays only the three, the bass sits on the one and the three
// The cue (one click part) says where you are: 1 click at the start of a section = A, 2 = B, 3 = C,
// 4 = D. Delete `cue` from `parts` for a blind test. Everything is on C (kick, bass and sub all C1, so the bass is in the sub register),
// and the same sub holds C1 under all four, so only the kick and bass change
// Headphones help; with speakers, a sub-heavy sound is mostly felt, so listen for the 100–600 Hz
// body of the bass as well as the thump
import { cat, fastcat, gain, createParam, note, silence } from '@strudel/core'
import { heartbeat } from '@d-studio-labs/core/drums'

createParam('warm')
createParam('thunk')

// on the beat the bass lands with the kick; the offbeat eighths are 70 ms late
const lilt = fastcat(0, 0.07).fast(4)
const ddub = (p) => p.sound('ddub').attack(0.006).release(0.15).legato(0.95).pan(0.5).orbit(3).nudge(lilt)

// A, B: a long root on the one, a short one on the last offbeat, anticipating the next bar (drift/bass.js)
const riff = note('c1').struct('x@6 ~ x')
// C: on every kick, short
const locked = note('c1*4').legato(0.45)
// D: the one, and the three with the kick, held
const walk = note('c1@2 ~ ~ c1@3 ~')

const plain = (p) => ddub(p).voice(0.2).warm(0.3).thunk(0.3).lpf(160).gain(0.3)
const bright = (p) => ddub(p).voice(0.4).warm(0.6).thunk(0.5).lpf(260).gain(0.3)
// two bars per section: [bar one, bar two]
// gains measured with `npm test abbass --from N` so the bass sections land within ~1 dB
const bass = [
  [plain(riff), plain(riff)],
  [bright(riff), bright(riff)],
  [bright(locked).gain(0.335), bright(locked).gain(0.335)],
  [plain(walk), plain(walk)],
]
const twice = (ps) => cat(...ps.flatMap((p) => (Array.isArray(p) ? p : [p, p])))

// the kick: four on the floor, accented, the same weights as drift/kick.js; or the one drop. It
// ducks the bass (orbit 3) and the sub (orbit 2), more in C
const accent = fastcat(1, 0.7, 0.88, 0.7)
const floor = (depth) =>
  heartbeat('c1')
    .mul(gain(accent))
    .duckorbit('3:2')
    .duckdepth(`${depth}:0.3`)
    .duckonset(0.002)
    .duckattack(0.25)
    .orbit(0)
const oneDrop = heartbeat('c1', '~ ~ x ~')
  .duckorbit('3:2')
  .duckdepth('0.28:0.3')
  .duckonset(0.002)
  .duckattack(0.25)
  .orbit(0)
const kicks = [floor(0.28), floor(0.28), floor(0.15), oneDrop]

const sub = note('c1')
  .sound('dsub')
  .voice(0.3)
  .lpf(180)
  .attack(0.05)
  .release(0.4)
  .legato(1.05)
  .gain(0.22)
  .pan(0.5)
  .orbit(2)

// n clicks at the start of a section (eighth-note steps), nothing in its second bar
const clicks = (n) =>
  note(['c7 ~ ~ ~ ~ ~ ~ ~', 'c7 ~ c7 ~ ~ ~ ~ ~', 'c7 ~ c7 ~ c7 ~ ~ ~', 'c7 ~ c7 ~ c7 ~ c7 ~'][n - 1]).sound('dclick')

export const BARS = 8
export const BPM = 112

export const parts = {
  cue: cat(clicks(1), silence, clicks(2), silence, clicks(3), silence, clicks(4), silence).gain(0.3),
  kick: twice(kicks),
  sub,
  bass: twice(bass),
}
