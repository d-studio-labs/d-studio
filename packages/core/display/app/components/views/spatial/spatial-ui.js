// ── What the spatial scene (engine/spatial.js) shows in React, and what the buttons do to it ──
// The scene owns the state (which shot is lit, the mask, the pinned part) and says what changed
// with `set`; React renders that. The legend's level bars and the like change at the frame rate,
// so the scene hands those to `frame` and the legend writes them straight into the page.

/**
 * @typedef {object} ViewButton
 * @property {string} id the orbit preset's letter, or the cinematic shot's name
 * @property {string} label
 * @property {string} hot its key
 * @property {boolean} shot a cinematic shot (flies the camera itself), not an orbit preset
 *
 * @typedef {object} LegendRow a part on an orbit, in its colour
 * @property {number} o the orbit
 * @property {string} name
 * @property {string} color css colour
 *
 * @typedef {object} SpatialSnapshot
 * @property {ViewButton[]} views
 * @property {string | null} lit the shot that is on
 * @property {boolean} mask the masking arcs are drawn
 * @property {boolean} auto the camera cuts on its own
 * @property {boolean} live the field is being measured (else the legend has nothing to show)
 * @property {LegendRow[]} rows
 *
 * @typedef {object} LegendFrame what changes while playing
 * @property {{ o: number, level: number, at: string, on: boolean, pin: boolean }[]} rows
 * @property {string} crowd
 *
 * @typedef {object} SpatialActions what the buttons do, given by the scene
 * @property {(preset: string) => void} look
 * @property {(shot: string) => void} cinema
 * @property {() => void} toggleMask
 * @property {() => void} toggleAuto
 * @property {(o: number | null) => void} hover put a part alone, or null to let go
 * @property {(o: number) => void} pin keep a part alone (again to let go)
 */

/** @returns {SpatialActions} */
const idle = () => ({
  look() {},
  cinema() {},
  toggleMask() {},
  toggleAuto() {},
  hover() {},
  pin() {},
})

function createSpatialUi() {
  /** @type {SpatialSnapshot} */
  let snapshot = { views: [], lit: null, mask: true, auto: false, live: false, rows: [] }
  const listeners = new Set()
  /** @type {Set<(frame: LegendFrame) => void>} */
  const frameListeners = new Set()
  let actions = idle()

  return {
    /** @param {() => void} fn */
    subscribe(fn) {
      listeners.add(fn)
      return () => void listeners.delete(fn)
    },
    getSnapshot: () => snapshot,
    /** @param {Partial<SpatialSnapshot>} patch */
    set(patch) {
      if (Object.entries(patch).every(([k, v]) => Object.is(snapshot[/** @type {keyof SpatialSnapshot} */ (k)], v)))
        return
      snapshot = { ...snapshot, ...patch }
      listeners.forEach((fn) => fn())
    },
    /** @param {LegendFrame} data */
    frame: (data) => frameListeners.forEach((fn) => fn(data)),
    /** @param {(frame: LegendFrame) => void} fn */
    onFrame(fn) {
      frameListeners.add(fn)
      return () => void frameListeners.delete(fn)
    },
    /** @param {SpatialActions} next */
    bind(next) {
      actions = next
    },
    get actions() {
      return actions
    },
  }
}

/** The one spatial scene's side of the page. */
export const spatialUi = createSpatialUi()

// this module holds live state (the one instance the scene and the components share): an edit to it, or to
// what it imports, reloads the page instead of patching a second copy in beside the first
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
