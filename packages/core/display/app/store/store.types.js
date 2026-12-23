/**
 * @typedef {'lanes' | 'spatial' | 'timeline'} Mode
 *
 * @typedef {import('@strudel/core').Pattern} Pattern
 *
 * What `d-studio play` POSTs once a second (engine/headless.mjs, relayed by engine/vite-plugin.js).
 * @typedef {object} Engine
 * @property {string} track
 * @property {number | null} bpm
 * @property {number | null} bars
 * @property {{ from: number, to: number } | null} [loop]
 * @property {string | null} [muted] the part only the keys play
 * @property {boolean} playing
 * @property {{ cycle: number, at: number, cps: number } | null} anchor which cycle sounds at which unix time
 * @property {number} [sent] unix seconds
 *
 * Low-rate state: what React re-renders on. The clock and the field are not in here.
 * @typedef {object} Snapshot
 * @property {Mode} mode
 * @property {string | null} track
 * @property {number | null} bpm
 * @property {string | null} key the track's KEY export
 * @property {'waiting' | 'stopped' | 'playing'} state
 * @property {{ text: string, kind: 'ok' | 'error' }} message
 *
 * What a view reads once per frame.
 * @typedef {object} Frame
 * @property {[string, Pattern][]} lanes
 * @property {number} now the song bar
 * @property {boolean} playing
 */
export const MODES = /** @type {const} */ (['lanes', 'spatial', 'timeline'])
