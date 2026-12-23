import { useEffect, useRef } from 'react'
import { Tabs } from '../tabs'
import { store, useStore } from '../../store'
import styles from './footer.styles.js'

const STATE = { waiting: '○ waiting for npm run play', stopped: '■ stopped', playing: '● playing' }

/**
 * Tabs and status. The song time and the bar change several times a second, so they are written
 * into the page directly instead of going through React.
 *
 * @returns {import('react').ReactElement}
 */
export function Footer() {
  const { track, state, bpm, key, message } = useStore()
  const time = useRef(/** @type {HTMLSpanElement | null} */ (null))
  const bar = useRef(/** @type {HTMLSpanElement | null} */ (null))

  useEffect(
    () =>
      store.onReadout((r) => {
        if (time.current) time.current.textContent = r.time
        if (bar.current) bar.current.textContent = r.bar
      }),
    [],
  )

  return (
    <footer className={styles.root}>
      <Tabs />
      <span className={styles.strong}>{track}</span>
      <span className={styles.state} data-on={state === 'playing' ? '1' : '0'}>
        {STATE[state]}
      </span>
      <span className={`${styles.strong} ${styles.mono}`} ref={time} />
      <span className={styles.mono} ref={bar} />
      <span className={styles.mono}>{bpm ? `${bpm} BPM · 4/4` : ''}</span>
      <span className={styles.mono}>{key}</span>
      <span className={styles.message} data-kind={message.kind}>
        {message.text}
      </span>
    </footer>
  )
}
