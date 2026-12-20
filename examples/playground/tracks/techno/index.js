// ── techno: it builds from the hiss, one pad layer at a time, a dark drone with a sub under it, into the rumble kick with a groove, a hypnotic lead and a climax ──
// 128 bars (song.js): hiss · pad layers · binaural dust and ticks · the forest · the dark drone and sub · the kick · main (the lead, the discreet pad, the rumble opening) · breakdown · climax · outro, then it loops
import { air } from './air.js'
import { sub } from './bass.js'
import { binaural } from './binaural.js'
import { dark } from './dark.js'
import { kick } from './drums.js'
import { forest } from './forest.js'
import { groove } from './groove.js'
import { lead } from './lead.js'
import { hiss } from './noise.js'
import { pad } from './pad.js'
import { master } from '@d-studio-labs/core/master'
import { env } from './song.js'

export { BARS, BPM } from './song.js'

// the console played over the whole mix (superdirt/master.scd), one move a section:
//   0–48  the low-pass opens from a muffled hiss to the full mix
//   102   the breakdown: the high-pass climbs and takes the lows out, then lets go at 104
//   120   the outro: the low-pass closes again, the track dissolving into the loop
const desk = master(8)
  .mlpf(env([0, 700], [48, 20000], [120, 20000], [128, 500]))
  .mhpf(env([0, 10], [100, 10], [103.5, 500], [104, 10]))
  .mres(env([0, 0.15], [100, 0.15], [103.5, 0.5], [104, 0.15]))
  .eqhigh(env([0, 0], [104, 0], [105, 1.5]))

export const parts = {
  desk,
  kick,
  sub,
  groove,
  dark,
  pad,
  hiss,
  binaural,
  forest,
  lead,
  air,
}
