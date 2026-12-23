import { useEffect, useRef } from 'react'
import { MODES } from '../../store/store.types.js'
import { useStore } from '../../store'
import { viewFor } from './build.js'
import { LaneLabels } from './lanes'
import styles from './views.styles.js'

/**
 * One canvas for each view; the shown one runs its frame loop, the others stop.
 *
 * @returns {import('react').ReactElement}
 */
export function Views() {
  const { mode } = useStore()
  const canvases = useRef(/** @type {Record<string, HTMLCanvasElement | null>} */ ({}))
  const bars = useRef(/** @type {HTMLDivElement | null} */ (null))

  useEffect(() => {
    let live = true
    const canvas = canvases.current[mode]
    if (!canvas) return
    const view = viewFor(mode, canvas, { bars: bars.current })
    view.then((v) => live && v.start())
    return () => {
      live = false
      view.then((v) => v.stop())
    }
  }, [mode])

  return (
    <>
      {MODES.map((m) => (
        <canvas
          key={m}
          id={m}
          className={styles.canvas}
          hidden={m !== mode}
          ref={(node) => {
            canvases.current[m] = node
          }}
        />
      ))}
      <LaneLabels barsRef={bars} hidden={mode !== 'lanes'} />
    </>
  )
}
