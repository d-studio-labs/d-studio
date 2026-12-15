// ── Drums: TR909, a rigid machine ──
// A four on the floor with a bit of grit (the orbit's drive, superdirt/drive.scd): no offbeat
// open hats (that is house), no shaker or cowbell (that is disco). The kick (orbit 0) ducks the
// drone (1), the bass (2) and the saw sequence (3). When each part plays is the table WHEN in
// song.js: the kick from the build, out for the telephone breakdown, back at 80 and gone at 120.
// Dry sixteenth hats, mechanical, low-passed, rolling into louder sixteenths for the last two bars
// of the breakdown as the EQ opens back up. The snare is on the 2 and 4 and the clap is its own
// part: on the 2 and 4 as well, a quick four-clap roll into the last beat of every fourth bar, and
// a tom run (high, mid, low, low) across the last beat of every eighth bar, into the next phrase.
// The clap and the toms share an orbit (12) and its room.
import { sound, stack } from '@strudel/core'
import { gate } from '@d-studio-labs/core/mod'
import { during, WHEN } from './song.js'

const tr909 = (p) => p.bank('RolandTR909')

export const kick = tr909(sound('bd*4'))
  .gain(0.85)
  .drive(0.3)
  .orbit(0)
  .duckorbit('1:2:3:9')
  .duckdepth('0.4:0.45:0.25:0.3')
  .duckonset(0.002)
  .duckattack(0.15)
  .apply(during(...WHEN.kick))

const closed = tr909(sound('hh*16')).gain('[0.2 0.08 0.14 0.08]*4').lpf(5500).orbit(4)
const roll = tr909(sound('hh*16')).gain('[0.16 0.22 0.2 0.28]*4').lpf(5500).orbit(4)

export const hats = stack(closed.apply(during(...WHEN.hats)), roll.apply(during(...WHEN.roll)))

// the snare on the 2 and 4, in a short, hard room
export const snare = tr909(sound('~ sd ~ sd'))
  .gain(0.55)
  .lpf(6500)
  .room(0.15)
  .roomsize(1.5)
  .orbit(5)
  .apply(during(...WHEN.snare))

// the clap: on the 2 and 4, and on the last beat of every fourth bar a roll of four, sixteenths, rising
const backbeat = tr909(sound('~ cp ~ cp'))
  .gain(0.5)
  .apply(during(...WHEN.snare))
const clapRoll = tr909(sound('~ ~ ~ cp*4'))
  .gain('~ ~ ~ [0.2 0.28 0.36 0.46]')
  .apply(gate((cycle) => cycle % 4 === 3))
  .apply(during(...WHEN.clapRoll))
export const clap = stack(backbeat, clapRoll).lpf(7000).room(0.3).roomsize(2).orbit(12)

// the tom run: high, mid, low, low across the last beat of every eighth bar, into the next phrase
export const fill = tr909(sound('~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ht mt lt lt'))
  .gain(0.5)
  .lpf(5000)
  .room(0.3)
  .roomsize(2)
  .orbit(12)
  .apply(gate((cycle) => cycle % 8 === 7))
  .apply(during(...WHEN.fill))
