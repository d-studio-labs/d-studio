import { useStore } from '../../store'
import { timelineView, useTimelineView } from '../views/timeline/timeline-view.js'
import { FitIcon, ZoomInIcon, ZoomOutIcon } from '../pill/icons.js'
import pill from '../pill/pill.styles.js'
import styles from './footer.styles.js'

/**
 * The follow switch and the zoom pill (out, fit, in), at the right of the footer. They only send
 * commands to the timeline; what they show (following, zoomed in) is what it publishes. They are the
 * timeline's, so they are off while another view is shown.
 *
 * @returns {import('react').ReactElement}
 */
export function TimelineTools() {
  const { follow, zoomed, deep } = useTimelineView()
  const { mode } = useStore()
  const off = mode !== 'timeline'
  return (
    <div className={styles.tools}>
      <div className={pill.group}>
        <button
          className={pill.item}
          aria-pressed={follow}
          disabled={off}
          title="Follow the playhead (f)"
          onClick={timelineView.toggleFollow}
        >
          follow
        </button>
      </div>
      <div className={pill.group}>
        <button
          className={pill.item}
          disabled={off || !zoomed}
          aria-label="Zoom out"
          title="Zoom out (-)"
          onClick={timelineView.zoomOut}
        >
          <ZoomOutIcon />
        </button>
        <button
          className={pill.item}
          disabled={off || !zoomed}
          aria-label="Fit the whole song"
          title="Fit the whole song (0)"
          onClick={timelineView.fit}
        >
          <FitIcon />
        </button>
        <button
          className={pill.item}
          disabled={off || deep}
          aria-label="Zoom in"
          title="Zoom in (+)"
          onClick={timelineView.zoomIn}
        >
          <ZoomInIcon />
        </button>
      </div>
    </div>
  )
}
