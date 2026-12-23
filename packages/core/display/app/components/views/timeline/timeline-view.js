// ── The timeline's view controls: the buttons write them, the view (timeline.js) reads them ──
// A tiny store of its own: the view runs outside React, so it publishes what the buttons show
// (following, zoomed in) and takes their commands while it is the shown view.
import { useSyncExternalStore } from 'react'

/** @typedef {{ follow: boolean, zoomed: boolean, deep: boolean }} ViewState zoomed: not the whole song; deep: at the smallest span */
/** @typedef {{ zoomIn: () => void, zoomOut: () => void, fit: () => void, toggleFollow: () => void }} Commands */

/** @type {ViewState} */
let state = { follow: false, zoomed: false, deep: false }
/** @type {Set<() => void>} */
const listeners = new Set()
/** @type {Partial<Commands>} */
let commands = {}

export const timelineView = {
  /** @param {() => void} listener */
  subscribe(listener) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
  getSnapshot: () => state,

  /** @param {ViewState} next */
  publish(next) {
    if (next.follow === state.follow && next.zoomed === state.zoomed && next.deep === state.deep) return
    state = next
    listeners.forEach((l) => l())
  },

  /**
   * The shown view takes the buttons' commands.
   *
   * @param {Commands} next
   * @returns {() => void} lets go of them
   */
  attach(next) {
    commands = next
    return () => {
      if (commands === next) commands = {}
    }
  },

  zoomIn: () => commands.zoomIn?.(),
  zoomOut: () => commands.zoomOut?.(),
  fit: () => commands.fit?.(),
  toggleFollow: () => commands.toggleFollow?.(),
}

/** @returns {ViewState} */
export const useTimelineView = () => useSyncExternalStore(timelineView.subscribe, timelineView.getSnapshot)

// the controls live in module state that the view holds on to: a new copy would leave the two apart
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
