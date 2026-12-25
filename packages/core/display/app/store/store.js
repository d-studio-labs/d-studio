// ── The display's state: the engine's clock, the sound field, the track, the tab ──
// Outside React on purpose. The clock and the field change 60 times a second and are read by the
// views' frame loops; React only hears about what changes rarely (the snapshot) and the header's
// time, position and master meter are written straight into the page (`readout`).
import { TRACKS } from 'virtual:d-studio-tracks'
import { createMeter } from '../../../engine/meter.js'
import { position, songBar, songTime } from '../../../engine/time.js'
import { follow } from './playhead.js'
import { MODES } from './store.types.js'

/** @typedef {import('./store.types.js').Mode} Mode */
/** @typedef {import('./store.types.js').Engine} Engine */
/** @typedef {import('./store.types.js').Snapshot} Snapshot */
/** @typedef {import('./store.types.js').Frame} Frame */

const unixNow = () => (performance.timeOrigin + performance.now()) / 1000
const clock = () => new Date().toLocaleTimeString([], { hour12: false })

/** @type {Engine | null} */
let engine = null
let heardAt = 0
/** @type {[string, import('./store.types.js').Pattern][]} */
let lanes = []
let meta = { bars: /** @type {number | null} */ (null), key: /** @type {string | null} */ (null) }
/** @type {{ at: number, v: number[] } | null} */
let field = null
/** the master's peak and loudness, from superdirt/master.scd's /meter */
const meter = createMeter()

/** @param {string} hash @returns {Mode} */
const modeFrom = (hash) => /** @type {Mode} */ (MODES.find((m) => hash === `#${m}`) ?? 'timeline')

/** @type {Snapshot} */
let snapshot = {
  mode: modeFrom(location.hash),
  track: null,
  bpm: null,
  key: null,
  muted: null,
  parts: [],
  partErrors: {},
  state: 'waiting',
  looping: false,
  loopable: false,
  message: { text: '', kind: 'ok' },
  branch: null,
}
const listeners = new Set()

/** @param {Partial<Snapshot>} patch */
function set(patch) {
  if (Object.entries(patch).every(([k, v]) => Object.is(snapshot[/** @type {keyof Snapshot} */ (k)], v))) return
  snapshot = { ...snapshot, ...patch }
  listeners.forEach((fn) => fn())
}

/** @param {string} text @param {'ok' | 'error'} [kind] */
const say = (text, kind = 'ok') => set({ message: { text, kind } })

/** @param {Snapshot['branch']} next the dev server's word on the project's git branch */
function hearBranch(next) {
  const was = snapshot.branch
  if (was?.name === next?.name && was?.detached === next?.detached) return
  set({ branch: next })
}

// the header's time and position, and the master meter's pill, which change several times a second;
// `position` is bar.beat.16th, and the meter's fields are the strings (and flags) engine/meter.js says to show
const readout = { time: '', position: '001.1.1', live: false, peak: '', lufs: '', limiting: false, detail: '' }
const readoutListeners = new Set()
/** @param {Partial<typeof readout>} patch */
function setReadout(patch) {
  if (Object.entries(patch).every(([k, v]) => readout[/** @type {keyof typeof readout} */ (k)] === v)) return
  Object.assign(readout, patch)
  readoutListeners.forEach((fn) => fn(readout))
}

// gone after 3 s of silence: the engine was killed rather than stopped
const alive = () => !!engine && unixNow() - heardAt < 3
const cpsOf = () => engine?.anchor?.cps ?? (engine?.bpm ? engine.bpm / 240 : 0)

// the song bar you hear (the scheduler counts from 0, a looped play --from/--to plays bars from..to). The anchor
// says which cycle sounds when. A resume's anchor is LATENCY ahead, so until its notes sound the playhead waits on
// the cycle the stretch started on (the floor), and after a pause what was already sent plays on: the playhead
// runs to the held cycle and slows to a stop there (follow). A play pressed before it got there hands over that
// anchor (the tail): the playhead goes on with it, and the new notes' progress is added to it once they begin, so
// nothing jumps. Nothing to follow (a seek, or never played): the held bar.
function now() {
  if (!engine || !alive()) return 0
  const a = engine.anchor
  if (!a) return songBar(engine.held ?? 0, engine.loop)
  const t = unixNow()
  if (!engine.playing) return songBar(follow({ ...a, floor: engine.floor }, engine.held ?? 0, t), engine.loop)
  const line = a.cycle + (t - a.at) * a.cps
  if (engine.floor == null) return songBar(line, engine.loop)
  const wait = engine.tail ? follow(engine.tail, engine.floor, t) : engine.floor
  return songBar(wait + Math.max(0, line - engine.floor), engine.loop)
}

/**
 * Ask `d-studio play` to play, pause, move to a song bar or turn its loop on or off. Only to an engine that is
 * heard: nothing is sent to wait for one. The answer is the engine's next post (the page learns what happened
 * from the clock, as for everything else).
 *
 * @param {'play' | 'pause' | 'seek' | 'loop' | 'region' | 'clearRegion'} command
 * @param {{ bar?: number, on?: boolean, from?: number, to?: number }} [args] a seek's song bar (0 is the first); a
 *   loop's on or off; a region's first bar and the bar after its last
 */
function ask(command, args) {
  if (!alive()) return
  fetch('/__control', {
    method: 'POST',
    headers: { 'x-d-studio': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ command, ...args }),
  }).catch(() => {})
}

