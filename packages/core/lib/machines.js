// ── Controls for the machines in packages/synths/machines.scd (dsid, dfm, dvox) ──
// `import '@d-studio-labs/core/machines'` registers them as pattern methods. The ones Strudel already has
// (pw, pwrate, fm, fmh, fm2, fmh2, fmdecay) need no import.
import { createParam } from '@strudel/core'

/** @typedef {import('@strudel/core').Pattern} Pattern */

/**
 * dsid: which wave the oscillator plays. 0 triangle, 1 saw, 2 pulse (see `.pw`), 3 mix (the triangle AND the
 * saw, as the chip combines them), 4 noise. 0–2 are band-limited, 3 and 4 are grittier.
 *
 * @example
 * note("c2").s("dsid").wave(1)
 * @type {(value: number | string | Pattern) => Pattern}
 */
export const wave = createParam('wave')

/**
 * dsid: the second oscillator. 0 off, 1 ring modulation (two triangles multiplied), 2 hard sync (you hear the
 * second oscillator, restarted with each cycle of the note), 3 ring with the second synced. Set its pitch
 * with `.osc2freq`.
 *
 * @example
 * note("c2").s("dsid").wave(1).osc2mode(2).osc2freq("<330 440 550>")
 * @type {(value: number | string | Pattern) => Pattern}
 */
export const osc2mode = createParam('osc2mode')

/**
 * dsid: the second oscillator's pitch in Hz, the same at every note. Only heard with `.osc2mode(1..3)`.
 *
 * @type {(value: number | string | Pattern) => Pattern}
 */
export const osc2freq = createParam('osc2freq')

/**
 * dfm: the first operator's feedback onto itself, in radians. 0 off; up to 1 is the clean range, past it the
 * sound turns noisy.
 *
 * @example
 * note("c2").s("dfm").fm(1.5).fmfb(0.8)
 * @type {(value: number | string | Pattern) => Pattern}
 */
export const fmfb = createParam('fmfb')

/**
 * dfm: a lowpass on the modulators, in Hz (20000 is open). A low value makes a high modulator go in shallower,
 * so the tone is softer.
 *
 * @type {(value: number | string | Pattern) => Pattern}
 */
export const tone = createParam('tone')

/**
 * dvox: the first formant, 0–1, from a closed to an open mouth (199 up to 702 Hz).
 *
 * @example
 * note("c3").s("dvox").vox1("<0.9 0.1 0.55>").vox2("<0.4 0.95 0.3>")
 * @type {(value: number | string | Pattern) => Pattern}
 */
export const vox1 = createParam('vox1')

/**
 * dvox: the second formant, 0–1, from the back to the front of the tongue (416 up to 2757 Hz).
 *
 * @type {(value: number | string | Pattern) => Pattern}
 */
export const vox2 = createParam('vox2')

/**
 * dvox, dowl and dwolf: how much breath goes into the sound, 0–1 (dvox: the voice faded into noise, 1 a whisper).
 *
 * @type {(value: number | string | Pattern) => Pattern}
 */
export const breath = createParam('breath')
