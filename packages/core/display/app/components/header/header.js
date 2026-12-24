import { useEffect, useRef } from 'react'
import { store, useStore } from '../../store'
import pill from '../pill/pill.styles.js'
import { LoopButton } from './loop-button.js'
import { RewindButton } from './rewind-button.js'
import { TransportButton } from './transport-button.js'
import styles from './header.styles.js'

/**
 * The bar across the top, the same for both views: the song, the transport (play in the exact middle,
 * rewind on its left, loop on its right) with the song time to its left and the position to its right, the
 * tempo and the key, and the master's
 * peak and loudness while SuperDirt is sending them. These change several times a second, so they
 * are written straight into the page.
 *
 * @returns {import('react').ReactElement}
 */
export function Header() {
  const { track, bpm, key } = useStore()
  const time = useRef(/** @type {HTMLSpanElement | null} */ (null))
  const position = useRef(/** @type {HTMLSpanElement | null} */ (null))
  const meter = useRef(/** @type {HTMLDivElement | null} */ (null))
  const peak = useRef(/** @type {HTMLSpanElement | null} */ (null))
  const lufs = useRef(/** @type {HTMLSpanElement | null} */ (null))

  useEffect(
    () =>
      store.onReadout((r) => {
        if (time.current) time.current.textContent = r.time
        if (position.current) position.current.textContent = r.position
        if (meter.current) {
          meter.current.dataset.live = r.live ? '1' : '0'
          meter.current.dataset.limiting = r.limiting ? '1' : '0'
          meter.current.title = r.detail
        }
        if (peak.current) peak.current.textContent = r.peak
        if (lufs.current) lufs.current.textContent = r.lufs
      }),
    [],
  )

  return (
    <header className={styles.root}>
      <div className={styles.song}>
        <strong className={styles.brand}>D-Studio</strong>
        {track ? (
          <div className={pill.group}>
            <span className={pill.label}>{track}</span>
          </div>
        ) : null}
      </div>
      <div className={styles.center}>
        <span className={styles.time} ref={time} />
        <RewindButton />
        <TransportButton />
        <LoopButton />
        <span className={styles.position} ref={position} />
      </div>
      <div className={styles.tempo}>
        {bpm ? <span>{bpm} BPM</span> : null}
        <span>4/4</span>
        {key ? <span>{key}</span> : null}
        <div className={`${pill.group} ${styles.meter}`} ref={meter} data-live="0" data-limiting="0">
          <span className={pill.label}>
            <span className={styles.unit}>peak </span>
            <span className={styles.value} ref={peak} />
            <span className={styles.unit}> dB</span>
          </span>
          <span className={pill.label}>
            <span className={styles.value} ref={lufs} />
            <span className={styles.unit}> LUFS</span>
          </span>
        </div>
      </div>
    </header>
  )
}
