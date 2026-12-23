import { useStore } from '../../../store'
import styles from './lanes.styles.js'

/**
 * The part names down the left, as rows as tall as the lanes the canvas draws.
 *
 * @param {{ barsRef: import('react').Ref<HTMLDivElement>, hidden: boolean }} props
 * @returns {import('react').ReactElement}
 */
export function LaneLabels({ barsRef, hidden }) {
  const { parts, laneErrors } = useStore()
  return (
    <div className={styles.overlay} hidden={hidden}>
      <div className={styles.bars} ref={barsRef} />
      {parts.map((name) => (
        <div className={styles.row} key={name}>
          {name}
          {laneErrors[name] && <span className={styles.error}>{laneErrors[name]}</span>}
        </div>
      ))}
    </div>
  )
}
