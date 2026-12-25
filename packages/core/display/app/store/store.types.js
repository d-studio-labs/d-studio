/**
 * @typedef {'timeline' | 'spatial'} Mode
 *
 * A Strudel pattern, as far as the display uses it.
 * @typedef {{ queryArc: (begin: number, end: number) => any[] }} Pattern
 *
 * What `d-studio play` POSTs once a second (engine/headless.mjs, relayed by engine/vite-plugin.js).
 * @typedef {object} Engine
 * @property {string} track
 * @property {number | null} bpm
 * @property {number | null} bars
 * @property {{ from: number, to: number } | null} [loop] the bars playing round and round, if any
 * @property {boolean} [loopable] the loop button has something to turn on (--from/--to, or the track's BARS)
 * @property {{ from: number, to: number } | null} [region] the bars dragged on the ruler, until they are cleared
 * @property {string | null} [muted] the part only the keys play
 * @property {boolean} playing
 * @property {{ cycle: number, at: number, cps: number } | null} anchor which cycle sounds at which unix time
 * @property {number | null} [held] while stopped, the scheduler cycle the song stands on: the playhead stays there
 * @property {number | null} [floor] the cycle the current stretch of playing started on: the playhead is never behind it
 * @property {{ cycle: number, at: number, cps: number, floor: number | null } | null} [tail] the anchor (and floor) of the audio still playing out from before a resume
 * @property {number} [sent] unix seconds
 *
 * Low-rate state: what React re-renders on. The clock and the field are not in here.
 * @typedef {object} Snapshot
 * @property {Mode} mode
 * @property {string | null} track
 * @property {number | null} bpm
 * @property {string | null} key the track's KEY export
 * @property {string | null} muted the part only the keys play (the engine's word)
 * @property {string[]} parts the track's parts, by name
 * @property {Record<string, string>} partErrors a part whose pattern throws when queried, by name
 * @property {'waiting' | 'stopped' | 'playing'} state
 * @property {boolean} looping the engine is looping
 * @property {boolean} loopable there is a loop to turn on
 * @property {{ text: string, kind: 'ok' | 'error' }} message
 * @property {{ name: string, detached: boolean } | null} branch the project's git branch (the commit, when detached); null: not in a repository
 *
 * What a view reads once per frame.
 * @typedef {object} Frame
 * @property {[string, Pattern][]} lanes
 * @property {number} now the song bar
 * @property {boolean} playing
 */
export const MODES = /** @type {const} */ (['timeline', 'spatial'])
