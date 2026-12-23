import { useSpatialUi } from './use-spatial-ui.js'
import { spatialUi } from './spatial-ui.js'
import styles from './spatial.styles.js'

/**
 * The camera: an orbit view or a cinematic shot (the lit one is on), the masking arcs, and auto.
 *
 * @returns {import('react').ReactElement}
 */
export function ViewButtons() {
  const { views, lit, mask, auto } = useSpatialUi()
  return (
    <div className={styles.views}>
      {views.map((v) => (
        <button
          key={v.id}
          className={styles.button}
          data-on={lit === v.id ? '1' : '0'}
          onClick={() => (v.shot ? spatialUi.actions.cinema(v.id) : spatialUi.actions.look(v.id))}
        >
          {v.label} · {v.hot}
        </button>
      ))}
      <button className={styles.button} data-on={mask ? '1' : '0'} onClick={() => spatialUi.actions.toggleMask()}>
        mask · m
      </button>
      <button className={styles.button} data-on={auto ? '1' : '0'} onClick={() => spatialUi.actions.toggleAuto()}>
        auto · a
      </button>
    </div>
  )
}
