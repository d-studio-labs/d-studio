// ── The three views, made on first use ──
// Each one draws on its canvas with its own frame loop and reads the store once per frame. Only the
// shown view runs; spatial (and ogl) and the timeline load when first shown.
import { store } from '../../store'
import { createLanes } from './lanes'

/** @typedef {import('./views.types.js').View} View */
/** @typedef {import('../../store/store.types.js').Mode} Mode */

/** @typedef {{ bars: HTMLElement | null }} Overlays the DOM the views write into */

/** @type {Record<Mode, (canvas: HTMLCanvasElement, overlays: Overlays) => Promise<View>>} */
const make = {
  lanes: async (canvas, { bars }) =>
    createLanes(canvas, () => ({ ...store.frame(), onBar: store.setBar, onError: store.setLaneError }), {
      bars: /** @type {HTMLElement} */ (bars),
    }),

  spatial: async (canvas) => {
    const { createSpatial } = await import('../../../../engine/spatial.js')
    return createSpatial(canvas, () => {
      const s = store.frame()
      store.setBar(`bar ${Math.floor(s.now) + 1} · ${Math.floor((s.now % 1) * 4) + 1}/4`)
      return { ...s, cps: store.cps(), field: store.field() }
    })
  },

  timeline: async (canvas) => {
    const { createTimeline } = await import('../../../../engine/timeline.js')
    return createTimeline(canvas, () => {
      const s = store.frame()
      const { track, bpm, key } = store.getSnapshot()
      const engine = store.engine()
      return {
        lanes: s.lanes,
        track,
        title: track ?? '',
        time: store.readout.time,
        bpm,
        key,
        now: s.now,
        bars: store.meta().bars ?? engine?.bars ?? null,
        cps: store.cps(),
        loop: engine?.loop ?? null,
        muted: engine?.muted ?? null,
        onPosition: store.setBar,
      }
    })
  },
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
