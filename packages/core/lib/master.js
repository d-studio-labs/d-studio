// ── The console as an instrument (superdirt/master.scd) ───────────────────────
// A master event sets the console on the whole mix at its onset and plays nothing.
// Everything is neutral until touched, and holds until the next event changes it.
// The band slots (b1_gain, b3_freq …) come from superdirt/eq-bands.json, the same
// table SuperDirt builds the console from: add a slot there and it exists here.
import { createParam, s } from '@strudel/core'
import table from '../superdirt/eq-bands.json' with { type: 'json' }

/** @typedef {import('@strudel/core').Pattern} Pattern */

/**
 * Console events, `perCycle` times a cycle; chain the params below onto it. Feed a
 * signal (`sweep`, `drift`, `env`) and it moves smoothly, a plain value sets and holds.
 *
 * @example
 * master(4).eqmid(sweep(-4, 2, 32)).mhpf(env([0, 10], [32, 10], [40, 300], [41, 10]))
 * @param {number} [perCycle] how often the console is set
 * @returns {Pattern}
 */
export const master = (perCycle = 4) => s('master').segment(perCycle)

for (let slot = 1; slot <= table.slots.length; slot++) for (const c of table.controls) createParam(`b${slot}_${c}`)

/**
 * Set one band slot: type (`bell`, `lowshelf`, `highshelf`, `hp`, `lp`), `freq` in Hz,
 * `gain` in dB, `q`, `on`, `slope` (hp/lp: 12, 24 or 48 dB/oct) and `mode` (`stereo`, `mid`,
 * `side`). Each value may be a pattern. Use it with `.apply`.
 *
 * @example
 * master(4).apply(band(2, { type: 'bell', freq: 300, gain: -3, q: 1.2 }))
 * @param {number} slot 1 to the number of slots in eq-bands.json
 * @param {{type?: string, freq?: number | Pattern, gain?: number | Pattern, q?: number | Pattern, on?: number | Pattern, slope?: number | Pattern, mode?: string}} controls
 * @returns {(p: Pattern) => Pattern}
 */
export const band = (slot, controls) => (p) =>
  Object.entries(controls).reduce((acc, [name, value]) => acc[`b${slot}_${name}`](value), p)

/**
 * A saved console setting (from `d-studio eq-match`, or any `{ b6_gain: -2, … }`), played
 * `perCycle` times a cycle, so it holds from the first bar. Give it slots the track's own
 * `master` lanes don't move.
 *
 * @example
 * import eq from '../../mastering/eq-velvet.json' with { type: 'json' }
 * preset(eq)
 * @param {Record<string, number | string>} controls
 * @param {number} [perCycle]
 * @returns {Pattern}
 */
export const preset = (controls, perCycle = 1) =>
  Object.entries(controls).reduce((p, [name, value]) => p[name](value), master(perCycle))

// the older names, from the table's aliases: eqlow → b1_gain …
/** Low shelf gain in dB (below `eqlowf`, default 120 Hz). */
export const eqlow = createParam('eqlow')
/** Low shelf corner in Hz. */
export const eqlowf = createParam('eqlowf')
/** Mid peak gain in dB. */
export const eqmid = createParam('eqmid')
/** Mid peak centre in Hz (default 1500). */
export const eqmidf = createParam('eqmidf')
/** Mid peak Q (default 1). */
export const eqmidq = createParam('eqmidq')
/** High shelf gain in dB (above `eqhighf`, default 5000 Hz). */
export const eqhigh = createParam('eqhigh')
/** High shelf corner in Hz. */
export const eqhighf = createParam('eqhighf')
/** Resonant high-pass on the whole mix, Hz (10 = off): sweep it up to take the lows out. */
export const mhpf = createParam('mhpf')
/** Resonant low-pass on the whole mix, Hz (20000 = off): close it for the dub fade. */
export const mlpf = createParam('mlpf')
/** Resonance of both master filters, 0–1. */
export const mres = createParam('mres')
/** Seconds the console glides to a new setting (default 0.1). */
export const eqlag = createParam('eqlag')
/** dB after the console, to level-match it against its bypass. */
export const trim = createParam('trim')
/** 1 plays the mix without the console and its trim, for an A/B. */
export const bypass = createParam('bypass')
