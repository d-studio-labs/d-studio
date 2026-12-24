import pill from '../../pill/pill.styles.js'
import { useSpatialUi } from './use-spatial-ui.js'
import { spatialUi } from './spatial-ui.js'
import styles from './spatial.styles.js'

/**
 * The camera in three pills: the orbit views, the cinematic shots (the lit one of either is on), and
 * the two switches, the masking arcs and auto.
 *
 * @returns {import('react').ReactElement}
 */
export function ViewButtons() {
  const { views, lit, mask, auto } = useSpatialUi()
  /** @param {(typeof views)[number]} v */
  const camera = (v) => (
    <button
      key={v.id}
      className={pill.item}
      aria-pressed={lit === v.id}
      onClick={() => (v.shot ? spatialUi.actions.cinema(v.id) : spatialUi.actions.look(v.id))}
    >
      {v.label} · {v.hot}
    </button>
  )
  return (
    <div className={styles.views}>
      <div className={pill.group}>{views.filter((v) => !v.shot).map(camera)}</div>
      <div className={pill.group}>{views.filter((v) => v.shot).map(camera)}</div>
      <div className={pill.group}>
        <button className={pill.item} aria-pressed={mask} onClick={() => spatialUi.actions.toggleMask()}>
          mask · m
        </button>
        <button className={pill.item} aria-pressed={auto} onClick={() => spatialUi.actions.toggleAuto()}>
          auto · a
        </button>
      </div>
    </div>
  )
}
