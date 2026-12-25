import { Tabs } from '../tabs'
import { useStore } from '../../store'
import { TimelineTools } from './timeline-tools.js'
import styles from './footer.styles.js'

const STATE = { waiting: '○ waiting for npm run play', stopped: '■ stopped', playing: '● playing' }

/**
 * Tabs, then whether the engine is playing and the last message (together, at the left), and the
 * timeline's zoom and follow at the right. The song, the time, the position, the tempo and the key are
 * the header's, so they are not repeated here.
 *
 * @returns {import('react').ReactElement}
 */
export function Footer() {
  const { state, message } = useStore()

  return (
    <footer className={styles.root}>
      <Tabs />
      <div className={styles.status}>
        <span className={styles.state} data-on={state === 'playing' ? '1' : '0'}>
          {STATE[state]}
        </span>
        <span className={styles.message} data-kind={message.kind}>
          {message.text}
        </span>
      </div>
      <TimelineTools />
    </footer>
  )
}
