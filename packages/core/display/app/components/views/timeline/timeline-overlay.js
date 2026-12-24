import { useStore } from '../../../store'
import { CLIPS } from './timeline.constants.js'
import { TimelineTools } from './timeline-tools.js'
import styles from './timeline.styles.js'

/** @typedef {import('./timeline.js').TimelineEls} TimelineEls */

/**
 * The text over the timeline canvas, in the same grid cell: the track headers, the two rulers and
 * the zoom buttons. The view (timeline.js) fills the rulers, the clip names, the loop markers and
 * the playhead, and sets the rows' height and scroll.
 *
 * @param {{ els: { current: Partial<Record<keyof TimelineEls, HTMLElement | null>> }, hidden: boolean }} props
 * @returns {import('react').ReactElement}
 */
export function TimelineOverlay({ els, hidden }) {
  const { parts, muted, partErrors } = useStore()

  /** @param {keyof TimelineEls} name */
  const ref = (name) => (/** @type {HTMLElement | null} */ node) => {
    els.current[name] = node
  }

  return (
    <div className={styles.root} hidden={hidden} ref={ref('root')}>
      <div className={styles.titles} ref={ref('titles')} />

      <div className={styles.headers}>
        <div className={styles.headerList}>
          {parts.map((name, i) => (
            <div className={styles.header} key={name} data-muted={name === muted ? '1' : '0'}>
              <i className={styles.stripe} style={{ background: CLIPS[i % CLIPS.length] }} />
              <span className={styles.index}>{i + 1}</span>
              <span className={styles.name}>
                {name}
                {name === muted && <small className={styles.tag}>live keys</small>}
                {partErrors[name] && <small className={styles.error}>{partErrors[name]}</small>}
              </span>
              <span className={styles.meter} data-meter={name} hidden>
                <i style={{ background: CLIPS[i % CLIPS.length] }} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.ruler} ref={ref('bars')} />
      <i className={styles.loopFrom} hidden ref={ref('loopFrom')} />
      <i className={styles.loopTo} hidden ref={ref('loopTo')} />
      <div className={styles.foot} ref={ref('time')} />
      <TimelineTools />
      <i className={styles.playhead} hidden ref={ref('playhead')} />
    </div>
  )
}
