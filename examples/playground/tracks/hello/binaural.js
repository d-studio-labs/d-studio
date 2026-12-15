// ── Binaural texture: the small sounds that move around the head ──
// Each sits on its own orbit, whose stereo image is laid round the listener (`.sphere`) and
// turned slowly (`.spin`), the two in opposite directions. On speakers they are a plain
// stereo image (DIRT_SPACE=stereo).
//   ticks  tiny clicks at random, a random place across the front and a random pitch, a few a
//          bar, so the spin carries them to every side of the head (from the build, bar 16)
//   dust   vinyl crackle, a different noise in each ear, drifting the other way (bars 0–80:
//          it opens the song, and is gone before the return)
//   hiss   a quiet bed of tape noise under everything, steady in the middle of the head
import { createParam, rand, sound } from '@strudel/core'
import '@d-studio-labs/core/space'
import { during, WHEN } from './song.js'

// dcrackle's own control, crackles per second: registers `.density` on every pattern
createParam('density')

// one 16th in ~six has a click; degradeBy keeps the hits where rand is high, so pan and freq
// read rand at shifted times: the same rand would put every click hard right and high
export const ticks = sound('dclick*16')
  .degradeBy(0.85)
  .freq(rand.late(0.29).range(2500, 9000))
  .pan(rand.late(0.13))
  .legato(0.1)
  .gain(0.12)
  .sphere(1)
  .width(0.25)
  .spin(1 / 16)
  .elev(-0.08)
  .orbit(6)
  .apply(during(...WHEN.ticks))

// legato 1.25 crossfades each bar's note into the next (see dcrackle), so the bed never dips
export const dust = sound('dcrackle')
  .legato(1.25)
  .density(3)
  .gain(0.2)
  .sphere(1)
  .width(0.25)
  .spin(-1 / 24)
  .elev(-0.02)
  .orbit(7)
  .apply(during(...WHEN.dust))

export const hiss = sound('dhiss').legato(1.25).gain(0.008).orbit(8)
