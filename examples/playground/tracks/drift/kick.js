// ── Kick: the heartbeat (@d-studio-labs/core/drums), tuned to the chord's root and ducking the bass ──
// The kick, the sub (sub.js) and the bass (bass.js) all sit on the same roots, two bars a chord, so a
// kick fixed on C1 beat against the sub and bass on E♭ and B♭. It follows them now, each root
// taken into the kick's range (33–58 Hz): C1, E♭1, B♭1, C1. Where it still lands on the bass's
// note, it ducks it and the sub (orbits 3 and 2, each as its own orbit so the pad on 1 stays whole):
// the bass dips by about 47% on every beat and swells back over 0.2 s, the sub by 45% (it shares the
// kick's octave, so it needs the room most),
// so the kick's low end has the room and the bass breathes with the pulse. The dip is 1 − √depth
// (superdirt/master.scd)
import { noteToMidi, slowcat, pure, fastcat, gain, rand } from '@strudel/core'
import { heartbeat } from '@d-studio-labs/core/drums'

const hz = (note) => 440 * 2 ** ((noteToMidi(note) - 69) / 12)
const BD0050_HZ = 49.6 // the sample's pitch, which heartbeat() retunes from (core/lib/drums.js)

const roots = ['c1', 'eb1', 'bb1', 'c1']
const speeds = slowcat(...roots.map((r) => pure(hz(r) / BD0050_HZ))).slow(2) // a root every two bars

// feel: steppers (four on the floor) played as a drummer would, not a grid. The beats lean: the
// one is full, the two and four sit back at 70%, the three is the second accent, and each hit
// varies a little more (.velocity). It stays dead on the grid in time, so the bass, which lands
// on the beat with it, and the kick read as one hit. Every fourth bar the last beat drops out,
// a breath before the chord turns over, as a dub drop-out would
const accent = fastcat(1, 0.7, 0.88, 0.7)

export const kick = heartbeat('c1', '<x*4 x*4 x*4 [x x x ~]>')
  .speed(speeds)
  .mul(gain(accent))
  .velocity(rand.range(0.88, 1))
  .duckorbit('3:2')
  .duckdepth('0.28:0.3')
  .duckonset(0.002)
  .duckattack(0.25)
  .orbit(0)