/** @param {Engine | null} next */
async function hear(next) {
  engine = next
  heardAt = next?.sent ?? unixNow()
  if (!next) return
  set({ bpm: next.bpm ?? null, muted: next.muted ?? null, looping: !!next.loop, loopable: !!next.loopable })
  if (next.track !== snapshot.track) await loadTrack(next.track)
}

/** @param {string} name */
async function loadTrack(name) {
  set({ track: name })
  if (!Object.hasOwn(TRACKS, name)) return say(`${name}: no tracks/${name}/index.js`, 'error')
  try {
    apply(await TRACKS[name](), 'switch')
  } catch (err) {
    say(`${name}: ${/** @type {Error} */ (err).message}`, 'error')
    console.error(err)
  }
}

/** @param {Record<string, any>} mod @param {'switch' | 'hmr'} source */
function apply(mod, source) {
  try {
    /** @type {[string, import('./store.types.js').Pattern][]} */
    const next = Object.entries(mod.parts ?? {}).filter(([, p]) => p)
    next.forEach(([, p]) => p.queryArc(0, 1))
    lanes = next
    set({ partErrors: {} })
    meta = { bars: mod.BARS ?? null, key: mod.KEY ?? null }
    set({
      key: meta.key,
      parts: next.map(([name]) => name),
      message: { text: source === 'hmr' ? `updated ${clock()}` : '', kind: 'ok' },
    })
  } catch (err) {
    say(`${/** @type {Error} */ (err).message} — showing the last good version`, 'error')
    console.error(err)
  }
}

// each index.js calls this when it hot-reloads (wired by engine/vite-plugin.js)
Object.assign(globalThis, {
  __studio: {
    hot: (/** @type {string} */ name, /** @type {Record<string, any>} */ mod) =>
      name === snapshot.track && apply(mod, 'hmr'),
  },
})

fetch('/__engine')
  .then((r) => r.json())
  .then(hear)
  .catch(() => {})
fetch('/__branch')
  .then((r) => r.json())
  .then(hearBranch)
  .catch(() => {})

if (import.meta.hot) {
  import.meta.hot.on('studio:engine', hear)
  import.meta.hot.on('studio:branch', hearBranch)
  import.meta.hot.on('studio:field', (v) => (field = { at: performance.now(), v }))
  import.meta.hot.on('studio:meter', (v) => meter.push(v[0], v[1], v[2], performance.now()))
  // syntax errors: keep the view, show the error instead of an overlay
  import.meta.hot.on('vite:error', ({ err }) =>
    say(`${err.message.split('\n')[0]} — showing the last good version`, 'error'),
  )
}

export const store = {
  // ── for React ──
  /** @param {() => void} fn */
  subscribe(fn) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  getSnapshot: () => snapshot,

  /** @param {Mode} next */
  setMode(next) {
    if (!MODES.includes(next) || next === snapshot.mode) return
    history.replaceState(null, '', next === 'timeline' ? location.pathname : `#${next}`)
    set({ mode: next })
  },

  /** The header's time and position: call `fn` on a change (not a React render). @param {(r: typeof readout) => void} fn */
  onReadout(fn) {
    readoutListeners.add(fn)
    fn(readout)
    return () => void readoutListeners.delete(fn)
  },
  readout,
  /**
   * A part whose pattern throws is named, with the reason; null once it works again.
   * @param {string} name @param {string | null} error
   */
  setPartError(name, error) {
    const { [name]: was, ...rest } = snapshot.partErrors
    if (was === (error ?? undefined)) return
    set({ partErrors: error === null ? rest : { ...rest, [name]: error } })
  },

  // ── for the views' frame loops ──
  /** One tick of shared state per frame, whichever view is drawing. @returns {Frame} */
  frame() {
    const cycle = now()
    const playing = alive() && !!engine?.playing
    const state = playing ? 'playing' : alive() ? 'stopped' : 'waiting'
    if (state !== snapshot.state) set({ state })
    const cps = cpsOf()
    const time = cps ? songTime(cycle, cps, engine?.bars ?? undefined) : ''
    setReadout({ time, position: position(cycle), ...meter.readout(performance.now()) })
    return { lanes, now: cycle, playing }
  },
  cps: cpsOf,
  /** The measured sound field (60 Hz), or null when none arrived in the last half second. */
  field: () => (field && performance.now() - field.at < 500 ? field.v : null),
  /**
   * The transport: play and pause the engine, whichever it is doing now (`toggle` follows the shown state), move
   * it to a song bar, or back to the start (the loop's first bar, in a loop), and turn its loop on or off
   * (`toggleLoop` follows the shown state). A seek while paused moves the playhead only; the engine ignores a
   * bar outside its loop.
   */
  transport: {
    play: () => ask('play'),
    pause: () => ask('pause'),
    toggle: () => ask(snapshot.state === 'playing' ? 'pause' : 'play'),
    /** @param {number} bar */
    seek: (bar) => ask('seek', { bar }),
    rewind: () => ask('seek', { bar: engine?.loop?.from ?? 0 }),
    /** @param {boolean} on */
    loop: (on) => ask('loop', { on }),
    toggleLoop: () => ask('loop', { on: !snapshot.looping }),
    /**
     * Loop these bars (`from` inclusive, `to` exclusive) and keep them until they are cleared.
     * @param {number} from
     * @param {number} to
     */
    region: (from, to) => ask('region', { from, to }),
    clearRegion: () => ask('clearRegion'),
  },
  /** The engine's own words, while it is heard. */
  engine: () => (alive() ? engine : null),
  /** The running track's BARS and KEY. */
  meta: () => meta,
}

// this module holds live state (a socket, a scene, one instance the rest share): an edit to it, or to
// what it imports, reloads the page instead of patching a second copy in beside the first
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
