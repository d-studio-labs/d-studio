import { FitIcon, ZoomInIcon, ZoomOutIcon } from '../../pill/icons.js'
import pill from '../../pill/pill.styles.js'
import { timelineView, useTimelineView } from './timeline-view.js'
import styles from './timeline.styles.js'

/**
 * The follow switch and the zoom pill (out, fit, in) along the bottom of the timeline. They only
 * send commands to the view; what they show (following, zoomed in) is what the view publishes.
 *
 * @returns {import('react').ReactElement}
 */
export function TimelineTools() {
  const { follow, zoomed, deep } = useTimelineView()
  return (
    <div className={styles.tools}>
      <div className={pill.group}>
        <button
          className={pill.item}
          aria-pressed={follow}
          title="Follow the playhead (f)"
          onClick={timelineView.toggleFollow}
        >
          follow
        </button>
      </div>
      <div className={pill.group}>
        <button
          className={pill.item}
          disabled={!zoomed}
          aria-label="Zoom out"
          title="Zoom out (-)"
          onClick={timelineView.zoomOut}
        >
          <ZoomOutIcon />
        </button>
        <button
          className={pill.item}
          disabled={!zoomed}
          aria-label="Fit the whole song"
          title="Fit the whole song (0)"
          onClick={timelineView.fit}
        >
          <FitIcon />
        </button>
        <button
          className={pill.item}
          disabled={deep}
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
