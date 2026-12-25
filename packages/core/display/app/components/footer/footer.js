import { Tabs } from '../tabs'
import { useStore } from '../../store'
import { TimelineTools } from './timeline-tools.js'
import styles from './footer.styles.js'

const STATE = { waiting: '○ waiting for npm run play', stopped: '■ stopped', playing: '● playing' }

/**
 * Tabs, whether the engine is playing, the last message, and the timeline's zoom and follow. The song,
 * the time, the position, the tempo and the key are the header's, so they are not repeated here.
 *
 * @returns {import('react').ReactElement}
 */
export function Footer() {
  const { state, message } = useStore()

  return (
    <footer className={styles.root}>
      <Tabs />
      <span className={styles.state} data-on={state === 'playing' ? '1' : '0'}>
        {STATE[state]}
      </span>
      <span className={styles.message} data-kind={message.kind}>
        {message.text}
      </span>
      <TimelineTools />
    </footer>
  )
}
