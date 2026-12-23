import { timelineView, useTimelineView } from './timeline-view.js'
import styles from './timeline.styles.js'

/**
 * The zoom and follow buttons along the bottom of the timeline. They only send commands to the
 * view; what they show (following, zoomed in) is what the view publishes.
 *
 * @returns {import('react').ReactElement}
 */
export function TimelineTools() {
  const { follow, zoomed, deep } = useTimelineView()
  return (
    <div className={styles.tools}>
      <button
        className={styles.tool}
        aria-pressed={follow}
        title="Follow the playhead (f)"
        onClick={timelineView.toggleFollow}
      >
        follow
      </button>
      <button className={styles.tool} disabled={!zoomed} title="Fit the whole song (0)" onClick={timelineView.fit}>
        fit
      </button>
      <button
        className={styles.tool}
        disabled={!zoomed}
        aria-label="Zoom out"
        title="Zoom out (-)"
        onClick={timelineView.zoomOut}
      >
        −
      </button>
      <button
        className={styles.tool}
        disabled={deep}
        aria-label="Zoom in"
        title="Zoom in (+)"
        onClick={timelineView.zoomIn}
      >
        +
      </button>
    </div>
  )
}
