// ── Where the pad sits around your head (binaural, ATK: superdirt/space.scd) ──
// Best on headphones. `.sphere(1)` lays an orbit's whole stereo image round the listener.
// The scenes are placements, never sweeps from side to side (that reads as sickness to
// some listeners): a change of scene is a slow glide of the width or the height.
//   fog     in front, narrow: a drone behind a wall
//   build   opening out to ±90°, round the head
//   phone   lifted overhead, a halo, narrower: the squeezed sound sits above you
//   return  lowered back down, wide open
import '@d-studio-labs/core/space'
import { env } from './song.js'

// the half-width of the image, in turns: 0.08 ≈ ±30°, 0.25 = ±90°
const width = env([0, 0.08], [16, 0.08], [24, 0.25], [60, 0.25], [68, 0.12], [78, 0.12], [84, 0.25], [128, 0.25])
// the height, in turns: 0 ear level, 0.25 overhead
const elev = env([0, 0], [62, 0], [68, 0.15], [78, 0.15], [84, 0], [128, 0])

/** Put an orbit's image round the listener as the song moves. Orbit settings: set on every event. */
export const around = (p) => p.sphere(1).width(width).elev(elev).glide(2.5)
