import { store, useStore } from '../../store'
import styles from './header.styles.js'

/**
 * Loop on and off (key R): on, the song plays round the --from/--to range `play` was given, or the whole
 * song; off, it plays on past the end. The song carries on from the bar it is on. Disabled until an engine
 * is heard, and when there is nothing to loop (no --from/--to, and the track has no BARS).
 *
 * @returns {import('react').ReactElement}
 */
export function LoopButton() {
  const { state, looping, loopable } = useStore()
  const title = looping
    ? 'Stop looping (R)'
    : loopable
      ? 'Loop the song (R)'
      : 'Nothing to loop: the track has no BARS, and play was not given --from and --to'
  return (
    <button
      className={styles.loop}
      disabled={state === 'waiting' || (!looping && !loopable)}
      aria-pressed={looping}
      aria-label="Loop"
      title={title}
      onClick={store.transport.toggleLoop}
    >
      <svg
        viewBox="0 0 12 12"
        width="12"
        height="12"
        style={{ fill: 'none' }}
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 5.5V5a1.5 1.5 0 0 1 1.5-1.5H10M8.5 2 10 3.5 8.5 5M10 6.5V7a1.5 1.5 0 0 1-1.5 1.5H2M3.5 10 2 8.5 3.5 7" />
      </svg>
    </button>
  )
}
