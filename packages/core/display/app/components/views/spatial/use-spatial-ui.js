import { useSyncExternalStore } from 'react'
import { spatialUi } from './spatial-ui.js'

/**
 * What the spatial scene shows, as React state.
 *
 * @returns {import('./spatial-ui.js').SpatialSnapshot}
 */
export const useSpatialUi = () => useSyncExternalStore(spatialUi.subscribe, spatialUi.getSnapshot)
