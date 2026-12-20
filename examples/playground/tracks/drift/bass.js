// ── Bass: a roots-reggae line in the sub register, dry, after Family Man and the King Tubby mixes ──
// ddub (synths/d-studio.scd): a flatwound electric bass through a tube amp — a round
// fundamental, a soft body that starts bright and relaxes, warm saturation, no effects. Two notes
// a bar, both the root and nothing else, the way the old dub bass goes: a long one on the one,
// and a short one on the last offbeat, anticipating the next bar. The roots follow the sub's
// (C, E♭, B♭, C, two bars each). On the beat it lands with the kick to the millisecond (a bass
// that trails the kick even 15 ms is heard as a flam); the anticipation is 70 ms late, a lilt of
// about 63% where a grid is 50% (a beat is 536 ms at 112 BPM). The lilt is in the nudge (seconds), not
// .swingBy: that retriggers a held note it cuts across. Dry on purpose: no echo, no reverb
//
// dynamics follow the sub's (full, dissolving as the pad swings behind, silent while it is
// overhead, back with power), but it holds off for the first eight bars, so the track
// opens on kick, sub and pad alone
//
// Sub register and subtle: the roots are C1, E♭1, B♭0 (33, 39, 29 Hz), the same notes as the sub under it,
// with little body and drive and a 160 Hz low-pass, so it adds a pulse to the sub and not a tone over it
import { note, gain, createParam, rand, fastcat } from '@strudel/core'
import { arrangement } from '@d-studio-labs/core/arrange'

createParam('warm') // ddub's saturation and pluck brightness (synths/d-studio.scd)
createParam('thunk')

const BARS = 40
const { env } = arrangement(BARS)

const level = env([0, 0], [8, 0], [12, 1], [16, 1], [24, 0.05], [32, 0.05], [36, 1.2], [40, 1])

const lilt = fastcat(0, 0.07).fast(4)

export const bass = note('<c1 eb1 bb0 c1>')
  .slow(2)
  .struct('x@6 ~ x')
  .sound('ddub')
  .voice(0.2)
  .warm(0.3)
  .thunk(0.3)
  .lpf(160)
  .attack(0.006)
  .release(0.15)
  .legato(0.95)
  .velocity(rand.range(0.82, 1))
  .nudge(lilt)
  .gain(0.3)
  .mul(gain(level))
  .pan(0.5)
  .orbit(3)
