// ── The console as an instrument (superdirt/master.scd) ───────────────────────
// A master event sets the console on the whole mix at its onset and plays nothing.
// Everything is neutral until touched, and holds until the next event changes it.
import { createParam, s } from '@strudel/core'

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

/** Low shelf gain in dB (below `eqlowf`, default 120 Hz). */
export const eqlow = createParam('eqlow')
/** Low shelf corner in Hz. */
export const eqlowf = createParam('eqlowf')
/** Mid peak gain in dB. */
export const eqmid = createParam('eqmid')
/** Mid peak centre in Hz (default 1500). */
export const eqmidf = createParam('eqmidf')
/** Mid peak width in octaves (default 1). */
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
