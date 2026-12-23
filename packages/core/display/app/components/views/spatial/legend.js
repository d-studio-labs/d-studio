import { useEffect, useRef } from 'react'
import { spatialUi } from './spatial-ui.js'
import { useSpatialUi } from './use-spatial-ui.js'
import styles from './spatial.styles.js'

/** @typedef {{ row: HTMLElement | null, bar: HTMLElement | null, at: HTMLElement | null }} LegendEls */

/**
 * Every part in its colour, with a level and where it sits. Point at one to put it alone (the rest
 * drop to ghosts); click to pin it. The rows are rendered when the parts change; the levels, the
 * positions and what is lit change at the frame rate, so they are written into the page directly.
 *
 * @returns {import('react').ReactElement | null}
 */
export function Legend() {
  const { rows, live } = useSpatialUi()
  const els = useRef(
    /** @type {Map<number, { row: HTMLElement | null, bar: HTMLElement | null, at: HTMLElement | null }>} */ (
      new Map()
    ),
  )
  const crowd = useRef(/** @type {HTMLDivElement | null} */ (null))

  useEffect(
    () =>
      spatialUi.onFrame((frame) => {
        for (const r of frame.rows) {
          const el = els.current.get(r.o)
          if (!el?.row || !el.bar || !el.at) continue // rendered a moment from now
          el.bar.style.transform = `scaleX(${r.level.toFixed(2)})`
          if (el.at.textContent !== r.at) el.at.textContent = r.at
          el.row.dataset.on = r.on ? '1' : '0'
          el.row.dataset.pin = r.pin ? '1' : '0'
        }
        if (crowd.current && crowd.current.textContent !== frame.crowd) crowd.current.textContent = frame.crowd
      }),
    [],
  )

  if (!live) return null
  return (
    <div className={styles.legend} onMouseLeave={() => spatialUi.actions.hover(null)}>
      {rows.map((r) => {
        /** @type {LegendEls} */
        const entry = { row: null, bar: null, at: null }
        els.current.set(r.o, entry)
        return (
          <div
            key={r.o}
            className={styles.row}
            data-on="0"
            data-pin="0"
            ref={(node) => void (entry.row = node)}
            onMouseEnter={() => spatialUi.actions.hover(r.o)}
            onClick={() => spatialUi.actions.pin(r.o)}
          >
            <span className={styles.swatch} style={{ background: r.color }} />
            <span>{r.name}</span>
            <span className={styles.level}>
              <i className={styles.fill} ref={(node) => void (entry.bar = node)} />
            </span>
            <span ref={(node) => void (entry.at = node)} />
          </div>
        )
      })}
      <div className={styles.crowd} ref={crowd} />
    </div>
  )
}
