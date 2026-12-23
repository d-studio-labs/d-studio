// @ts-check
import { MODES } from '../../store/store.types.js'
import { store, useStore } from '../../store'
import styles from './tabs.styles.js'

/**
 * The views, one tab each (keys 1, 2, 3).
 *
 * @returns {import('react').ReactElement}
 */
export function Tabs() {
  const { mode } = useStore()
  return (
    <nav className={styles.nav} role="tablist">
      {MODES.map((m, i) => (
        <button
          key={m}
          className={styles.tab}
          role="tab"
          aria-selected={m === mode}
          title={`key ${i + 1}`}
          onClick={() => store.setMode(m)}
        >
          {m}
        </button>
      ))}
    </nav>
  )
}
