import { MODES } from '../../store/store.types.js'
import { store, useStore } from '../../store'
import pill from '../pill/pill.styles.js'

/**
 * The views, one tab each (keys 1 and 2).
 *
 * @returns {import('react').ReactElement}
 */
export function Tabs() {
  const { mode } = useStore()
  return (
    <nav className={pill.group} role="tablist">
      {MODES.map((m, i) => (
        <button
          key={m}
          className={pill.item}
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
