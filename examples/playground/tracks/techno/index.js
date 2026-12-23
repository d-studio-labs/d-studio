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
import { master, band } from '@d-studio-labs/core/master'
import { env } from './song.js'

export { BARS, BPM } from './song.js'
export const KEY = 'F min'

// the console played over the whole mix (superdirt/master.scd), one move a section.
// It is a row of band slots; slot 3 is the high shelf, 4 the high-pass, 5 the low-pass:
//   0–48  the low-pass (slot 5) opens from a muffled hiss to the full mix
//   102   the breakdown: the high-pass (slot 4) climbs, resonating, and takes the lows out,
//         then lets go at 104; the high shelf (slot 3) lifts 1.5 dB for the climax
//   120   the outro: the low-pass closes again, the track dissolving into the loop
const desk = master(8)
  .apply(band(5, { freq: env([0, 700], [48, 20000], [120, 20000], [128, 500]), q: 1.17 }))
  .apply(
    band(4, {
      freq: env([0, 10], [100, 10], [103.5, 500], [104, 10]),
      q: env([0, 1.17], [100, 1.17], [103.5, 1.9], [104, 1.17]),
    }),
  )
  .apply(band(3, { gain: env([0, 0], [104, 0], [105, 1.5]) }))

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
