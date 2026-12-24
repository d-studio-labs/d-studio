import { store, useStore } from '../../store'
import styles from './header.styles.js'

/**
 * Back to the start of the song, or to the first bar of the loop when `play` was given one (key Home).
 * It plays on if the engine was playing, and only moves the playhead if it was paused. Disabled until
 * an engine is heard, like play.
 *
 * @returns {import('react').ReactElement}
 */
export function RewindButton() {
  const { state } = useStore()
  return (
    <button
      className={styles.rewind}
      disabled={state === 'waiting'}
      aria-label="Rewind"
      title="Back to the start (Home)"
      onClick={store.transport.rewind}
    >
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <path d="M1.5 1h2v10h-2zM11 1v10L4.5 6z" />
      </svg>
    </button>
  )
}
