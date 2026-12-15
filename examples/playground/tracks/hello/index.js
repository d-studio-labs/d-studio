// ── hello: a dark Italo-EBM demo of the EQ and the binaural room ──
// 48 bars, then it loops (the map is in song.js). Two things to listen for, on headphones:
//   the EQ    one four-band EQ (eq.js) chained on every part, moving with the song: a closed
//             dark fog that opens up, a mid peak that sweeps the spectrum, a telephone
//             breakdown, then everything open and heavy
//   the room  the drone laid round your head (space.js), the saw sequence's echoes circling it
//             (lead.js), clicks and dust travelling past (binaural.js)
// Edit any file a part imports and save: `d-studio play` hot-swaps the pattern without
// restarting the clock. Add a new folder next to this one for your next track.
import { bass } from './bass.js'
import { brass } from './brass.js'
import { dust, hiss, ticks } from './binaural.js'
import { clap, fill, hats, kick, snare } from './drums.js'
import { conductor, master } from './eq.js'
import { lead } from './lead.js'
import { pad } from './pad.js'
import { robot } from './robot.js'
import { softpad } from './softpad.js'

export { BARS, BPM } from './song.js'

// the EQ rides on every part; `eq` is its silent conductor, keeping every orbit in step
const mixed = {
  kick,
  hats,
  snare,
  clap,
  fill,
  bass,
  pad,
  softpad,
  brass,
  lead,
  robot,
  ticks,
  dust,
  hiss,
}

export const parts = {
  ...Object.fromEntries(Object.entries(mixed).map(([name, part]) => [name, master(part, { fades: name !== 'hiss' })])),
  eq: conductor([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
}
