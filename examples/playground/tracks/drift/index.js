// ── drift: a heartbeat kick, a held sub line and an off-beat bass, under a chord progression ──
// on dpadsweep/dsuper touring the room (space.js), a sparse dkeys lead over
// the top. Binaural: best on headphones
import { kick } from './kick.js'
import { sub } from './sub.js'
import { bass } from './bass.js'
import { clicks } from './clicks.js'
import { melody } from './melody.js'
import { hiss } from './texture.js'
import { padSweepTour } from './space.js'

export const BPM = 112
export const BARS = 40

export const parts = {
  kick,
  sub,
  bass,
  clicks,
  // melody,
  padSweepTour,
  hiss,
}
