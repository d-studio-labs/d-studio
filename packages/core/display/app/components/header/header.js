import { useEffect, useRef } from 'react'
import { store, useStore } from '../../store'
import { TransportButton } from './transport-button.js'
import styles from './header.styles.js'

/**
 * The bar across the top, the same for both views: the song, the transport, the song time and the
 * position, the tempo and the key. The time and the position change several times a second, so
 * they are written straight into the page.
 *
 * @returns {import('react').ReactElement}
 */
export function Header() {
  const { track, bpm, key } = useStore()
  const time = useRef(/** @type {HTMLSpanElement | null} */ (null))
  const position = useRef(/** @type {HTMLSpanElement | null} */ (null))

  useEffect(
    () =>
      store.onReadout((r) => {
        if (time.current) time.current.textContent = r.time
        if (position.current) position.current.textContent = r.position
      }),
    [],
  )

  return (
    <header className={styles.root}>
      <div className={styles.song}>
        <strong className={styles.brand}>D-Studio</strong>
        <span className={styles.dim}>{track}</span>
      </div>
      <div className={styles.center}>
        <TransportButton />
        <div className={styles.clock}>
          <span ref={time} />
          <span ref={position} />
        </div>
      </div>
      <div className={styles.tempo}>
        {bpm ? <span>{bpm} BPM</span> : null}
        <span>4/4</span>
        {key ? <span>{key}</span> : null}
      </div>
    </header>
  )
}
