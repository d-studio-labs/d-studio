import { Tabs } from '../tabs'
import { useStore } from '../../store'
import { Branch } from './branch.js'
import { TimelineTools } from './timeline-tools.js'
import styles from './footer.styles.js'

/**
 * Tabs, the git branch, one line of status, and the timeline's zoom and follow at the right. The status is what the
 * header cannot say: an error, that no engine is running yet, or when the track was last hot-reloaded;
 * with nothing to say it is empty. Whether it is playing is the transport button's, and the song, the
 * time, the position, the tempo and the key are the header's, so none of it is repeated here.
 *
 * @returns {import('react').ReactElement}
 */
export function Footer() {
  const { state, message } = useStore()
  // no engine is a state worth saying; an error is more urgent than that
  const text = state === 'waiting' && message.kind !== 'error' ? 'waiting for npm run play' : message.text

  return (
    <footer className={styles.root}>
      <Tabs />
      <Branch />
      <span className={styles.message} data-kind={message.kind}>
        {text}
      </span>
      <TimelineTools />
    </footer>
  )
}
