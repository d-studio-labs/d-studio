import { Legend } from './legend.js'
import { ViewButtons } from './view-buttons.js'
import styles from './spatial.styles.js'

/**
 * The buttons and the legend over the spatial canvas, in the same grid cell; the canvas still
 * takes the drag and the wheel.
 *
 * @param {{ hidden: boolean }} props
 * @returns {import('react').ReactElement}
 */
export function SpatialOverlay({ hidden }) {
  return (
    <div className={styles.root} hidden={hidden}>
      <ViewButtons />
      <Legend />
    </div>
  )
}
