import { useEffect, useRef } from 'react'
import { store, useStore } from '../../../store'
import { CLIPS } from './timeline.constants.js'
import { TimelineTools } from './timeline-tools.js'
import { TransportButton } from './transport-button.js'
import styles from './timeline.styles.js'

/** @typedef {import('./timeline.js').TimelineEls} TimelineEls */

/**
 * The text over the timeline canvas, in the same grid cell: the toolbar, the track headers and
 * the two rulers. The view (timeline.js) fills the rulers, the clip names, the loop markers and
 * the playhead, and sets the rows' height and scroll.
 *
 * @param {{ els: { current: Partial<Record<keyof TimelineEls, HTMLElement | null>> }, hidden: boolean }} props
 * @returns {import('react').ReactElement}
 */
export function TimelineOverlay({ els, hidden }) {
  const { track, bpm, key, parts, muted, partErrors } = useStore()
  const time = useRef(/** @type {HTMLSpanElement | null} */ (null))
  const position = useRef(/** @type {HTMLSpanElement | null} */ (null))

  // the time and the position change several times a second: straight into the page
  useEffect(
    () =>
      store.onReadout((r) => {
        if (time.current) time.current.textContent = r.time
        if (position.current) position.current.textContent = r.bar
      }),
    [],
  )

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

      <div className={styles.toolbar}>
        <div className={styles.song}>
          <strong className={styles.brand}>D-Studio</strong>
          <span className={styles.dim}>{track}</span>
        </div>
        <div className={styles.center}>
          <TransportButton />
          <div className={styles.clock}>
            <span ref={time} />
            <span ref={position} />
          </div>
        </div>
        <div className={styles.tempo}>
          {bpm ? <span>{bpm} BPM</span> : null}
          <span>4/4</span>
          {key ? <span>{key}</span> : null}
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
