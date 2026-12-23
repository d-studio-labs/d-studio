// ── The three views, made on first use ──
// Each one draws on its canvas with its own frame loop and reads the store once per frame. Only the
// shown view runs; spatial (and ogl) and the timeline load when first shown.
import { store } from '../../store'
import { spatialUi } from './spatial'
import { createTimeline } from './timeline'

/** @typedef {import('./views.types.js').View} View */
/** @typedef {import('../../store/store.types.js').Mode} Mode */

/**
 * @typedef {object} Overlays the DOM the views write into
 * @property {Partial<Record<keyof import('./timeline/timeline.js').TimelineEls, HTMLElement | null>>} timeline
 */

/** @type {Record<Mode, (canvas: HTMLCanvasElement, overlays: Overlays) => Promise<View>>} */
const make = {
  spatial: async (canvas) => {
    const { createSpatial } = await import('../../../../engine/spatial.js')
    return createSpatial(
      canvas,
      () => {
        const s = store.frame()
        store.setBar(`bar ${Math.floor(s.now) + 1} · ${Math.floor((s.now % 1) * 4) + 1}/4`)
        return { ...s, cps: store.cps(), field: store.field() }
      },
      spatialUi,
    )
  },

  timeline: async (canvas, { timeline }) =>
    createTimeline(
      canvas,
      () => {
        const s = store.frame()
        const engine = store.engine()
        return {
          lanes: s.lanes,
          track: store.getSnapshot().track,
          now: s.now,
          field: store.field(),
          bars: store.meta().bars ?? engine?.bars ?? null,
          cps: store.cps(),
          loop: engine?.loop ?? null,
          muted: store.getSnapshot().muted,
          onPosition: store.setBar,
          onError: store.setPartError,
        }
      },
      /** @type {import('./timeline/timeline.js').TimelineEls} */ (timeline),
    ),
}

/** @type {Partial<Record<Mode, Promise<View>>>} */
const made = {}

/**
 * @param {Mode} mode
 * @param {HTMLCanvasElement} canvas
 * @param {Overlays} overlays
 * @returns {Promise<View>}
 */
export const viewFor = (mode, canvas, overlays) => (made[mode] ??= make[mode](canvas, overlays))

// this module holds live state (the views, each built once on its canvas): an edit to it, or to
// what it imports, reloads the page instead of patching a second copy in beside the first
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
