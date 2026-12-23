import { store, useStore } from '../../../store'
import styles from './timeline.styles.js'

const TITLE = { waiting: 'Waiting for npm run play', stopped: 'Play (space)', playing: 'Pause (space)' }

/**
 * Play and pause for the engine the page follows. It is disabled until one is heard, and what it
 * shows is the engine's own state, not what was last clicked.
 *
 * @returns {import('react').ReactElement}
 */
export function TransportButton() {
  const { state } = useStore()
  const playing = state === 'playing'
  return (
    <button
      className={styles.transport}
      disabled={state === 'waiting'}
      aria-label={playing ? 'Pause' : 'Play'}
      title={TITLE[state]}
      onClick={store.transport.toggle}
    >
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        {playing ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M3 1l8 5-8 5z" />}
      </svg>
    </button>
  )
}
