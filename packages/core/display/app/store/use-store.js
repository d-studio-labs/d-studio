// @ts-check
import { useSyncExternalStore } from 'react'
import { store } from './store.js'

/**
 * The low-rate state, as React state.
 *
 * @returns {import('./store.types.js').Snapshot}
 */
export const useStore = () => useSyncExternalStore(store.subscribe, store.getSnapshot)
